/* Path helpers and palettes shared by the anatomy drawing. */
window.RB_SHAPES = (() => {
  const NUM = /-?\d*\.?\d+/g;
  const f = n => +n.toFixed(1);

  // Path from a start point and segments: [x,y] = line, [x1,y1,x2,y2,x,y] = cubic
  const P = (s, segs, close = true) => {
    let d = `M${s[0]} ${s[1]}`;
    for (const g of segs) d += g.length === 2 ? `L${g[0]} ${g[1]}` : `C${g.join(' ')}`;
    return d + (close ? 'Z' : '');
  };
  // Symmetric shape: left half from top-centre to bottom-centre, right half mirrored back
  const S = (s, segs) => {
    const pts = [s];
    segs.forEach(g => pts.push(g.length === 2 ? g : [g[4], g[5]]));
    let d = P(s, segs, false);
    for (let i = segs.length - 1; i >= 0; i--) {
      const g = segs[i], p = pts[i];
      d += g.length === 2 ? `L${f(400 - p[0])} ${p[1]}`
        : `C${f(400 - g[2])} ${g[3]} ${f(400 - g[0])} ${g[1]} ${f(400 - p[0])} ${p[1]}`;
    }
    return d + 'Z';
  };
  // Mirror across x = 200 (paths use only M/L/C/Q/Z with absolute pairs)
  const mir = d => { let i = 0; return d.replace(NUM, n => (i++ % 2 === 0) ? f(400 - +n) : n); };
  const E = (cx, cy, rx, ry) => {
    const a = rx * .5523, b = ry * .5523;
    return `M${f(cx - rx)} ${cy}C${f(cx - rx)} ${f(cy - b)} ${f(cx - a)} ${f(cy - ry)} ${cx} ${f(cy - ry)}C${f(cx + a)} ${f(cy - ry)} ${f(cx + rx)} ${f(cy - b)} ${f(cx + rx)} ${cy}C${f(cx + rx)} ${f(cy + b)} ${f(cx + a)} ${f(cy + ry)} ${cx} ${f(cy + ry)}C${f(cx - a)} ${f(cy + ry)} ${f(cx - rx)} ${f(cy + b)} ${f(cx - rx)} ${cy}Z`;
  };
  // Long bone with knobbly ends from a to b; ka/kb set each end's knob size
  const bone = (a, b, w, ka, kb = ka) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, h = w / 2;
    const T = (s, t) => `${f(a[0] + ux * s + nx * t)} ${f(a[1] + uy * s + ny * t)}`;
    const k = kb, j = ka;
    return `M${T(j * 1.6, -h)}L${T(L - k * 1.6, -h)}C${T(L - k * .9, -h)} ${T(L - k * 1.1, -k * 1.15)} ${T(L - k * .2, -k * 1.1)}C${T(L + k * .8, -k * 1.1)} ${T(L + k * .95, -k * .2)} ${T(L + k * .35, 0)}C${T(L + k * .95, k * .2)} ${T(L + k * .8, k * 1.1)} ${T(L - k * .2, k * 1.1)}C${T(L - k * 1.1, k * 1.15)} ${T(L - k * .9, h)} ${T(L - k * 1.6, h)}L${T(j * 1.6, h)}C${T(j * .9, h)} ${T(j * 1.1, j * 1.15)} ${T(j * .2, j * 1.1)}C${T(-j * .8, j * 1.1)} ${T(-j * .95, j * .2)} ${T(-j * .35, 0)}C${T(-j * .95, -j * .2)} ${T(-j * .8, -j * 1.1)} ${T(j * .2, -j * 1.1)}C${T(j * 1.1, -j * 1.15)} ${T(j * .9, -h)} ${T(j * 1.6, -h)}Z`;
  };
  const bbox = d => {
    const n = d.match(NUM).map(Number);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i + 1 < n.length; i += 2) {
      x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]);
      y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // base, shadow, highlight, line
  const PAL = {
    skin: ['#e6b594', '#c48868', '#f7d6bf', '#8e5a40'], lip: ['#c07f72', '#9d6055', '#d89a8d', '#78433a'],
    sclera: ['#f3ece6', '#d6cbc2', '#ffffff', '#8e5a40'], iris: ['#4a3328', '#2c1d17', '#6b4c3e', '#1d120e'],
    muscle: ['#c4443e', '#8c2927', '#e5786a', '#5a1414'], muscle2: ['#b03b37', '#782222', '#d4685d', '#4f1212'],
    tendon: ['#ede0cc', '#c6b191', '#faf3e8', '#8a7454'], under: ['#561a1d', '#3b1013', '#702a2d', '#2a0a0c'],
    lung: ['#e79aa8', '#bd6a7e', '#f7c6cf', '#8a3f52'], heart: ['#bd2f3d', '#841729', '#e25f69', '#580d18'],
    heart2: ['#a2283a', '#6e1425', '#c94b59', '#4c0c16'], vein: ['#4a62c4', '#2f408a', '#8297e8', '#1d2a60'],
    artery: ['#c8283a', '#8e1626', '#f07a86', '#5a0a14'], pulm: ['#6a6fc8', '#474b94', '#9ca1ea', '#2c2f66'],
    liver: ['#8a3a35', '#5d2220', '#b55a51', '#3d1412'], gall: ['#7ea25a', '#56753a', '#a9c985', '#3a5226'],
    spleen: ['#7c3e61', '#552a43', '#a5648a', '#391a2d'], stomach: ['#e4a187', '#bb755f', '#f6c8b2', '#874b39'],
    panc: ['#e6bd78', '#bd924d', '#f6daa5', '#87632e'], gut: ['#ecae9e', '#c67c70', '#fad2c7', '#8b4e44'],
    colon: ['#d99280', '#ad6659', '#efb8a7', '#7b3f35'], kidney: ['#9c3a40', '#6a2027', '#c76068', '#481218'],
    adrenal: ['#dfae49', '#b5842b', '#f3d081', '#7b5815'], bladder: ['#ebc07d', '#c69854', '#f9dba9', '#8b6831'],
    ureter: ['#e5c69d', '#bfa077', '#f6e2c4', '#8a6c46'], brain: ['#e8afbc', '#c17c8e', '#f7d2db', '#8a4a5b'],
    brain2: ['#d2909e', '#a66479', '#e9b2bf', '#78394b'], diaph: ['#c5534f', '#913533', '#e5857f', '#5c1c1a'],
    trach: ['#ecd9d0', '#c5a99e', '#faefe9', '#8a6f63'], esoph: ['#da998f', '#ae6c63', '#efbcb3', '#784139'],
    thyroid: ['#b44f5d', '#883341', '#d57985', '#581c26'], cart: ['#d3e2e6', '#a6b9bf', '#edf5f7', '#6b8086'],
    bone: ['#ece1ca', '#c4b28c', '#faf4e7', '#82704e'], bone2: ['#dacdaf', '#b09c75', '#ede3cb', '#73613d'],
    dark: ['#2a1f22', '#1a1214', '#3a2c30', '#000000']
  };
  const TEX = { muscle: 'fib', muscle2: 'fib', lung: 'dots', brain: 'gyri', bone: 'stip', bone2: 'stip', liver: 'stip', kidney: 'stip', spleen: 'stip', heart: 'stip', heart2: 'stip', panc: 'lob', stomach: 'stip', skin: '' };

  return { P, S, mir, E, bone, bbox, rng, f, PAL, TEX };
})();
