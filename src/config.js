// Settings: the sample chart, defaults and checks on anything loaded from a file.
import { SIZES, PALETTES } from './poster.js';
export const SAMPLE = {
  version: 1, name: 'Sample person', year: 2027, houses: 'placidus', orbs: {},
  birth: { date: '1990-06-21', time: '12:00', city: 'London, GB', lat: 51.509, lon: -0.126, tz: 'Europe/London' },
  home: { city: 'London, GB', lat: 51.509, lon: -0.126, tz: 'Europe/London' },
  poster: { layout: 'full', size: 'A2', custom: { w: 500, h: 700, unit: 'mm' }, palette: 'white', accent: '', title: '', keyCount: 16, show: { notes: true, table: true, aspects: true, houses: true, weekends: true, birth: true, legend: true } },
  notes: {}, daily: { focus: ['wealth'], time: '07:30', own: [], ownMode: 'mix' },
};
const clone = x => JSON.parse(JSON.stringify(x));
const zone = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
/** Accepts anything, returns a safe, complete settings object, or throws a message a person can act on. */
export function checkConfig(input) {
  if (!input || typeof input !== 'object') throw new Error("That file isn't a settings file from this app.");
  const c = clone(SAMPLE), b = input.birth ?? {}, h = input.home ?? b, p = input.poster ?? {}, d = input.daily ?? {};
  const place = (x, what) => { if (!num(x.lat, -90, 90) || !num(x.lon, -180, 180) || !zone(x.tz)) throw new Error(`Choose ${what} from the list, or type its latitude, longitude and time zone.`); return { city: str(x.city, 80) || 'My place', lat: x.lat, lon: x.lon, tz: x.tz }; };
  const day = /^(\d{4})-(\d\d)-(\d\d)$/.exec(b.date ?? ''), real = day && new Date(b.date + 'T00:00Z');
  if (!real || isNaN(real) || real.toISOString().slice(0, 10) !== b.date || +day[1] < 1800 || +day[1] > 2199) throw new Error('Enter a real date of birth, from 1800 onwards.');
  if (b.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)) throw new Error('Enter the birth time as hours and minutes.');
  if (!Number.isInteger(input.year) || input.year < 1900 || input.year > 2199) throw new Error('Choose a year between 1900 and 2199.');
  c.name = str(input.name, 60); c.year = input.year; c.birth = { date: b.date, time: b.time || null, ...place(b, 'a birth place') }; c.home = place(h, 'where you live now');
  if (['placidus', 'whole', 'equal'].includes(input.houses)) c.houses = input.houses;
  for (const k of ['conjunction', 'sextile', 'square', 'trine', 'opposition']) if (num(input.orbs?.[k], 0, 12)) c.orbs[k] = input.orbs[k];
  if (['full', 'chart'].includes(p.layout)) c.poster.layout = p.layout; if (p.size === 'custom' || SIZES[p.size]) c.poster.size = p.size;
  if (p.custom && ['mm', 'cm', 'in'].includes(p.custom.unit) && p.custom.w > 0 && p.custom.h > 0) c.poster.custom = { w: +p.custom.w, h: +p.custom.h, unit: p.custom.unit };
  if (PALETTES[p.palette]) c.poster.palette = p.palette; if (/^#[0-9a-f]{6}$/i.test(p.accent)) c.poster.accent = p.accent; c.poster.title = str(p.title, 80);
  if ([0, 8, 12, 16].includes(p.keyCount)) c.poster.keyCount = p.keyCount; for (const k in c.poster.show) if (typeof p.show?.[k] === 'boolean') c.poster.show[k] = p.show[k];
  for (const [k, v] of Object.entries(input.notes ?? {}).slice(0, 400)) if (/^\d{4}-\d\d-\d\d$/.test(k) && v) c.notes[k] = { ...(v.do != null ? { do: str(v.do, 40) } : {}), ...(v.avoid != null ? { avoid: str(v.avoid, 40) } : {}) };
  if (Array.isArray(d.focus)) c.daily.focus = d.focus.filter(x => typeof x === 'string').slice(0, 6); if (/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time)) c.daily.time = d.time;
  if (Array.isArray(d.own)) c.daily.own = d.own.map(x => str(x, 240).trim()).filter(Boolean).slice(0, 400); if (['mix', 'only', 'off'].includes(d.ownMode)) c.daily.ownMode = d.ownMode;
  return c;
}
