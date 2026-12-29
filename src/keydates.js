// Picks the most important dates of the year for one chart, and the words that go with them.
import { wrap180, ASPECTS, localParts } from './astro.js';

// planet -> aspect mood -> [meaning, do, avoid]. Keep "do" and "avoid" under about 17 characters.
export const WORDS = {
  Jupiter: { easy: [['Growth comes with less effort', 'Say yes wisely', 'Shrinking'], ['Good company opens doors', 'Thank people', 'Hard selling'], ['Room to stretch', 'Think bigger', 'Coasting']], hard: [['High confidence. Watch the overreach', 'Check capacity', 'Overreach'], ['Big plans need a budget', 'Add it up', 'Overspending']], meet: [['A door opens wide', 'Be visible', 'Hiding'], ['A lucky new cycle', 'Ask for more', 'Doubting it']] },
  Saturn: { easy: [['Steady effort gets noticed', 'Finish things', 'Shortcuts'], ['Slow growth that lasts', 'Firm up terms', 'Quick wins'], ['Structure pays off', 'Keep promises', 'Gaps']], hard: [['Reality tests the plan', 'Check the facts', 'Vague promises'], ['A limit shows you the way', 'Say no kindly', 'Overloading']], meet: [['A serious new chapter', 'Commit to one aim', 'Rushing in'], ['Time to grow up a little', 'Set boundaries', 'Self-criticism']] },
  Uranus: { easy: [['A bold move comes easily', 'Test it small', 'Old habits'], ['Lucky breaks through change', 'Leave space', 'A rigid plan']], hard: [['Plans may change quickly', 'Stay flexible', 'Rash moves'], ['Restless energy needs a job', 'Try a new way', 'Rash exits']], meet: [['Life takes a fresh turn', 'Be yourself', 'Clinging on'], ['A surprise wakes you up', 'Keep options open', 'Snap choices']] },
  Neptune: { easy: [['Imagination and faith', 'Make something', 'Harsh logic'], ['Kindness finds a way', 'Trust your gut', 'Overplanning']], hard: [['Dreams meet hard facts', 'Write it all down', 'Loose terms'], ['Old rules loosen', 'Rest and recheck', 'Big promises']], meet: [['A softer view of yourself', 'Follow the dream', 'Foggy deals'], ['Intuition grows louder', 'Write it down', 'Losing focus']] },
  Pluto: { easy: [['Drive and staying power', 'Pick one goal', 'Power plays'], ['Quiet influence grows', 'Use your voice', 'Playing games']], hard: [['Something old is ready to go', 'Let one thing go', 'Control fights'], ['Pressure brings the truth out', 'Stay honest', 'Forcing it']], meet: [['A deep and lasting change', 'Start over well', 'Holding on'], ['You find new strength', 'Own your power', 'Old patterns']] },
};
const NEW = ['A fresh start', 'Pick one focus', 'Rushing in'];
const SOLAR = [['A new chapter opens', 'Plan ahead', 'Forcing it'], ['A reset with real force', 'Start simply', 'Big reveals']];
const LUNAR = [['Time to let something go', 'Close a chapter', 'Rushed deals'], ['Feelings show the truth', 'Slow down', 'Hot replies']];
const mood = a => a === 'conjunction' ? 'meet' : a === 'sextile' || a === 'trine' ? 'easy' : 'hard';
const P = { Jupiter: 7, Saturn: 8, Uranus: 9, Neptune: 8, Pluto: 9 };
const T = { Sun: 5, Moon: 5, Ascendant: 5, Midheaven: 5, Mercury: 3, Venus: 3.5, Mars: 3, Jupiter: 1.5, Saturn: 1.5, Uranus: 0, Neptune: 0, Pluto: 0 };
const S = { conjunction: 4, opposition: 2.5, square: 2.5, trine: 2, sextile: 1 };
const point = t => t === 'Ascendant' || t === 'Midheaven' ? `the ${t}` : `natal ${t}`;

/** How many notes fit between two moons on the wheel (degrees of free arc). */
export const NOTE_ARC = 3.7, GAP_ARC = 0.35;
export const moonArc = m => (4.6 + 3.3 + 2.95 + (m.eclipse || m.black ? 2.95 : 0)) * 1.14 * 0.875 / 2 / 145.5 * 180 / Math.PI;
export function gaps(sky) {
  const st = 360 / sky.n, ms = sky.moons.map(m => ({ at: (m.day + .5) * st, half: moonArc(m), day: m.day }));
  const list = []; let from = GAP_ARC, day = -1;
  for (const m of [...ms, { at: 360, half: 0, day: sky.n }]) { list.push({ from, to: m.at - m.half - GAP_ARC, first: day, last: m.day }); from = m.at + m.half + GAP_ARC; day = m.day; }
  return list.map(g => ({ ...g, room: Math.max(0, Math.floor((g.to - g.from + GAP_ARC) / (NOTE_ARC + GAP_ARC))) }));
}

