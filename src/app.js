import { natalChart, yearSky, dms, DEFAULT_ORBS } from './astro.js';
import { keyDates } from './keydates.js';
import { drawPoster, page, paper, SIZES, PALETTES, litPath, shortDate, longDate } from './poster.js';
import { tileGrid } from './draw.js';
import { affirmations, calendarFile, spreadsheet, phaseName, yearArc } from './daily.js';
import { SAMPLE, checkConfig } from './config.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const MONTHS = 'January February March April May June July August September October November December'.split(' '), WEEK = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const KEY = 'natal-moon-wheel', FAV = KEY + '-favourites';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, drop(k) { try { localStorage.removeItem(k); } catch { /* storage is off */ } } };

let cfg, natal, sky, keys, days, fonts, library, drawing, cities, tzLookup, cur = 0, follow = true, mine = false, favs = store.get(FAV) ?? [];

/* ---------- start ---------- */
const json = async p => { const r = await fetch(p); if (!r.ok) throw new Error(p); return r.json(); };
async function loadFonts() {
  const { parse } = await import('../vendor/opentype.js').then(m => m.parse ? m : m.default);
  const face = w => Promise.all(['latin', 'latin-ext'].map(async s => parse(await (await fetch(`assets/gelasio-${s}-${w}.ttf`)).arrayBuffer())));
  const [regular, italic, bold] = await Promise.all(['400-normal', '400-italic', '600-normal'].map(face)); return { regular, italic, bold };
}
async function start() {
  const saved = store.get(KEY); cfg = SAMPLE;
  if (saved) try { cfg = checkConfig(saved); mine = true; } catch { store.drop(KEY); }
  if (!mine) { const y = new Date().getFullYear(); cfg = { ...cfg, year: new Date().getMonth() === 11 ? y + 1 : y }; }
  [fonts, library] = await Promise.all([loadFonts(), json('data/affirmations.json')]);
  buildForms(); compute(); $('loading').hidden = true; tab(['today', 'poster', 'setup'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today');
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window === window.top) navigator.serviceWorker.register('sw.js').catch(() => {});
}
function compute() {
  natal = natalChart(cfg); sky = yearSky(cfg, natal); refresh(); fillForm(); placements(); show(clampDay(todayIndex()), true); $('sample').hidden = mine;
}
function refresh() { keys = cfg.poster.keyCount ? keyDates(cfg, natal, sky) : []; days = affirmations(cfg, natal, sky, library); draw(); }
function remember() { if (mine && $('remember').checked) store.set(KEY, cfg); }

/* ---------- tabs ---------- */
function tab(name) { for (const t of ['today', 'poster', 'setup']) $(t).hidden = t !== name; document.querySelectorAll('nav [data-tab]').forEach(b => b.dataset.tab === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); history.replaceState(null, '', '#' + name); scrollTo(0, 0); }
document.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && !$('loading').offsetParent) tab(b.dataset.tab); });

