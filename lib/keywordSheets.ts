/**
 * Keyword answer mode: the sheets, the word bands, and the prompt.
 *
 * A sheet is the term-first skeleton for one note topic, written in the style of
 * the Keywords pages: an opening instruction, numbered points of term + gist,
 * a closing judgement and a sketch cue. The mode turns it into an exam answer
 * inside a marks band, keeps every term, and pushes the ones the budget cannot
 * carry behind the expand control.
 *
 * Server only: the sheets are the product, not something a reader gets to see.
 */

export type KeywordPoint = {
  /** The term the examiner looks for; rendered as the point opener. */
  term: string;
  /** One line of substance, not a paragraph. */
  gist: string;
};

export type KeywordSheet = {
  slug: string;
  title: string;
  /** How to open; never shown verbatim. */
  intro: { directive: string; mustInclude: string[] };
  points: KeywordPoint[];
  /** The judgement to land; never shown verbatim. */
  conclusion: string;
  /** Drawable structure for the answer's diagram. */
  sketch: { kind: 'mindmap' | 'flow'; root: string; branches: string[] };
};

import generated from './keyword-sheets.generated.json';

export const KEYWORD_SHEETS: Record<string, KeywordSheet> = {
  // Built from the parsed HOT 500 answers; the three below are hand-written and
  // win over a generated sheet of the same slug.
  ...(generated as Record<string, KeywordSheet>),
  'sources-ancient-india': {
    slug: 'sources-ancient-india',
    title: 'Sources of Ancient Indian History',
    intro: {
      directive: 'Open with the classification of the evidence itself, then one line on why the base is contested. No "since time immemorial".',
      mustInclude: ['literary and archaeological', 'contested because the script is unread and excavation is largely vertical'],
    },
    points: [
      { term: 'Literary, religious', gist: 'Shruti (Samhita, Brahmana, Aranyaka, Upanishad) and Smriti (Vedanga, Upaveda, Dharmashastra, Purana)' },
      { term: 'Buddhist and Jain', gist: 'Tripitaka (Sutta, Vinaya, Abhidhamma), Avadana literature, hagiographies, Jain Angas and Upangas' },
      { term: 'Secular literature', gist: 'Arthashastra, Kamasutra, Natyashastra, Harshacharita, Rajatarangini' },
      { term: 'Foreign accounts', gist: 'Megasthenes, Fa-Hien, Hiuen Tsang, Al-Beruni' },
      { term: 'Limits of literary evidence', gist: 'sectarian bias, retrospective composition, inflated genealogies, transmission errors' },
      { term: 'Archaeological sources', gist: 'inscriptions, numismatics, monuments, seals, burials' },
      { term: 'Method', gist: 'exploration, vertical versus horizontal excavation, C14, thermoluminescence, aDNA' },
      { term: 'The historiographical question', gist: 'View I denies a sense of history; View II reads Kalhana as its first true practitioner (RC Majumdar)' },
      { term: 'Schools', gist: 'Imperialist, Nationalist (Majumdar), Marxist (Kosambi, RS Sharma), Revisionist' },
    ],
    conclusion: 'A source is not evidence until corroborated; the debate has moved from whether Indians wrote history to what they counted as history.',
    sketch: { kind: 'mindmap', root: 'Sources of Ancient Indian History', branches: ['Literary — religious', 'Literary — secular', 'Foreign accounts', 'Archaeological — inscriptions', 'Archaeological — coins'] },
  },

  'indus-valley-civilization': {
    slug: 'indus-valley-civilization',
    title: 'Harappan Civilisation',
    intro: {
      directive: 'Open with the anomaly — an urbanism of drains and weights, not temples and kings — and name the two limits: undeciphered script, vertical excavation.',
      mustInclude: ['first urbanism of the subcontinent', 'script undeciphered', 'mostly vertical excavation'],
    },
    points: [
      { term: 'Origin, diffusion', gist: 'Mesopotamian migration or imported idea (Gordon, Kramer, Wheeler); refuted by grid planning, square seals, pictographic script' },
      { term: 'Origin, evolution', gist: 'Sothi (Amalanand Ghosh), Cholistan (M.R. Mughal); Neolithic 5500–3200 to Mature Harappan 2600–1900 BCE' },
      { term: 'Limits of evolution', gist: 'not every early site matured, some mature sites lack early layers, no unifying force explained' },
      { term: 'Town planning', gist: 'citadel and lower town, grid streets, burnt brick in 4:2:1, covered drainage' },
      { term: 'Standardisation', gist: 'binary and decimal weights, 16 and its multiples, seals, script' },
      { term: 'Economy', gist: 'plough and furrowed field at Kalibangan; wheat, barley, cotton; bead workshops at Chanhudaro and Lothal' },
      { term: 'Trade', gist: 'Meluha, Dilmun, Magan; tablet of 2350 BCE; Lothal dockyard; lapis, turquoise, silver, gold' },
      { term: 'Public works', gist: 'granaries, Great Bath, assembly hall, stadium at Dholavira' },
      { term: 'Society', gist: 'ruling class, merchants, priests, labour; the bearded priest and coolie lines' },
      { term: 'Religion', gist: 'mother goddess, Pashupati, fire altars, serpent and tree cults, fertility and production' },
      { term: 'Decline, invasion', gist: "Wheeler's 26 skulls and Cemetery H; refuted by small numbers, later skeleton, oral Rigveda, 300–400 year gap" },
      { term: 'Decline, environment', gist: 'flood (Marshall, S.R. Rao), tectonics (Sahni, Raikes), drought (Lambrick), monsoon drift, ecological imbalance' },
      { term: 'Decline, reinterpreted', gist: "D.K. Chakravarty's change of character; no single cause; decline means the urban phase, not the civilisation" },
    ],
    conclusion: 'Known by its drains rather than its kings, which is why every claim about its politics and religion remains an inference.',
    sketch: { kind: 'mindmap', root: 'Factors of urbanisation', branches: ['Trade', 'Rural surplus', 'Craft specialisation', 'Standardisation', 'Script'] },
  },

  'thirteenth-century': {
    slug: 'thirteenth-century',
    title: 'The Thirteenth Century',
    intro: {
      directive: 'Open with the problem of kingship after the Ghurids: a new ruling class with no settled model, so each reign is an experiment in authority.',
      mustInclude: ['Turkish nobility as the real constraint', 'Mongol pressure on the north-west'],
    },
    points: [
      { term: 'Mongol expansion', gist: 'Central Asian conquests pushed refugees and armies towards the Indus after 1221' },
      { term: 'Diplomatic dilemma', gist: 'sheltering the Khwarizmi prince risked Chinggis Khan; refusing him risked the Sultanate prestige' },
      { term: 'Strategic neutrality', gist: 'Iltutmish refused refuge, avoided confrontation and secured the frontier without a battle' },
      { term: 'Diplomatic pragmatism', gist: 'contained rivals, bought time and preserved the army for internal consolidation' },
      { term: 'Razia, merit', gist: 'Gwalior campaign and administration; Minhaj calls her "the only man among the women"' },
      { term: 'Razia, primogeniture', gist: 'nomination asserted royal discretion over noble preference and dynastic stability' },
      { term: 'Razia, resistance', gist: 'Turkish aristocratic interest, gendered expectations and structural limits on royal authority' },
      { term: 'Balban, kingship', gist: 'zill-i-ilahi and niyabat-i-khudai; the king as shadow of God, answerable to none' },
      { term: 'Balban, court discipline', gist: 'sijda and paibos; Persian ceremonial to separate the crown from the nobility' },
      { term: 'Balban, nobility', gist: 'broke the Chahalgani, punished disobedience, promoted loyalty over lineage' },
      { term: 'Balban, Mongols', gist: 'diwan-i-arz, barid and mumalik; fortified Lahore, Multan, Dipalpur, Sunam, Samana, Bathinda' },
      { term: 'Balban, command', gist: 'Sher Khan and Prince Muhammad held the north-west; trust mattered as much as ability' },
      { term: 'Tarikh tradition', gist: 'Juzjani and Barani wrote didactic court history; read their verdicts as advocacy, not record' },
    ],
    conclusion: 'Each experiment in authority overreached and was corrected by the next; the real struggle was between the crown and the Turkish nobility.',
    sketch: { kind: 'flow', root: 'Delhi Sultanate', branches: ['Ghurid legacy', 'Iltutmish', 'Balban', 'Khalji correction'] },
  },
  'mauryan-empire': {
    slug: 'mauryan-empire',
    title: 'Mauryan Empire',
    intro: {
      directive: 'Open with the source problem — Arthashastra is prescriptive, Indica second-hand, edicts self-declared — then the real question: how centralised was it in practice.',
      mustInclude: ['Arthashastra normative', 'Indica hearsay', 'edicts the state\'s own voice'],
    },
    points: [
      { term: 'Sources', gist: 'Arthashastra, Indica of Megasthenes, Ashokan edicts, Puranic lists, Buddhist texts' },
      { term: 'Centralisation, evidence', gist: 'superintendents of ships, tolls, salt and mines; state farms and workshops; espionage' },
      { term: 'Centralisation, corroboration', gist: "Megasthenes on Pataliputra's boards; edicts across the empire; Dhamma-mahamattas" },
      { term: 'Limits', gist: 'distance and communication, delegated authority, regional variation' },
      { term: "Thapar's model", gist: 'metropolitan, core and peripheral zones; tight at the centre, autonomy at the edges' },
      { term: 'Administration', gist: 'rajukas, pradeshikas, yuktas, amatyas; land revenue as the fiscal base' },
      { term: 'Dhamma', gist: 'a moral code rather than a creed; agents, Prakrit edicts, tolerance between sects' },
      { term: 'Decline, the Dhamma thesis', gist: 'RG Bhandarkar: pacifism, welfare spending, overbearing mahamattas, Brahmanical reaction' },
      { term: 'Decline, the refutation', gist: 'army retained, warning to the Atavika polities, Ashoka never anti-Brahmin' },
      { term: 'Decline, structural', gist: 'military spending against stagnant resources, weak successors, administrative overreach' },
    ],
    conclusion: 'Centralised in claim, differentiated in practice; the decline was structural, not moral.',
    sketch: { kind: 'mindmap', root: 'Mauryan state', branches: ['Central control', 'Regional autonomy', "Thapar's zones", 'Dhamma', 'Decline'] },
  },
};

