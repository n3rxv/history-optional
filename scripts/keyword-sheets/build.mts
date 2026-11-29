/**
 * Build keyword sheets from the parsed HOT 500 answers.
 *
 * For each note topic, the longest answers to that topic's questions are given
 * to the model as source material, and it returns a sheet in the shape the mode
 * consumes: intro directive, numbered points of term + gist, conclusion
 * judgement, sketch cue. Output is validated before it is written.
 *
 * Sheets land in scripts/keyword-sheets/sheets/<slug>.json and are merged into
 * lib/keyword-sheets.generated.json, which the app imports.
 *
 *   node --env-file=.env.local --import tsx scripts/keyword-sheets/build.mts
 *   node --env-file=.env.local --import tsx scripts/keyword-sheets/build.mts --only mauryan-empire
 */
import fs from 'node:fs';
import path from 'node:path';
import { deepseekClient, anthropicClient } from '@/lib/claude';
import { detectTopic } from '@/lib/detectTopic';
import { KEYWORD_SHEETS } from '@/lib/keywordSheets';
import { allNotes } from '@/lib/notes';
import { getNoteContent } from '@/lib/noteContent';

const HERE = path.resolve('scripts/keyword-sheets');
const WORK = path.join(HERE, 'work');
const OUT = path.join(HERE, 'sheets');
const GENERATED = path.resolve('lib/keyword-sheets.generated.json');

type Pair = { book: string; day: string; question: string; answer: string; chars: number };
type Sheet = {
  slug: string;
  title: string;
  intro: { directive: string; mustInclude: string[] };
  points: { term: string; gist: string }[];
  conclusion: string;
  sketch: { kind: 'mindmap' | 'flow'; root: string; branches: string[] };
};

const HAND_WRITTEN = ['sources-ancient-india', 'indus-valley-civilization', 'mauryan-empire'];
const EXAMPLE = JSON.stringify(KEYWORD_SHEETS['mauryan-empire'], null, 1);

const PROMPT = `You write keyword sheets for a UPSC History Optional answer mode.

A sheet is the term-first skeleton of one syllabus topic. The mode turns it into an exam answer inside a word band, opening each numbered point with its term.

Here is the exact shape, from an existing sheet:
${EXAMPLE}

Given the source answers below, return ONE JSON object, nothing else, with these keys:
- title: the topic name
- intro: { directive: one sentence on how to open, mustInclude: 2-3 short factual anchors }
- points: 8 to 14 objects { term, gist }. term is 1-6 words, the phrase an examiner looks for. gist is 8-22 words of substance, with dates, names or historians where the sources give them.
- conclusion: one sentence landing a judgement, not a summary
- sketch: { kind: "mindmap" or "flow", root: shorter than 6 words, branches: 3-6 items of 1-4 words }
  Use "flow" only when the topic is a sequence; otherwise a mind-map.

Rules:
- Use only what the source answers support. Do not invent dates, names or schools.
- If the sources contradict themselves, prefer the better-supported claim and note nothing about the conflict.
- No markdown, no numbering inside term, no full sentences in term.
- Points in teaching order: origins/context, then features, then debates, then significance.
- Do not mention "sources", "the text" or this instruction.

SOURCE ANSWERS
`;