/* ---------- today ---------- */
const todayIndex = () => { const n = new Date(); return Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(cfg.year, 0, 1)) / 864e5); };
const clampDay = i => Math.max(0, Math.min(sky.n - 1, i)), isoDay = i => sky.days[i].iso;
function show(i, live = false) {
  cur = clampDay(i); follow = live; const d = days[cur], t = new Date(d.iso + 'T00:00Z'), k = keys.find(x => x.day === cur), now = todayIndex();
  $('when').textContent = `${WEEK[t.getUTCDay()]} ${longDate(d.iso)}`; $('words').textContent = d.words;
  $('key').hidden = !k; if (k) $('key').innerHTML = `<b>Key date.</b> ${esc(k.event)}. Do: ${esc(k.do)}. Avoid: ${esc(k.avoid)}.`;
  $('why').innerHTML = [...d.why, `${phaseName(d.phase)} in the sky`].map(x => `<li>${esc(x)}</li>`).join('');
  $('pick').min = isoDay(0); $('pick').max = isoDay(sky.n - 1); $('pick').value = d.iso; $('prev').disabled = cur === 0; $('next').disabled = cur === sky.n - 1;
  $('note').textContent = !live ? '' : now < 0 ? `Your ${cfg.year} starts on 1 January. Here's the first one.` : now >= sky.n ? `${cfg.year} is complete. Choose a new year in Set up.` : '';
  $('fav').setAttribute('aria-pressed', favs.includes(d.words)); $('fav').textContent = favs.includes(d.words) ? 'Remove favourite' : 'Save as favourite';
  $('month').value = String(t.getUTCMonth()); wheel(); list(); arc();
}
function wheel() {
  const P = (a, r) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`, kd = new Set(keys.map(k => k.day)); let s = '';
  for (let i = 0; i < sky.n; i++) { const a = (i + .5) / sky.n * 2 * Math.PI, on = i === cur, k = kd.has(i); s += `<path d="M${P(a, on ? 92 : k ? 106 : 112)}L${P(a, on ? 130 : 124)}" stroke="var(--${on || k ? 'gold' : 'ink'})" stroke-width="${on ? 4 : k ? 2.4 : isoDay(i).endsWith('01') ? 1.6 : .7}"/>`; }
  MONTHS.forEach((m, j) => { const a = (j + .5) / 12 * 2 * Math.PI; s += `<text x="${Math.sin(a) * 140}" y="${-Math.cos(a) * 140 + 4}" text-anchor="middle" font-size="11.5" fill="var(--ink)">${m.slice(0, 3)}</text>`; });
  $('wheel').innerHTML = s + `<circle r="62" fill="var(--dark)" stroke="var(--gold)" stroke-width="1.2"/><path d="${litPath(days[cur].phase, 0, 0, 62, cfg.home.lat < 0)}" fill="#f0d594"/>`;
}
function list() {
  const m = $('month').value, row = d => `<li><button data-iso="${d.iso}" class="${d.iso === days[cur].iso ? 'on' : ''}"><b>${m === 'fav' ? shortDate(d.iso) : +d.iso.slice(8) + ' ' + WEEK[new Date(d.iso + 'T00:00Z').getUTCDay()].slice(0, 3)}</b><span>${esc(d.words)}</span></button></li>`;
  $('list').innerHTML = days.filter(d => m === 'fav' ? favs.includes(d.words) : +d.iso.slice(5, 7) - 1 === +m).map(row).join('') || '<li>No favourites yet. Save one from the day view.</li>';
}
function arc() { const a = yearArc(natal, sky); $('arcbox').hidden = !a.length; $('arc').innerHTML = a.map(x => `<li class="${cur >= x.from && cur <= x.to ? 'on' : ''}"><span>${shortDate(isoDay(x.from))} to ${shortDate(isoDay(x.to))}</span>${esc(x.theme[0].toUpperCase() + x.theme.slice(1))}</li>`).join(''); }
$('prev').onclick = () => show(cur - 1); $('next').onclick = () => show(cur + 1); $('now').onclick = () => show(todayIndex(), true);
$('pick').onchange = e => { const i = days.findIndex(d => d.iso === e.target.value); if (i >= 0) show(i); };
$('month').onchange = list; $('list').onclick = e => { const b = e.target.closest('button'); if (b) { show(days.findIndex(d => d.iso === b.dataset.iso)); scrollTo(0, 0); } };
$('wheel').onclick = e => { const b = $('wheel').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; if (Math.hypot(x, y) / b.width * 300 < 75) return; let a = Math.atan2(x, -y); if (a < 0) a += 2 * Math.PI; show(Math.floor(a / 2 / Math.PI * sky.n)); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(days[cur].words); $('note').textContent = 'Copied.'; } catch { $('note').textContent = 'Copying is blocked here. Press and hold the words instead.'; } };
$('say').onclick = () => { if (!('speechSynthesis' in window)) { $('note').textContent = "This browser can't read aloud."; return; } speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(days[cur].words); u.lang = navigator.language.startsWith('en') ? navigator.language : 'en-GB'; u.rate = .92; speechSynthesis.speak(u); };
$('fav').onclick = () => { const w = days[cur].words; favs = favs.includes(w) ? favs.filter(x => x !== w) : [...favs, w]; const ok = store.set(FAV, favs); show(cur, follow); if (!ok) $('note').textContent = "This browser won't keep favourites after you close the page."; };
$('ics').onclick = () => save(new Blob([calendarFile(days, keys, cfg.daily.time)], { type: 'text/calendar' }), `affirmations-${cfg.year}.ics`, 'note');
$('csv').onclick = () => save(new Blob([spreadsheet(days)], { type: 'text/csv' }), `affirmations-${cfg.year}.csv`, 'note');
document.addEventListener('visibilitychange', () => { if (!document.hidden && follow && sky && clampDay(todayIndex()) !== cur) show(todayIndex(), true); });

/* ---------- poster ---------- */
const names = { notes: 'Do and avoid notes', table: 'Key dates table', aspects: 'Aspect lines', houses: 'Houses', weekends: 'Weekend shading', birth: 'Birth date, time and place', legend: 'Symbol guide' };
function draw() {
  drawing = drawPoster(cfg, natal, sky, keys, fonts); const p = cfg.poster, set = page(p), [w, h] = paper(p), tile = $('tile').value;
  $('preview').innerHTML = drawing.svg({ ...set, title: drawing.title }).replace(/ width="[^"]*mm" height="[^"]*mm"/, '');
  const cm = v => (v / 10).toFixed(1).replace('.0', ''), g = tile && tileGrid(w, h, tile);
  $('fit').textContent = `${cm(w)} x ${cm(h)} cm. Smallest text prints at about ${set.smallest.toFixed(set.smallest < 10 ? 1 : 0)} pt.` + (set.smallest < 5 ? ' That is too small to read. ' + (p.layout === 'full' ? 'Choose a bigger size, or print the birth chart only.' : p.show.legend ? 'Switch off the symbol guide, or choose a bigger size.' : 'Choose a bigger size.') : set.smallest < 7 ? ' That is small, so check it on paper first.' : '') + (g ? ` It needs ${g.cols * g.rows} sheets, ${g.cols} across and ${g.rows} down.` : '');
  $('custom').hidden = p.size !== 'custom'; $('kcl').hidden = $('keybox').hidden = p.layout === 'chart'; $('bleed').disabled = !!tile;
  for (const k of ['notes', 'table', 'weekends']) $('show-' + k).closest('label').hidden = p.layout === 'chart';
  $('show-legend').closest('label').hidden = p.layout !== 'chart';
  if (drawing.missing.size) $('pnote').textContent = `The poster font has no letter for: ${[...drawing.missing].join(' ')}`;
}
function save(blob, name, where) {
  if (window !== window.top) { $(where).textContent = 'Downloads are switched off in this preview. They work on the published site.'; return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); $(where).textContent = `Saved ${name}.`;
}
const fileName = ext => `${cfg.poster.layout === 'chart' ? 'natal-chart' : 'natal-moon-wheel-' + cfg.year}-${cfg.poster.size === 'custom' ? paper(cfg.poster).map(Math.round).join('x') + 'mm' : cfg.poster.size.replace(/ /g, '')}.${ext}`;
$('pdf').onclick = async () => { const tile = $('tile').value; $('pnote').textContent = 'Making your PDF.'; try { save(await drawing.pdf({ ...page(cfg.poster, !tile && $('bleed').checked ? 3 : 0), title: drawing.title, tile }), fileName(tile ? 'tiles.pdf' : 'pdf'), 'pnote'); } catch { $('pnote').textContent = "The PDF couldn't be made in this browser. Update the browser, or download the SVG."; } };
$('svg').onclick = () => save(new Blob([drawing.svg({ ...page(cfg.poster, $('bleed').checked && !$('tile').value ? 3 : 0), title: drawing.title })], { type: 'image/svg+xml' }), fileName('svg'), 'pnote');
$('png').onclick = async () => {
  const s = page(cfg.poster), z = Math.min(4000 / Math.max(s.w, s.h), 300 / 25.4), img = new Image(), url = URL.createObjectURL(new Blob([drawing.svg({ ...s, title: drawing.title })], { type: 'image/svg+xml' }));
  try { img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = Math.round(s.w * z); c.height = Math.round(s.h * z); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); save(await new Promise(r => c.toBlob(r, 'image/png')), fileName('png'), 'pnote'); } catch { $('pnote').textContent = "The picture couldn't be made in this browser. Try the PDF."; } finally { URL.revokeObjectURL(url); }
};
$('print').onclick = () => {
  if (window !== window.top) { $('pnote').textContent = 'Printing is switched off in this preview. It works on the published site.'; return; }
  if ($('tile').value) { $('pnote').textContent = 'To print split pages, download the PDF and print it at 100%.'; return; }
  const s = page(cfg.poster); let st = $('pagesize'); if (!st) { st = document.createElement('style'); st.id = 'pagesize'; document.head.append(st); }
  st.textContent = `@page{size:${s.w}mm ${s.h}mm;margin:0}`; $('printarea').innerHTML = drawing.svg({ ...s, title: drawing.title }); print();
};
function keyEditor() {
  $('keys').innerHTML = keys.map(k => `<div class="key"><p><span>${k.n}. ${shortDate(k.iso)}</span> ${esc(k.event)}</p><label>Do<input maxlength="40" data-iso="${k.iso}" data-k="do" value="${esc(k.do)}"></label><label>Avoid<input maxlength="40" data-iso="${k.iso}" data-k="avoid" value="${esc(k.avoid)}"></label></div>`).join('') || '<p>Key dates are switched off.</p>';
}
$('keys').onchange = e => { const { iso, k } = e.target.dataset; cfg.notes[iso] = { ...cfg.notes[iso], [k]: e.target.value.trim() }; if (!e.target.value.trim()) delete cfg.notes[iso][k]; refresh(); keyEditor(); show(cur, follow); remember(); };
$('pform').onsubmit = e => e.preventDefault();
$('pform').addEventListener('input', () => {
  const p = cfg.poster; p.layout = $('pform').elements.layout.value; p.size = $('size').value; p.palette = $('palette').value; p.title = $('ptitle').value; p.accent = $('useaccent').checked ? $('accent').value : ''; p.keyCount = +$('keycount').value;
  if (+$('cw').value > 0 && +$('ch').value > 0) p.custom = { w: +$('cw').value, h: +$('ch').value, unit: $('cu').value };
  for (const k in p.show) p.show[k] = $('show-' + k).checked;
  $('pnote').textContent = ''; const n = keys.length; refresh(); if (n !== keys.length) keyEditor(); show(cur, follow); remember();
});

/* ---------- set up ---------- */
function buildForms() {
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  $('size').innerHTML = Object.entries(SIZES).map(([k, [w, h]]) => opt(k, k.includes('in') ? k : `${k} (${w} x ${h} mm)`)).join('') + opt('custom', 'Any other size');
  $('palette').innerHTML = Object.entries(PALETTES).map(([k, p]) => opt(k, p.label)).join('');
  $('shows').innerHTML += Object.entries(names).map(([k, l]) => `<label class="pick"><input type="checkbox" id="show-${k}">${l}</label>`).join('');
  $('focus').innerHTML += Object.entries(library.focus).map(([k, f]) => `<label class="pick"><input type="checkbox" id="focus-${esc(k)}" value="${esc(k)}">${esc(f.label)}</label>`).join('');
  $('orbs').innerHTML = Object.keys(DEFAULT_ORBS).map(k => `<label>${k[0].toUpperCase() + k.slice(1)}<input id="orb-${k}" type="number" min="0" max="12" step="0.5"></label>`).join('');
  $('month').innerHTML = MONTHS.map((m, i) => opt(i, m)).join('') + opt('fav', 'My favourites'); $('zones').innerHTML = (Intl.supportedValuesOf?.('timeZone') ?? []).map(z => `<option value="${z}">`).join('');
  combo('bcity', 'b'); combo('hcity', 'h');
}
const fill = (x, p) => { $(x + 'city').value = p.city; $(x + 'lat').value = p.lat; $(x + 'lon').value = p.lon; $(x + 'tz').value = p.tz; };
function fillForm() {
  const p = cfg.poster, d = cfg.daily; $('name').value = cfg.name; $('date').value = cfg.birth.date; $('time').value = cfg.birth.time ?? ''; $('notime').checked = !cfg.birth.time; $('time').disabled = !cfg.birth.time; fill('b', cfg.birth); fill('h', cfg.home);
  $('same').checked = cfg.birth.lat === cfg.home.lat && cfg.birth.lon === cfg.home.lon; $('homebox').hidden = $('same').checked; $('year').value = cfg.year; $('houses').value = cfg.houses; $('dtime').value = d.time; $('own').value = d.own.join('\n'); $('ownmode').value = d.ownMode; $('remember').checked = !!store.get(KEY);
  Object.entries({ ...DEFAULT_ORBS, ...cfg.orbs }).forEach(([k, v]) => $('orb-' + k).value = v); document.querySelectorAll('#focus input').forEach(i => i.checked = d.focus.includes(i.value));
  $('pform').elements.layout.value = p.layout; $('size').value = p.size; $('palette').value = p.palette; $('cw').value = p.custom.w; $('ch').value = p.custom.h; $('cu').value = p.custom.unit; $('ptitle').value = p.title; $('useaccent').checked = !!p.accent; $('accent').value = p.accent || PALETTES[p.palette].gold; $('keycount').value = p.keyCount; for (const k in p.show) $('show-' + k).checked = p.show[k]; keyEditor();
}
function readForm() {
  const place = x => ({ city: $(x + 'city').value.trim(), lat: $(x + 'lat').value === '' ? NaN : +$(x + 'lat').value, lon: $(x + 'lon').value === '' ? NaN : +$(x + 'lon').value, tz: $(x + 'tz').value.trim() }), b = place('b');
  if (!$('notime').checked && !$('time').value) throw new Error("Enter your birth time, or tick that you don't know it.");
  return checkConfig({ ...cfg, name: $('name').value.trim(), year: +$('year').value, houses: $('houses').value, orbs: Object.fromEntries(Object.keys(DEFAULT_ORBS).map(k => [k, +$('orb-' + k).value])), birth: { date: $('date').value, time: $('notime').checked ? null : $('time').value, ...b }, home: $('same').checked ? b : place('h'), daily: { focus: [...document.querySelectorAll('#focus input:checked')].map(i => i.value), time: $('dtime').value, own: $('own').value.split('\n'), ownMode: $('ownmode').value } });
}
$('form').onsubmit = e => {
  e.preventDefault(); $('err').textContent = '';
  try { const next = readForm(); if (next.year !== cfg.year || next.birth.date !== cfg.birth.date) next.notes = {}; cfg = next; mine = true; } catch (x) { $('err').textContent = x.message; return; }
  const keep = $('remember').checked; if (!keep) store.drop(KEY); compute(); $('remember').checked = keep; remember(); tab('today'); $('note').textContent ||= 'Your chart is ready.';
};
$('notime').onchange = () => { $('time').disabled = $('notime').checked; }; $('same').onchange = () => { $('homebox').hidden = $('same').checked; };
$('export').onclick = () => { try { save(new Blob([JSON.stringify(readForm(), null, 2)], { type: 'application/json' }), 'my-chart.profile.json', 'err'); } catch (x) { $('err').textContent = x.message; } };
$('import').onclick = () => $('file').click();
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { let raw; try { raw = JSON.parse(await f.text()); } catch { throw new Error("That file isn't a settings file from this app."); } cfg = checkConfig(raw); mine = true; const keep = $('remember').checked; compute(); $('remember').checked = keep; remember(); $('err').textContent = ''; tab('today'); } catch (x) { $('err').textContent = x.message; } };
$('clear').onclick = () => { store.drop(KEY); store.drop(FAV); favs = []; mine = false; cfg = JSON.parse(JSON.stringify({ ...SAMPLE, year: cfg.year })); compute(); $('err').textContent = 'Cleared. Showing the sample again.'; };
function placements() {
  const w = []; if (natal.when.ambiguous) w.push('Your birth time happened twice that day, because the clocks went back. The first one is used.'); if (natal.when.missing) w.push("That birth time didn't exist, because the clocks went forward. Check the time."); if (natal.known && natal.system !== cfg.houses) w.push("Placidus houses don't work this far north or south, so Whole Sign houses are used."); if (!natal.known) w.push('Without a birth time there are no houses, and the Moon could be up to 7 degrees out.'); $('warn').textContent = w.join(' ');
  const rows = natal.points.map(p => [p.name, p.lon, p.retro, p.house]); if (natal.known) rows.push(['Ascendant', natal.asc, false, ''], ['Midheaven', natal.mc, false, '']);
  $('table').innerHTML = `<tr><th>Point</th><th>Position</th>${natal.known ? '<th>House</th>' : ''}</tr>` + rows.map(([n, l, r, h]) => { const v = dms(l); return `<tr><td>${n}</td><td>${v.text} ${v.sign}${r ? ', retrograde' : ''}</td>${natal.known ? `<td>${h ?? ''}</td>` : ''}</tr>`; }).join('');
}

/* ---------- place search, from a list that ships with the app ---------- */
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function loadCities() { if (cities) return; const [c, t] = await Promise.all([json('data/cities.json'), import('../vendor/tz-lookup.js')]); tzLookup = t.default; cities = c.map(x => [...x, plain(x[0])]); }
function combo(id, x) {
  const input = $(id), box = $(id + '-list'); let hits = [], at = -1; const region = new Intl.DisplayNames(['en'], { type: 'region' }), label = c => `${c[0]}, ${c[2] ? c[2] + ', ' : ''}${region.of(c[1])}`;
  const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }, paint = () => { box.innerHTML = hits.map((c, i) => `<li role="option" id="${id}-${i}" aria-selected="${i === at}">${esc(label(c))}</li>`).join('') || '<li>No match. Try the nearest bigger town.</li>'; box.hidden = false; input.setAttribute('aria-expanded', 'true'); if (at >= 0) input.setAttribute('aria-activedescendant', `${id}-${at}`); };
  const choose = i => { const c = hits[i]; if (!c) return; fill(x, { city: `${c[0]}, ${c[1]}`, lat: c[3], lon: c[4], tz: tzLookup(c[3], c[4]) }); close(); };
  input.oninput = async () => { ['lat', 'lon', 'tz'].forEach(k => $(x + k).value = ''); const q = plain(input.value.split(',')[0].trim()); if (q.length < 2) return close(); try { await loadCities(); } catch { box.innerHTML = '<li>The place list could not load. Check your connection.</li>'; box.hidden = false; return; } if (plain(input.value.split(',')[0].trim()) !== q) return; hits = [...cities.filter(c => c[5] === q), ...cities.filter(c => c[5] !== q && c[5].startsWith(q)), ...cities.filter(c => !c[5].startsWith(q) && c[5].includes(q))].slice(0, 12); at = -1; paint(); };
  input.onkeydown = e => { if (box.hidden) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; paint(); } else if (e.key === 'Enter') { e.preventDefault(); choose(Math.max(0, at)); } else if (e.key === 'Escape') close(); };
  box.onmousedown = e => { e.preventDefault(); const l = e.target.closest('[role=option]'); if (l) choose([...box.children].indexOf(l)); }; input.onblur = () => setTimeout(close, 150);
}

start().catch(e => { console.error(e); $('loading').innerHTML = '<p>The app could not start. If you opened the file directly, run it from a web server instead. The README shows how.</p>'; });
