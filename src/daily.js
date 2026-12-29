// One affirmation for each day, and the plain-English reasons behind it.
import { SIGNS } from './astro.js';
export const HOUSES = ['', 'you and your presence', 'money and worth', 'words and ideas', 'home and roots', 'joy and creativity', 'daily work and habits', 'partners and clients', 'trust and deep change', 'learning and travel', 'career and reputation', 'friends and networks', 'rest and quiet strength'];
const THEME = { Sun: 'confidence', Moon: 'feelings', Mercury: 'thinking', Venus: 'charm and value', Mars: 'drive', Jupiter: 'growth', Saturn: 'discipline', Uranus: 'fresh ideas', Neptune: 'imagination', Pluto: 'power', Ascendant: 'presence', Midheaven: 'public life' };
const VERB = { conjunction: 'meets', sextile: 'supports', trine: 'flows easily with', square: 'pushes against', opposition: 'sits opposite' };
const PHASE = { 'New Moon': 'begin something', 'Full Moon': 'see results', 'First Quarter Moon': 'take action', 'Last Quarter Moon': 'let something go' };
const nth = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const the = p => p === 'Sun' ? 'The Sun' : p;

export function reason(e) {
  if (e.type === 'moon') return e.eclipse ? `${e.kind === 'New Moon' ? 'Solar' : 'Lunar'} eclipse (${e.eclipse}): a turning point` : `${e.kind}: ${PHASE[e.kind]}`;
  if (e.type === 'house') return `${the(e.planet)} enters your ${nth(e.house)} house: ${HOUSES[e.house]}`;
  if (e.type === 'station') return `${e.planet} turns ${e.to}: ${e.to === 'direct' ? 'things move forward again' : 'time to review'}`;
  if (e.planet === 'Sun' && e.target === 'Sun' && e.aspect === 'conjunction') return 'The Sun is back where it was when you were born: your new year begins';
  return `${the(e.planet)} ${VERB[e.aspect]} your ${e.target === 'Ascendant' || e.target === 'Midheaven' ? '' : 'birth '}${e.target}: ${THEME[e.target]}`;
}
export function phaseName(p) { return p < 7 || p > 353 ? 'New Moon' : p < 83 ? 'Waxing crescent' : p < 97 ? 'First quarter' : p < 173 ? 'Waxing gibbous' : p < 187 ? 'Full Moon' : p < 263 ? 'Waning gibbous' : p < 277 ? 'Last quarter' : 'Waning crescent'; }

function shuffled(list, seed) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { seed = seed * 48271 % 2147483647; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** Deterministic: the same chart, year and settings always give the same words. */
export function affirmations(cfg, natal, sky, library) {
  const seed = 1 + Math.floor(natal.points[1].lon * 1000) + sky.year * 7, turn = {}, seen = new Set();
  const next = (id, list) => { const n = turn[id] = (turn[id] ?? -1) + 1, round = Math.floor(n / list.length); return shuffled(list, seed + round * 97 + id.length * 13)[n % list.length]; };
  const focus = cfg.daily.focus.filter(f => library.focus[f]), themes = focus.length ? focus : ['confidence'], own = (cfg.daily.own ?? []).filter(Boolean);
  return sky.days.map((d, i) => {
    const has = f => d.events.some(f), moon = d.events.find(e => e.type === 'moon' && PHASE[e.kind]), station = (p, to) => has(e => e.type === 'station' && e.planet === p && e.to === to);
    const special = sky.solarReturn?.day === i ? 'birthday' : moon?.eclipse ? 'eclipse' : moon?.kind === 'New Moon' ? 'new' : moon?.kind === 'Full Moon' ? 'full' : station('Mercury', 'retrograde') ? 'mercuryRetrograde' : station('Mercury', 'direct') ? 'mercuryDirect' : station('Mars', 'retrograde') ? 'marsRetrograde' : station('Mars', 'direct') ? 'marsDirect' : null;
    const h = String(d.moonHouse ?? d.moonSign + 1), theme = themes[i % themes.length];
    let words;
    if (own.length && (cfg.daily.ownMode === 'only' || (cfg.daily.ownMode === 'mix' && i % 3 === 1 && !special))) words = own[(turn.own = (turn.own ?? -1) + 1) % own.length];
    else { let k = 0; const open = special ? next(special, library.special[special]) : next('h' + h, library.houses[h]); do words = `${open} ${next(theme, library.focus[theme].lines)}`; while (seen.has(words) && ++k < 40); }
    seen.add(words);
    const why = d.events.slice(0, 2).map(reason);
    why.push(d.moonHouse ? `The Moon is in your ${nth(d.moonHouse)} house: ${HOUSES[d.moonHouse]}` : `The Moon is in ${SIGNS[d.moonSign]}`);
    if (d.mercuryRetro && !special?.startsWith('mercury')) why.push('Mercury is retrograde: read everything twice');
    return { iso: d.iso, words, why, phase: d.phase };
  });
}
/** Where the Sun is through the year: one line per house, for the "how your year builds" list. */
export function yearArc(natal, sky) {
  const out = []; sky.days.forEach((d, i) => { const h = natal.known ? d.sunHouse : null; if (h && (!out.length || out[out.length - 1].house !== h)) out.push({ house: h, from: i, to: i }); if (h) out[out.length - 1].to = i; }); return out.map(o => ({ ...o, theme: HOUSES[o.house] }));
}
/** A calendar file any phone or computer can import. Times float, so 7:30 stays 7:30 wherever you are. */
export function calendarFile(days, keys, time) {
  const t = time.replace(':', '') + '00', stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), esc = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const enc = new TextEncoder(), fold = l => { let out = '', n = 0; for (const c of l) { const b = enc.encode(c).length; if (n + b > 74) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
  const key = Object.fromEntries(keys.map(k => [k.iso, k])), lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Natal Moon Wheel//EN', 'CALSCALE:GREGORIAN'];
  for (const d of days) { const k = key[d.iso], day = d.iso.replace(/-/g, ''); lines.push('BEGIN:VEVENT', `UID:${day}-affirmation@natal-moon-wheel`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${t}`, 'DURATION:PT5M', 'TRANSP:TRANSPARENT', `SUMMARY:${esc(d.words)}`, `DESCRIPTION:${esc([...(k ? [`Key date: ${k.event}. Do: ${k.do}. Avoid: ${k.avoid}.`] : []), ...d.why].join('\n'))}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:Your affirmation for today', 'END:VALARM', 'END:VEVENT'); }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
export function spreadsheet(days) { const q = s => `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"`; return '\ufeffDate,Affirmation,Why\r\n' + days.map(d => [d.iso, d.words, d.why.join('; ')].map(q).join(',')).join('\r\n'); }