/** Word band per marks. 15 is 200, not the paper's 250, by decision. */
export const WORD_BANDS: Record<number, { target: number; min: number; max: number }> = {
  10: { target: 150, min: 120, max: 150 },
  15: { target: 200, min: 160, max: 200 },
  20: { target: 250, min: 200, max: 250 },
};

/** Words the opening and closing may take, and the least a point can read in. */
const RESERVE = 40;
const PER_POINT = 18;

export function countWords(text: string): number {
  const body = text
    .replace(/\[Source\s*#?\d+(?:\s*,\s*#?\d+)*\]/gi, ' ')
    // The sketch line is an instruction to draw, not prose: it must not eat the band.
    .replace(/^\s*Sketch:.*$/gim, ' ');
  return body.split(/\s+/).filter(Boolean).length;
}

/**
 * The points the budget can carry, and the ones it cannot. Points stay in
 * sheet order: the source's own ordering is the priority.
 */
export function splitPoints(sheet: KeywordSheet, marks: number) {
  const band = WORD_BANDS[marks] ?? WORD_BANDS[10];
  const room = Math.max(0, band.target - RESERVE);
  const fit = Math.max(1, Math.floor(room / PER_POINT));
  return { visible: sheet.points.slice(0, fit), surplus: sheet.points.slice(fit), band };
}

export function keywordPrompt(sheet: KeywordSheet, marks: number, lang: 'en' | 'hi'): string {
  const { visible, band } = splitPoints(sheet, marks);
  const points = visible
    .map((p, i) => `${i + 1}. ${p.term} — ${p.gist}`)
    .join('\n');

  return `You are writing a UPSC History Optional answer in keyword-answer mode.

Return ONLY the answer. No preamble, no "here is", no note about length, no source list at the end.

STRUCTURE
- One opening paragraph of 3–4 lines that does what this instruction says: ${sheet.intro.directive}
- It must establish: ${sheet.intro.mustInclude.join('; ')}.
- Then the numbered points, chosen from the list below to answer the question asked: keep their order, drop those that do not bear on it. Each point opens with its term in bold, followed by an em dash or arrow, then at most 15 words.
- Close in 2–3 lines landing this judgement: ${sheet.conclusion}

POINTS
${points}

LENGTH
Target ${band.target} words, hard ceiling ${band.max}. The answer must end by word ${band.max}.
Do not exceed ${band.max} words. The opening must be 2 lines, the closing 2 lines; together they take about ${RESERVE} words. The rest is the points.

RULES
- Every point you use keeps its term. Never pad the answer with points about other rulers, periods or debates; shorter and on-topic beats complete and off-topic.
- Historians go inline in brackets inside the point they support, never in a separate list.
- Bold the term that opens each point; do not bold whole sentences.
- No headings other than the points themselves, no tables, no markdown headers.
- Write in ${lang === 'hi' ? 'Hindi (Devanagari), keeping citation markers in English' : 'English'}.
- You may cite book passages as [Source #N] where they support a point; do not cite any keyword sheet.`;
}