export function keyDates(cfg, natal, sky) {
  const max = cfg.poster.keyCount, used = {}, cand = [];
  const pick = (id, list) => list[(used[id] = (used[id] ?? -1) + 1) % list.length];
  const add = (day, score, event, id, list) => cand.push({ day, score, event, id, list });
  const seen = {};
  sky.days.forEach((d, i) => d.events.forEach(e => {
    if (e.type !== 'transit') return;
    if (P[e.planet]) { const k = e.planet + e.aspect + e.target, again = seen[k] = (seen[k] ?? 0) + 1; add(i, P[e.planet] + T[e.target] + S[e.aspect] - (again - 1) * 4, `${e.planet} ${e.aspect === 'conjunction' ? 'meets' : e.aspect === 'opposition' ? 'opposite' : e.aspect} ${point(e.target)}`, e.planet + mood(e.aspect), WORDS[e.planet][mood(e.aspect)]); }
    if (e.planet === 'Mars' && e.aspect === 'conjunction' && (e.target === 'Ascendant' || e.target === 'Midheaven')) add(i, 14.5, `Mars meets ${point(e.target)}`, e.target, e.target === 'Ascendant' ? [['Fresh energy and nerve', 'Take the lead', 'Snapping']] : [['Energy for visible work', 'Pitch or publish', 'Arguments']]);
  }));
  const targets = [...natal.points.slice(0, 10).map(p => [p.name, p.lon]), ...(natal.known ? [['Ascendant', natal.asc], ['Midheaven', natal.mc]] : [])];
  sky.moons.filter(m => m.eclipse).forEach(m => {
    let best = null;
    for (const [t, lon] of targets) for (const [a, ang] of ASPECTS) { const orb = Math.abs(Math.abs(wrap180(m.lon - lon)) - ang), s = T[t] + S[a] - orb * 2; if (orb <= 3 && (!best || s > best.s)) best = { t, a, s }; }
    const solar = m.kind === 'New Moon';
    if (best) add(m.day, 8 + best.s, `${solar ? 'Solar' : 'Lunar'} eclipse ${best.a === 'conjunction' ? 'meets' : best.a === 'opposition' ? 'opposite' : best.a} ${point(best.t)}`, m.kind, solar ? SOLAR : LUNAR);
  });
  const first = sky.moons.find(m => m.kind === 'New Moon'); if (first && !first.eclipse) add(first.day, 40, 'First New Moon of the year', 'new', [NEW]);
  if (sky.solarReturn) {
    const t = localParts(sky.solarReturn.ms, cfg.home.tz), h = t.hh % 12 || 12;
    add(sky.solarReturn.day, 99, natal.known ? `Solar return, ${h}:${String(t.mm).padStart(2, '0')} ${t.hh < 12 ? 'am' : 'pm'}` : 'Solar return', 'sr', [['Your new personal year begins', 'Look back', 'A full diary']]);
  }
  // Best first, never the same day twice, never more than the wheel can hold between two moons
  const room = gaps(sky), chosen = [];
  for (const c of cand.sort((a, b) => b.score - a.score || a.day - b.day)) {
    if (chosen.length >= max) break;
    if (chosen.some(x => Math.abs(x.day - c.day) < 1)) continue;
    const g = room.findIndex(g => g.room > 0 && c.day > g.first && c.day < g.last), h = g >= 0 ? g : room.findIndex(g => g.room > 0 && (c.day === g.first || c.day === g.last));
    if (h < 0) continue;
    room[h].room--; chosen.push({ ...c, gap: h });
  }
  return chosen.sort((a, b) => a.day - b.day).map((c, i) => {
    const [meaning, yes, no] = pick(c.id, c.list), edit = cfg.notes?.[sky.days[c.day].iso] ?? {}, lead = c.score >= 16 ? 14 : 7;
    return { n: i + 1, day: c.day, gap: c.gap, iso: sky.days[c.day].iso, event: c.event, meaning, do: edit.do ?? yes, avoid: edit.avoid ?? no, from: Math.max(0, c.day - lead) };
  });
}
