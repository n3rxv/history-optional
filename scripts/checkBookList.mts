/**
 * Compares the "Chat with Books" menu against what the live corpus holds.
 *
 * The menu used to be hardcoded twice inside app/chat/page.tsx, so the two
 * could drift with nothing to notice: both JL Mehta volumes were embedded,
 * retrievable, and unselectable, because ingesting a book does not touch the
 * markup. This makes that state fail loudly instead.
 *
 * A listed title that is not in the corpus is worse than it looks — the reader
 * picks a book, retrieval filters on a title that matches nothing, and the
 * answer comes back with no sources rather than an error.
 *
 * It reads Qdrant, not Supabase: retrieve.ts queries `book_chunks_v2` (or
 * RAG_COLLECTION), and checking any other store would pass while the live
 * corpus was missing half its books.
 *
 * Usage: npx tsx scripts/checkBookList.mts
 */
import fs from 'node:fs';
import { BOOKS } from '../lib/books';

for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

const COLLECTION = process.env.RAG_COLLECTION ?? 'book_chunks_v2';
const BASE = process.env.QDRANT_URL!.replace(/\/+$/, '');
const KEY = process.env.QDRANT_API_KEY!;

async function scroll(body: Record<string, unknown>) {
  const res = await fetch(`${BASE}/collections/${COLLECTION}/points/scroll`, {
    method: 'POST',
    headers: { 'api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Qdrant ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).result as { points: { payload?: { book_title?: string } }[]; next_page_offset?: number | string | null };
}

const counts = new Map<string, number>();
let offset: number | string | null = null;
for (;;) {
  const page = await scroll({
    limit: 1000,
    with_payload: ['book_title'],
    with_vector: false,
    ...(offset !== null ? { offset } : {}),
  });
  for (const p of page.points) {
    const t = p.payload?.book_title;
    if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  offset = page.next_page_offset ?? null;
  if (offset === null) break;
}

const totalChunks = [...counts.values()].reduce((a, b) => a + b, 0);
const listed = new Set(BOOKS.map((b) => b.value));
const stored = new Set(counts.keys());

const missing = [...stored].filter((t) => !listed.has(t)).sort();
const dead = [...listed].filter((t) => !stored.has(t)).sort();

console.log(`  menu: ${listed.size} books    corpus: ${stored.size} books    chunks: ${totalChunks.toLocaleString()}`);

if (dead.length) {
  console.log(`\n  IN THE MENU BUT NOT IN THE CORPUS (${dead.length}) — selecting these returns nothing:`);
  for (const t of dead) console.log(`      ${t}`);
}
if (missing.length) {
  console.log(`\n  IN THE CORPUS BUT NOT IN THE MENU (${missing.length}) — paid to embed, cannot be chosen:`);
  for (const t of missing) console.log(`      ${t}  (${counts.get(t)} chunks)`);
}
if (!dead.length && !missing.length) console.log('\n  in sync.');
process.exit(dead.length || missing.length ? 1 : 0);
