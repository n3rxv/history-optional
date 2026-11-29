"""Load the Hindi NCERT volumes into book_chunks_v2 so Hindi chat can cite them.

The Hindi volumes were OCR'd and staged in the legacy `book_chunks` collection
(scripts in distilledcrux/scripts/rag). Nothing reads that collection at runtime:
retrieve.ts queries book_chunks_v2, which filters on `subject`, `year_start`,
`year_end` and `ocr_quality`. This copies the staged dense vectors (no
re-embedding) and writes v2 points with those fields.

Subject and years are assigned per chapter from the chapter title, because one
volume spans syllabus parts (Themes in World History I runs from the first
cities to modernisation; the Art volume from prehistory to Indo-Islamic
architecture). They are editorial, not tagger output, so `tagged` is false and
lib/rag/context.ts omits the year label, as it does for provisional points.

    python3 scripts/rag/upload_hindi_v2.py --dry-run
    python3 scripts/rag/upload_hindi_v2.py
    python3 scripts/rag/upload_hindi_v2.py --replace   # re-write existing points
"""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
import re
import sys
from pathlib import Path

from qdrant_io import qdrant
from sparse import doc_vector, tokens

OUT = Path.home() / "Desktop" / "ncert-rag" / "out-hi"
SOURCE, TARGET = "book_chunks", "book_chunks_v2"
AUTHOR = "NCERT"
SUBJECT_SHORT = {"ancient_india": "Ancient India", "medieval_india": "Medieval India",
                 "modern_india": "Modern India", "modern_world": "Modern World"}

# (book_title, {chapter code: (subject, first year, last year)})
BOOKS: dict[str, tuple[str, dict[str, tuple[str, int, int]]]] = {
    "khhs1dd": ("NCERT — विश्व इतिहास के कुछ विषय (कक्षा XI)", {
        "khhs101": ("modern_world", -4000, 600),    # early societies, first cities
        "khhs102": ("modern_world", -600, 700),     # empires across three continents
        "khhs103": ("modern_world", 300, 1400),     # nomadic empires
        "khhs104": ("modern_world", 700, 1300),     # the three orders
        "khhs105": ("modern_world", 1300, 1700),    # changing cultural traditions
        "khhs106": ("modern_world", 1700, 1990),    # displacing indigenous peoples
        "khhs107": ("modern_world", 1850, 1990),    # paths to modernisation
        "khhs1ps": ("modern_world", -4000, 1990),
    }),
    "lhhs1dd": ("NCERT — भारतीय इतिहास के कुछ विषय भाग I (कक्षा XII)", {
        "lhhs101": ("ancient_india", -4000, -1000),  # bricks, beads and bones
        "lhhs102": ("ancient_india", -600, 300),     # kings, farmers and towns
        "lhhs103": ("ancient_india", -1000, 600),    # kinship, caste and class
        "lhhs104": ("ancient_india", -600, 600),     # thinkers, beliefs and buildings
        "lhhs1ps": ("ancient_india", -4000, 600),
    }),
    "lhhs2dd": ("NCERT — भारतीय इतिहास के कुछ विषय भाग II (कक्षा XII)", {
        "lhhs201": ("medieval_india", 1000, 1500),   # through travellers' eyes
        "lhhs202": ("medieval_india", 800, 1700),    # bhakti–sufi traditions
        "lhhs203": ("medieval_india", 1300, 1600),   # Vijayanagara, the capital
        "lhhs204": ("medieval_india", 1200, 1750),   # peasants, zamindars and the state
        "lhhs2ps": ("medieval_india", 750, 1750),
    }),
    "lhhs3dd": ("NCERT — भारतीय इतिहास के कुछ विषय भाग III (कक्षा XII)", {
        "lhhs301": ("modern_india", 1750, 1950),     # colonialism and the countryside
        "lhhs302": ("modern_india", 1800, 1900),     # 1857 and its interpretations
        "lhhs303": ("modern_india", 1900, 1950),     # Gandhi and the national movement
        "lhhs304": ("modern_india", 1940, 1960),     # the making of the constitution
        "lhhs3ps": ("modern_india", 1750, 1960),
    }),
    "khfa1dd": ("NCERT — भारतीय कला का परिचय (कक्षा XI)", {
        "khfa101": ("ancient_india", -40000, -1000),  # prehistoric rock art
        "khfa102": ("ancient_india", -3000, -1500),   # Indus valley art
        "khfa103": ("ancient_india", -600, -200),     # Mauryan art
        "khfa104": ("ancient_india", -200, 600),      # post-Mauryan art and architecture
        "khfa105": ("ancient_india", -200, 800),      # later mural traditions (Ajanta)
        "khfa106": ("medieval_india", 600, 1300),     # temple architecture and sculpture
        "khfa107": ("medieval_india", 800, 1300),     # Indian bronzes (Chola)
        "khfa108": ("medieval_india", 1200, 1750),    # Indo-Islamic architecture
        "khfa1ps": ("ancient_india", -40000, 1750),
    }),
}

DEVANAGARI = re.compile(r"[\u0900-\u097F]")


def hi_quality(text: str) -> float:
    """Share of tokens that carry Devanagari or a digit. ingest.ocr_quality is Latin-only."""
    toks = text.split()
    if not toks:
        return 0.0
    good = sum(1 for t in toks if DEVANAGARI.search(t) or any(ch.isdigit() for ch in t))
    return round(min(1.0, good / len(toks)), 3)