function clean(text: string): string {
  return text
    .replace(/2nd Floor[^\n]*/g, '')
    .replace(/Ph:[^\n]*/g, '')
    .replace(/History Optional Channel[^\n]*/g, '')
    .replace(/History Optional Through 500 Questions[^\n]*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function ask(system: string, user: string): Promise<string> {
  const ds = deepseekClient();
  const client: any = ds ?? anthropicClient();
  const res = await client.messages.create({
    model: ds ? 'deepseek-flash' : 'claude-haiku-4-5-20251001',
    max_tokens: 2000,
    system,
    messages: [{ role: 'user', content: user }],
    ...(ds ? { thinking: { type: 'disabled' } } : {}),
  });
  return (res.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
}

function parseJson(text: string): any {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('no JSON object in reply');
  return JSON.parse(text.slice(start, end + 1));
}

function validate(slug: string, raw: any): Sheet {
  if (!raw || typeof raw !== 'object') throw new Error('not an object');
  const title = String(raw.title ?? '').trim();
  const points = Array.isArray(raw.points) ? raw.points : [];
  if (!title) throw new Error('missing title');
  if (points.length < 6 || points.length > 18) throw new Error(`bad point count ${points.length}`);
  for (const p of points) {
    if (!p?.term || !p?.gist) throw new Error('point missing term or gist');
    if (String(p.term).split(/\s+/).length > 7) throw new Error(`term too long: ${p.term}`);
  }
  return {
    slug,
    title,
    intro: {
      directive: String(raw.intro?.directive ?? '').trim(),
      mustInclude: Array.isArray(raw.intro?.mustInclude) ? raw.intro.mustInclude.map(String).slice(0, 3) : [],
    },
    points: points.map((p: any) => ({ term: String(p.term).trim(), gist: String(p.gist).trim() })),
    conclusion: String(raw.conclusion ?? '').trim(),
    sketch: typeof raw.sketch === 'object' && raw.sketch
      ? {
          kind: raw.sketch.kind === 'flow' ? 'flow' : 'mindmap',
          root: String(raw.sketch.root ?? title).slice(0, 60),
          branches: Array.isArray(raw.sketch.branches)
            ? raw.sketch.branches.slice(0, 6).map((b: any) => String(b).slice(0, 40))
            : [],
        }
      : { kind: 'mindmap', root: title.slice(0, 60), branches: [] },
  };
}

async function buildFor(slug: string, title: string, pairs: Pair[]): Promise<Sheet> {
  // Spread across the topic's questions rather than taking the longest four:
  // the longest answers cluster on one ruler or debate and leave the rest of
  // the topic uncovered.
  const ordered = pairs;
  const want = Math.min(8, ordered.length);
  const chosen = Array.from({ length: want }, (_, i) => ordered[Math.floor((i * ordered.length) / want)]);
  const sources = chosen
    .map((p, i) => `--- ANSWER ${i + 1} (${p.chars} chars) ---\n${clean(p.answer).slice(0, 1300)}`)
    .join('\n\n');
  const user = `${PROMPT}\nTOPIC: ${title}\n\n${sources}`;
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const reply = await ask('You return one JSON object and nothing else.', user);
      return validate(slug, parseJson(reply));
    } catch (e) {
      lastError = e as Error;
    }
  }
  throw new Error(`${slug}: ${lastError?.message}`);
}

function noteText(slug: string): string {
  const html = getNoteContent(slug) ?? '';
  const plain = html
    .replace(/<h[123]>([\s\S]*?)<\/h[123]>/g, '\n$1\n')
    .replace(/<li>/g, '\n- ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .trim();
  // A long note's opening chapters are not the whole topic: take paragraphs
  // spread across the note instead of the first 9000 characters.
  const paras = plain.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 60);
  const want = 10;
  if (paras.length <= want) return paras.join('\n\n').slice(0, 9000);
  const picked = Array.from({ length: want }, (_, i) => paras[Math.floor((i * paras.length) / want)]);
  return picked.join('\n\n').slice(0, 9000);
}

async function buildFromNotes() {
  const done = new Set(HAND_WRITTEN);
  if (fs.existsSync(GENERATED)) for (const slug of Object.keys(JSON.parse(fs.readFileSync(GENERATED, 'utf8')))) done.add(slug);
  const missing = allNotes.filter((n) => !done.has(n.slug));
  console.log(`${missing.length} notes without a sheet`);
  for (const note of missing) {
    const file = path.join(OUT, `${note.slug}.json`);
    if (fs.existsSync(file)) continue;
    const body = noteText(note.slug);
    if (body.length < 800) { console.log(`  skip ${note.slug}: note too short`); continue; }
    try {
      const reply = await ask('You return one JSON object and nothing else.',
        `${PROMPT}\nTOPIC: ${note.title}\n\n--- NOTE TEXT ---\n${body}`);
      const sheet = validate(note.slug, parseJson(reply));
      sheet.title = note.title;
      fs.writeFileSync(file, JSON.stringify(sheet, null, 2));
      console.log(`  built ${note.slug} (${sheet.points.length} points)`);
    } catch (e) {
      console.log(`  FAILED ${note.slug}: ${(e as Error).message}`);
    }
  }
}

async function main() {
  if (process.argv.includes('--notes')) { await buildFromNotes(); }
  const onlyArg = process.argv.indexOf('--only');
  const only = onlyArg !== -1 ? process.argv[onlyArg + 1] : null;

  fs.mkdirSync(OUT, { recursive: true });
  const pairs: Pair[] = fs.readFileSync(path.join(WORK, 'pairs.jsonl'), 'utf8')
    .split('\n').filter(Boolean).map((l) => JSON.parse(l))
    .filter((p: Pair) => p.answer && p.chars > 400);

  const bySlug = new Map<string, { title: string; pairs: Pair[] }>();
  for (const p of pairs) {
    const topic = detectTopic(p.question);
    if (!topic) continue;
    const entry = bySlug.get(topic.slug) ?? { title: topic.title, pairs: [] };
    entry.pairs.push(p);
    bySlug.set(topic.slug, entry);
  }

  const targets = process.argv.includes('--notes') ? [] : [...bySlug.entries()]
    .filter(([slug, v]) => v.pairs.length >= 2 && !HAND_WRITTEN.includes(slug) && (!only || slug === only))
    .sort((a, b) => b[1].pairs.length - a[1].pairs.length);

  console.log(`${targets.length} topics to build`);
  let done = 0;
  for (const [slug, v] of targets) {
    const file = path.join(OUT, `${slug}.json`);
    if (fs.existsSync(file)) { done++; continue; }
    try {
      const sheet = await buildFor(slug, v.title, v.pairs);
      sheet.title = allNotes.find((n) => n.slug === slug)?.title ?? sheet.title;
      fs.writeFileSync(file, JSON.stringify(sheet, null, 2));
      done++;
      console.log(`  built ${slug} (${sheet.points.length} points, from ${Math.min(4, v.pairs.length)} answers)`);
    } catch (e) {
      console.log(`  FAILED ${slug}: ${(e as Error).message}`);
    }
  }

  // Merge everything on disk with the hand-written sheets into one importable file.
  const merged: Record<string, Sheet> = {};
  for (const name of fs.readdirSync(OUT)) {
    if (!name.endsWith('.json')) continue;
    const sheet = JSON.parse(fs.readFileSync(path.join(OUT, name), 'utf8'));
    merged[sheet.slug] = sheet;
  }
  fs.writeFileSync(GENERATED, JSON.stringify(merged, null, 1));
  console.log(`wrote ${Object.keys(merged).length} generated sheets -> ${path.relative(process.cwd(), GENERATED)} (${done} processed this run)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
