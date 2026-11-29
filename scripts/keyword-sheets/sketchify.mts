/**
 * Turn the free-text sketch cues into drawable structure.
 *
 * Every sheet carries a line like "mind-map — Rajput policy branches:
 * matrimonial, mansab, military, administrative". That reads fine in a prompt
 * and poorly on a page, so each cue is converted once into
 * { kind, root, branches } and the UI draws it.
 *
 *   node --env-file=.env.local --import tsx scripts/keyword-sheets/sketchify.mts
 */
import fs from 'node:fs';
import path from 'node:path';
import { deepseekClient, anthropicClient } from '@/lib/claude';

const FILE = path.resolve('lib/keyword-sheets.generated.json');

type Sheet = { slug: string; title: string; sketch: any };
type Sketch = { kind: 'mindmap' | 'flow'; root: string; branches: string[] };

async function ask(system: string, user: string): Promise<string> {
  const ds = deepseekClient();
  const client: any = ds ?? anthropicClient();
  const res = await client.messages.create({
    model: ds ? 'deepseek-flash' : 'claude-haiku-4-5-20251001',
    max_tokens: 4000,
    system,
    messages: [{ role: 'user', content: user }],
    ...(ds ? { thinking: { type: 'disabled' } } : {}),
  });
  return (res.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
}

async function main() {
  const all: Record<string, Sheet> = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const pending = Object.values(all).filter((s) => typeof s.sketch === 'string');
  console.log(`${pending.length} cues to convert`);

  for (let i = 0; i < pending.length; i += 8) {
    const batch = pending.slice(i, i + 8);
    const input = batch.map((s) => ({ slug: s.slug, title: s.title, cue: s.sketch }));
    const reply = await ask(
      'You convert diagram cues into JSON. Return one JSON object mapping slug to the sketch. Nothing else.',
      `For each item, return { kind: "mindmap" or "flow", root: short noun phrase, branches: 3-6 items }.
- Use "flow" only when the cue is a sequence (a → b → c).
- Each branch is 1-4 words, no trailing punctuation, no "and".
- root must be the subject, not the words "mind-map" or "flow".
- Keep the cue's actual terms; do not invent new ones.

ITEMS:
${JSON.stringify(input, null, 1)}`,
    );
    const start = reply.indexOf('{');
    const end = reply.lastIndexOf('}');
    if (start === -1) { console.log('  batch skipped: no JSON'); continue; }
    const map = JSON.parse(reply.slice(start, end + 1));
    for (const s of batch) {
      const got = map[s.slug] as Sketch | undefined;
      if (!got || !got.root || !Array.isArray(got.branches) || got.branches.length < 2) {
        console.log(`  kept as-is: ${s.slug}`);
        continue;
      }
      all[s.slug].sketch = {
        kind: got.kind === 'flow' ? 'flow' : 'mindmap',
        root: String(got.root).slice(0, 60),
        branches: got.branches.slice(0, 6).map((b) => String(b).slice(0, 40)),
      };
      console.log(`  ${s.slug}: ${got.kind} · ${got.root} → ${got.branches.length}`);
    }
  }

  fs.writeFileSync(FILE, JSON.stringify(all, null, 1));
  const left = Object.values(all).filter((s) => typeof s.sketch === 'string').length;
  console.log(`done, ${left} still text`);
}

main().catch((e) => { console.error(e); process.exit(1); });
