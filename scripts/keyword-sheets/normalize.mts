/**
 * Normalise the per-sheet files: the note's own title, and a drawable sketch.
 *
 * Sheets written before the sketch became structured still carry a string cue,
 * and answer-derived sheets carry the model's title rather than the note's.
 * Both are fixed here, in the files the merge reads, so a rebuild does not
 * regress them.
 *
 *   node --env-file=.env.local --import tsx scripts/keyword-sheets/normalize.mts
 */
import fs from 'node:fs';
import path from 'node:path';
import { allNotes } from '@/lib/notes';
import { deepseekClient, anthropicClient } from '@/lib/claude';

const DIR = path.resolve('scripts/keyword-sheets/sheets');
const GENERATED = path.resolve('lib/keyword-sheets.generated.json');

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

async function main() {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json'));
  const queue: any[] = [];

  for (const f of files) {
    const p = path.join(DIR, f);
    const sheet = JSON.parse(fs.readFileSync(p, 'utf8'));
    const note = allNotes.find((n) => n.slug === sheet.slug);
    if (note) sheet.title = note.title;
    fs.writeFileSync(p, JSON.stringify(sheet, null, 2));
    if (typeof sheet.sketch === 'string') queue.push(sheet);
  }

  console.log(`${queue.length} string sketches to convert`);
  for (let i = 0; i < queue.length; i += 8) {
    const batch = queue.slice(i, i + 8);
    const reply = await ask(
      'You convert diagram cues into JSON. Return one JSON object mapping slug to sketch. Nothing else.',
      `For each item return { kind: "mindmap" or "flow", root: 2-5 words, branches: 3-6 items of 1-4 words }.
Use "flow" only for a sequence. root is the subject, never the words "mind-map" or "flow".
Keep the cue's own terms.

ITEMS:
${JSON.stringify(batch.map((s) => ({ slug: s.slug, title: s.title, cue: s.sketch })), null, 1)}`,
    );
    const a = reply.indexOf('{');
    const b = reply.lastIndexOf('}');
    if (a === -1) continue;
    const map = JSON.parse(reply.slice(a, b + 1));
    for (const s of batch) {
      const got = map[s.slug];
      if (!got?.root || !Array.isArray(got.branches) || got.branches.length < 2) continue;
      const file = path.join(DIR, `${s.slug}.json`);
      const sheet = JSON.parse(fs.readFileSync(file, 'utf8'));
      sheet.sketch = {
        kind: got.kind === 'flow' ? 'flow' : 'mindmap',
        root: String(got.root).slice(0, 60),
        branches: got.branches.slice(0, 6).map((x: any) => String(x).slice(0, 40)),
      };
      fs.writeFileSync(file, JSON.stringify(sheet, null, 2));
    }
    console.log(`  batch ${i / 8 + 1} done`);
  }

  const merged: Record<string, any> = {};
  for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
    const sheet = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    merged[sheet.slug] = sheet;
  }
  fs.writeFileSync(GENERATED, JSON.stringify(merged, null, 1));
  console.log(`merged ${Object.keys(merged).length} sheets`);
}

main().catch((e) => { console.error(e); process.exit(1); });
