// A tiny drawing surface. Shapes go into one list, then come out as SVG or as a vector PDF.
// All lettering is drawn as outlines, so no font can go missing at a print shop.
import GLYPHS from './glyphs.js';
const f3 = v => (Math.round(v * 1000) / 1000).toString();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Drawing {
  constructor(fonts) { this.fonts = fonts; this.items = []; this.missing = new Set(); }
  path(d, o = {}) { this.items.push({ d, fill: null, stroke: null, w: .2, ...o }); }
  line(a, b, stroke, w = .2, o = {}) { this.path(`M${f3(a[0])} ${f3(a[1])}L${f3(b[0])} ${f3(b[1])}`, { stroke, w, ...o }); }
  circle([x, y], r, o = {}) { this.path(`M${f3(x - r)} ${f3(y)}A${f3(r)} ${f3(r)} 0 1 1 ${f3(x + r)} ${f3(y)}A${f3(r)} ${f3(r)} 0 1 1 ${f3(x - r)} ${f3(y)}Z`, o); }
  /** Lay out a string: glyph outlines, positions and total width. */
  shape(str, face, size, ls = 0) {
    let x = 0, prev = null; const run = [];
    for (const ch of String(str)) {
      let font = this.fonts[face].find(f => f.charToGlyphIndex(ch) > 0);
      if (!font) { this.missing.add(ch); font = this.fonts[face][0]; }
      const g = font.charToGlyph(font.charToGlyphIndex(ch) > 0 ? ch : '?'), k = size / font.unitsPerEm;
      if (prev?.font === font) x += font.getKerningValue(prev.g, g) * k;
      run.push({ g, x, k, adv: g.advanceWidth * k }); x += g.advanceWidth * k + ls; prev = { g, font };
    }
    return { run, width: Math.max(0, x - ls) };
  }
  width(str, face, size, ls) { return this.shape(str, face, size, ls).width; }
  text(str, [x, y], size, { face = 'regular', fill, anchor = 'm', ls = 0, rot = 0, max = Infinity } = {}) {
    let s = this.shape(str, face, size, ls);
    if (s.width > max) { const z = max / s.width; size *= z; ls *= z; s = this.shape(str, face, size, ls); }
    const x0 = anchor === 's' ? 0 : anchor === 'e' ? -s.width : -s.width / 2, a = rot * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    let d = ''; for (const r of s.run) d += outline(r.g, r.k * c, r.k * n, r.k * n, -r.k * c, x + (x0 + r.x) * c, y + (x0 + r.x) * n);
    if (d) this.path(d, { fill }); return s.width;
  }
  /** Text on a circle. deg is clockwise from the top; it flips in the lower half so it stays readable. */
  arcText(str, [cx, cy], deg, r, size, { face, fill, ls = 0 }) {
    const s = this.shape(str, face, size, ls), flip = deg > 90 && deg < 270, rb = flip ? r + size * .34 : r - size * .34; let d = '';
    for (const g of s.run) {
      const off = (g.x + g.adv / 2 - s.width / 2) / rb * 180 / Math.PI, an = (flip ? deg - off : deg + off) * Math.PI / 180, q = an + (flip ? Math.PI : 0), c = Math.cos(q), n = Math.sin(q);
      d += outline(g.g, g.k * c, g.k * n, g.k * n, -g.k * c, cx + rb * Math.sin(an) - g.adv / 2 * c, cy - rb * Math.cos(an) - g.adv / 2 * n);
    }
    this.path(d, { fill });
  }
  symbol(name, [x, y], h, fill) {
    if (name === 'Sun') { this.circle([x, y], h * .43, { stroke: fill, w: h * .07 }); this.circle([x, y], h * .08, { fill }); return; }
    this.path(map(GLYPHS[name], (px, py) => [x + px * h, y + py * h]), { fill });
  }
  svg({ w, h, view, title }) {
    const body = this.items.map(i => `<path d="${i.d}" fill="${i.fill ?? 'none'}"${i.stroke ? ` stroke="${i.stroke}" stroke-width="${f3(i.w)}"` : ''}${i.dash ? ` stroke-dasharray="${i.dash.map(f3).join(' ')}"` : ''}${i.cap ? ' stroke-linecap="round"' : ''}${i.op ? ` opacity="${i.op}"` : ''}/>`).join('\n');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${view.map(f3).join(' ')}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>\n${body}\n</svg>\n`;
  }
  /** One vector page with trim and bleed boxes, or a set of tiles for a home printer. */
  async pdf({ w, h, view, bleed, title, tile }) {
    const mm = 72 / 25.4, s = w / view[2] * mm, H = h * mm, col = c => [1, 3, 5].map(i => f3(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');
    const ops = [...new Set(this.items.map(i => i.op).filter(Boolean))], out = [`${f3(s)} 0 0 ${f3(-s)} ${f3(-view[0] * s)} ${f3(H + view[1] * s)} cm`];
    for (const i of this.items) {
      out.push('q'); if (i.op) out.push(`/G${ops.indexOf(i.op)} gs`);
      if (i.fill) out.push(col(i.fill) + ' rg'); if (i.stroke) out.push(`${col(i.stroke)} RG ${f3(i.w)} w${i.cap ? ' 1 J' : ''}${i.dash ? ` [${i.dash.map(f3).join(' ')}] 0 d` : ''}`);
      out.push(pdfPath(i.d), i.fill && i.stroke ? 'B' : i.fill ? 'f' : 'S', 'Q');
    }
    const enc = new TextEncoder(), raw = enc.encode(out.join('\n')), z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    const W = w * mm, b = bleed * mm, hex = 'FEFF' + Array.from(title).map(c => c.length > 1 ? '' : c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase();
    const pages = tile ? tiles(w, h, tile) : [{ w: W, h: H, at: [0, 0], extra: `/BleedBox[0 0 ${f3(W)} ${f3(H)}]/TrimBox[${f3(b)} ${f3(b)} ${f3(W - b)} ${f3(H - b)}]`, clip: '' }];
    const kids = pages.map((_, k) => `${6 + k * 2} 0 R`).join(' ');
    const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${kids}]/Count ${pages.length}>>`, { z, head: `/Type/XObject/Subtype/Form/BBox[0 0 ${f3(W)} ${f3(H)}]/Resources<</ExtGState<<${ops.map((o, k) => `/G${k}<</ca ${o}/CA ${o}>>`).join('')}>>>>` }, `<</Title<${hex}>/Creator(Natal Moon Wheel)>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
    pages.forEach((p, k) => {
      const c = `q ${p.clip} 1 0 0 1 ${f3(p.at[0])} ${f3(p.at[1])} cm /Art Do Q ${p.marks ?? ''}`;
      objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f3(p.w)} ${f3(p.h)}]${p.extra ?? ''}/Contents ${7 + k * 2} 0 R/Resources<</XObject<</Art 3 0 R>>/Font<</F 5 0 R>>>>>>`, `<</Length ${c.length}>>\nstream\n${c}\nendstream`);
    });
    const parts = []; let pos = 0; const put = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); pos += u.length; }, at = [];
    put('%PDF-1.4\n%\u00e2\u00e3\n');
    objs.forEach((o, i) => { at.push(pos); put(`${i + 1} 0 obj\n`); if (o.z) { put(`<<${o.head}/Length ${o.z.length}/Filter/FlateDecode>>\nstream\n`); put(o.z); put('\nendstream'); } else put(o); put('\nendobj\n'); });
    const x = pos, n = objs.length + 1; put(`xref\n0 ${n}\n0000000000 65535 f \n${at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${n}/Root 1 0 R/Info 4 0 R>>\nstartxref\n${x}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
}
function outline(g, a, b, c, d, e, f) {
  let s = ''; const p = (x, y) => `${f3(a * x + c * y + e)} ${f3(b * x + d * y + f)}`;
  for (const q of g.path.commands) s += q.type === 'Z' ? 'Z' : q.type === 'C' ? `C${p(q.x1, q.y1)} ${p(q.x2, q.y2)} ${p(q.x, q.y)}` : q.type === 'Q' ? `Q${p(q.x1, q.y1)} ${p(q.x, q.y)}` : q.type + p(q.x, q.y);
  return s;
}
const tokens = d => [...d.matchAll(/([MLHVCQAZ])([^MLHVCQAZ]*)/g)].map(m => [m[1], (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)]);
function map(d, fn) { // absolute M L H V C Q Z only
  let x = 0, y = 0, s = '';
  for (const [c, n] of tokens(d)) {
    if (c === 'Z') { s += 'Z'; continue; }
    const pts = c === 'H' ? n.map(v => [v, y]) : c === 'V' ? n.map(v => [x, v]) : n.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []);
    s += (c === 'H' || c === 'V' ? 'L' : c) + pts.map(([u, v]) => fn(u, v).map(f3).join(' ')).join(' '); [x, y] = pts[pts.length - 1];
  }
  return s;
}
function pdfPath(d) {
  let x = 0, y = 0, o = [];
  const cubic = p => { o.push(p.map(f3).join(' ') + ' c'); [x, y] = p.slice(4); };
  for (const [c, n] of tokens(d)) {
    if (c === 'M' || c === 'L') for (let i = 0; i < n.length; i += 2) { [x, y] = [n[i], n[i + 1]]; o.push(`${f3(x)} ${f3(y)} ${c === 'M' && !i ? 'm' : 'l'}`); }
    else if (c === 'H') n.forEach(v => { x = v; o.push(`${f3(x)} ${f3(y)} l`); });
    else if (c === 'V') n.forEach(v => { y = v; o.push(`${f3(x)} ${f3(y)} l`); });
    else if (c === 'C') for (let i = 0; i < n.length; i += 6) cubic(n.slice(i, i + 6));
    else if (c === 'Q') for (let i = 0; i < n.length; i += 4) { const [a, b, u, v] = n.slice(i, i + 4); cubic([x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), u + 2 / 3 * (a - u), v + 2 / 3 * (b - v), u, v]); }
    else if (c === 'A') arc(x, y, ...n).forEach(cubic);
    else o.push('h');
  }
  return o.join(' ');
}
function arc(x1, y1, rx, ry, _rot, large, sweep, x2, y2) { // SVG arc (no rotation) to cubic curves
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, l = dx * dx / rx / rx + dy * dy / ry / ry; if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
  const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx) / (rx * rx * dy * dy + ry * ry * dx * dx))) * (large === sweep ? -1 : 1);
  const cxp = q * rx * dy / ry, cyp = -q * ry * dx / rx, cx = cxp + (x1 + x2) / 2, cy = cyp + (y1 + y2) / 2;
  const a1 = Math.atan2((dy - cyp) / ry, (dx - cxp) / rx); let da = Math.atan2((-dy - cyp) / ry, (-dx - cxp) / rx) - a1;
  if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9)), t = da / n, k = 4 / 3 * Math.tan(t / 4), out = [];
  for (let i = 0; i < n; i++) { const a = a1 + i * t, b = a + t; out.push([cx + rx * (Math.cos(a) - k * Math.sin(a)), cy + ry * (Math.sin(a) + k * Math.cos(a)), cx + rx * (Math.cos(b) + k * Math.sin(b)), cy + ry * (Math.sin(b) - k * Math.cos(b)), cx + rx * Math.cos(b), cy + ry * Math.sin(b)]); }
  out[n - 1][4] = x2; out[n - 1][5] = y2; return out;
}

/** Split a big poster over small sheets. 10 mm margins, 10 mm overlap to glue, cut marks and a page label. */
export function tileGrid(w, h, sheet) {
  const lap = 10, count = (a, c) => a <= c ? 1 : Math.ceil((a - lap) / (c - lap)), size = { a4: [210, 297], letter: [215.9, 279.4] }[sheet];
  return [size, [size[1], size[0]]].map(([pw, ph]) => ({ pw, ph, cw: pw - 20, ch: ph - 20, lap, cols: count(w, pw - 20), rows: count(h, ph - 20) })).reduce((a, b) => b.cols * b.rows < a.cols * a.rows ? b : a);
}
function tiles(w, h, sheet) {
  const mm = 72 / 25.4, g = tileGrid(w, h, sheet), out = [];
  for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
    const x = c * (g.cw - g.lap), top = r * (g.ch - g.lap), M = 10 * mm, L = (10 + g.cw) * mm, T = (g.ph - 10) * mm, m = [];
    for (const [px, py] of [[M, M], [L, M], [M, T], [L, T]]) m.push(`${f3(px)} ${f3(py + (py === M ? -14 : 14))} m ${f3(px)} ${f3(py)} l`, `${f3(px + (px === M ? -14 : 14))} ${f3(py)} m ${f3(px)} ${f3(py)} l`);
    out.push({ w: g.pw * mm, h: g.ph * mm, at: [(10 - x) * mm, (g.ph - 10 + top - h) * mm], clip: `${f3(M)} ${f3(M)} ${f3(g.cw * mm)} ${f3(g.ch * mm)} re W n`, marks: `0.5 G 0.3 w ${m.join(' ')} S BT 0.4 g /F 8 Tf ${f3(M + 20)} ${f3(M - 12)} Td (Row ${r + 1}, column ${c + 1}. Print at 100%. Overlap 10 mm.) Tj ET` });
  }
  return out;
}