def key(text: str) -> str:
    return hashlib.sha1(text.encode()).hexdigest()


def staged_vectors(title: str) -> dict[str, list[float]]:
    """text_hash -> dense vector, for one book, out of the legacy collection."""
    out: dict[str, list[float]] = {}
    offset = None
    while True:
        # 32 at a time: a 256-point page with 1024-dim vectors arrives truncated.
        body = {"limit": 32, "with_payload": ["text"], "with_vector": True,
                "filter": {"must": [{"key": "book_title", "match": {"value": title}}]}}
        if offset is not None:
            body["offset"] = offset
        res = qdrant("POST", f"/collections/{SOURCE}/points/scroll", body)["result"]
        for p in res["points"]:
            text = (p.get("payload") or {}).get("text")
            vec = p.get("vector")
            if text and isinstance(vec, list):
                out[key(text)] = vec
        offset = res.get("next_page_offset")
        if offset is None:
            return out


def max_id() -> int:
    best, offset = 0, None
    while True:
        body = {"limit": 10000, "with_payload": False, "with_vector": False}
        if offset is not None:
            body["offset"] = offset
        res = qdrant("POST", f"/collections/{TARGET}/points/scroll", body)["result"]
        for p in res["points"]:
            if isinstance(p["id"], int):
                best = max(best, p["id"])
        offset = res.get("next_page_offset")
        if offset is None:
            return best


def count_title(title: str) -> int:
    return qdrant("POST", f"/collections/{TARGET}/points/count", {
        "exact": True,
        "filter": {"must": [{"key": "book_title", "match": {"value": title}}]},
    })["result"]["count"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--replace", action="store_true", help="delete the title's v2 points first")
    args = ap.parse_args()

    rows: list[dict] = []
    for code, (title, chapters) in BOOKS.items():
        path = OUT / f"{code}.jsonl"
        if not path.exists():
            sys.exit(f"missing {path}; run chunk_hindi.py first")
        vecs = staged_vectors(title)
        found = 0
        for line in path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            src = r.get("source") or code
            if src not in chapters:
                sys.exit(f"{code}: chapter {src} has no subject mapping")
            subject, y0, y1 = chapters[src]
            vec = vecs.get(key(r["text"]))
            found += vec is not None
            rows.append({"text": r["text"], "book_title": title, "subject": subject,
                         "y0": y0, "y1": y1, "source": src, "vector": vec})
        print(f"{code}: {len([r for r in rows if r['book_title'] == title])} passages, "
              f"{found} staged vectors, {len(vecs)} vectors in {SOURCE}")

    missing = [r for r in rows if r["vector"] is None]
    if missing:
        sys.exit(f"{len(missing)} passages have no staged vector; re-run upload_v2.py --shape legacy")

    qualities = collections.Counter(round(hi_quality(r["text"]), 1) for r in rows)
    print(f"quality buckets: {dict(sorted(qualities.items()))}")
    print(f"below 0.6: {sum(1 for r in rows if hi_quality(r['text']) < 0.6)}")

    if args.dry_run:
        for subject, n in collections.Counter(r["subject"] for r in rows).items():
            print(f"  {subject:14s} {n}")
        return

    # avgdl over these passages, as build_collection.py does for its corpus, so the
    # BM25 weights of what we write are consistent with each other.
    lengths = [len(tokens(r["text"])) + 40 for r in rows]
    avgdl = sum(lengths) / len(lengths)

    next_id = max_id() + 1
    for code, (title, _) in BOOKS.items():
        if args.replace:
            have = count_title(title)
            if have:
                qdrant("POST", f"/collections/{TARGET}/points/delete?wait=true", {
                    "filter": {"must": [{"key": "book_title", "match": {"value": title}}]}})
                print(f"deleted {have} existing points for {title}")
        elif count_title(title):
            sys.exit(f'"{title}" already has points in {TARGET}; pass --replace to rewrite')

    by_title = collections.defaultdict(list)
    for r in rows:
        by_title[r["book_title"]].append(r)

    for title, items in by_title.items():
        points = []
        for i, r in enumerate(items):
            header = (f"{title} | {SUBJECT_SHORT[r['subject']]} | "
                      f"{abs(r['y0'])}{' BCE' if r['y0'] < 0 else ' CE'}–"
                      f"{abs(r['y1'])}{' BCE' if r['y1'] < 0 else ' CE'}")
            vector: dict = {"dense": r["vector"]}
            sparse = doc_vector(f"{header} {r['text']}", avgdl)
            if sparse["indices"]:
                vector["bm25"] = sparse
            points.append({
                "id": next_id + i,
                "vector": vector,
                "payload": {
                    "text": r["text"], "book_title": title, "author": AUTHOR,
                    "subject": r["subject"], "year_start": r["y0"], "year_end": r["y1"],
                    "topics": [], "context": "", "header": header,
                    "ocr_quality": hi_quality(r["text"]), "tagged": False,
                },
            })
        for j in range(0, len(points), 64):
            qdrant("PUT", f"/collections/{TARGET}/points?wait=true", {"points": points[j:j + 64]})
        next_id += len(points)
        got = count_title(title)
        print(f'{title}: {got}/{len(points)} points', flush=True)
        if got != len(points):
            sys.exit("point count mismatch")


if __name__ == "__main__":
    main()
