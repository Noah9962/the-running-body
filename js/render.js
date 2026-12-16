/* Turns the anatomy shapes into shaded SVG: gradient body, shadow edge, rim light, surface texture. */
(() => {
  const { E, bbox, rng, f, PAL, TEX } = window.RB_SHAPES;
  const G = window.RB_GEO;
  let cid = 0;
  const used = new Set();

  const texture = (s, bb, r) => {
    const [, sh, hi] = PAL[s.c], kind = TEX[s.c], area = bb.w * bb.h;
    if (kind === 'fib') {
      const a = (s.fib || 0) * Math.PI / 180, dx = Math.sin(a), dy = Math.cos(a), nx = dy, ny = -dx;
      const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2, R = Math.hypot(bb.w, bb.h) / 2 + 2;
      let d = '';
      for (let t = -R; t <= R; t += 2.6) {
        const ox = cx + nx * t, oy = cy + ny * t, bow = (r() - .5) * 2.4;
        d += `M${f(ox - dx * R)} ${f(oy - dy * R)}Q${f(ox + nx * bow)} ${f(oy + ny * bow)} ${f(ox + dx * R)} ${f(oy + dy * R)}`;
      }
      return `<path class="tx" d="${d}" stroke="${sh}" opacity=".4"/>`;
    }
    if (kind === 'gyri') {
      let d = '';
      for (let y = bb.y + 5; y < bb.y + bb.h; y += 5.5) {
        let x = bb.x, yy = y + (r() - .5) * 3;
        d += `M${f(x)} ${f(yy)}`;
        while (x < bb.x + bb.w) {
          const nx = x + 5 + r() * 6, ny = y + (r() - .5) * 6;
          d += `Q${f((x + nx) / 2)} ${f(ny + (r() - .5) * 8)} ${f(nx)} ${f(ny)}`;
          x = nx;
        }
      }
      return `<path class="tx" d="${d}" stroke="${sh}" opacity=".75"/>`;
    }
    if (kind === 'dots' || kind === 'stip' || kind === 'lob') {
      const big = kind === 'dots', n = Math.min(big ? 150 : 110, area / (big ? 26 : kind === 'lob' ? 20 : 55)) | 0;
      let d = '', e = '';
      for (let i = 0; i < n; i++) {
        const x = bb.x + r() * bb.w, y = bb.y + r() * bb.h, rr = big ? .8 + r() * 1.8 : kind === 'lob' ? 1.2 + r() * 1.4 : .35 + r() * .6;
        (i % 4 === 0 && big ? (e += E(f(x), f(y), f(rr), f(rr))) : (d += E(f(x), f(y), f(rr), f(rr))));
      }
      return `<path d="${d}" fill="${sh}" opacity="${big ? .28 : kind === 'lob' ? .3 : .4}"/>` + (e ? `<path d="${e}" fill="${hi}" opacity=".35"/>` : '');
    }
    return '';
  };

  const shade = s => {
    const [b, sh, hi, ln] = PAL[s.c];
    if (s.k === 'flat') return `<path d="${s.d}" fill="${b}"${s.op ? ` opacity="${s.op}"` : ''}/>`;
    if (s.k === 'line') return `<path class="fl" d="${s.d}" stroke="${ln}" opacity="${s.op || .7}" style="stroke-width:${s.w || 1.1}px"/>`;
    if (s.k === 'tube') {
      const w = s.w2 || (typeof s.w === 'number' ? s.w : 1);
      return `<path class="tk" d="${s.d}" stroke="${ln}" stroke-width="${f(4.8 * w)}"/><path d="${s.d}" fill="none" stroke="${b}" stroke-width="${f(3.4 * w)}" stroke-linecap="round"/><path d="${s.d}" fill="none" stroke="${hi}" stroke-width="${f(1.1 * w)}" stroke-linecap="round" opacity=".8" transform="translate(-.5 -.5)"/><path class="hit" d="${s.d}"/>`;
    }
    used.add(s.c);
    const id = ++cid, bb = bbox(s.d), m = Math.min(bb.w, bb.h);
    const dx = f(Math.max(.9, Math.min(5, m * .1))), r = rng(id * 7919 + 13);
    const soft = (s.soft || []).map(([x, y, a, c, t]) => `<path d="${E(x, y, a, c)}" fill="url(#${t === 's' ? 'sf' : 'sl'}-${s.c})"/>`).join('');
    const det = (s.det || []).map(d => `<path class="det" d="${d}" stroke="${ln}"/>`).join('');
    const heat = s.h ? `<path class="heat" d="${s.d}" style="opacity:calc(var(--heat) * ${s.h})"/>` : '';
    return `<clipPath id="c${id}"><path d="${s.d}"/></clipPath><g clip-path="url(#c${id})">`
      + `<path d="${s.d}" fill="${sh}"/><path d="${s.d}" fill="url(#g-${s.c})" transform="translate(${-dx} ${f(-dx * 1.1)})"/>`
      + `${soft}${texture(s, bb, r)}<path d="${s.d}" fill="none" stroke="${hi}" stroke-width="1.3" opacity=".65" transform="translate(.9 1)"/>${det}${heat}</g>`
      + `<path class="ol${s.u ? ' u' : ''}" d="${s.d}" stroke="${ln}"/>`;
  };

  const renderSet = (list, names) => {
    const items = [], idx = {};
    for (const s of list) {
      if (!s.p) { items.push({ d: [s] }); continue; }
      if (idx[s.p] === undefined) { idx[s.p] = items.length; items.push({ p: s.p, d: [] }); }
      items[idx[s.p]].d.push(s);
    }
    return items.map(it => {
      if (!it.p) return `<g class="dc">${shade(it.d[0])}</g>`;
      const wraps = {};
      let inner = '';
      for (const s of it.d) {
        if (typeof s.w === 'string') { (wraps[s.w] = wraps[s.w] || []).push(s); continue; }
        inner += shade(s);
      }
      for (const w in wraps) inner += `<g class="${w}">${wraps[w].map(shade).join('')}</g>`;
      return `<g class="p" data-part="${it.p}" tabindex="0" role="button" aria-label="${names[it.p] || it.p}">${inner}</g>`;
    }).join('');
  };

  const defs = () => [...used].map(c => {
    const [b, sh, hi] = PAL[c];
    return `<linearGradient id="g-${c}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".42" stop-color="${b}"/><stop offset="1" stop-color="${sh}"/></linearGradient>`
      + `<radialGradient id="sf-${c}"><stop offset="0" stop-color="${sh}" stop-opacity=".6"/><stop offset="1" stop-color="${sh}" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="sl-${c}"><stop offset="0" stop-color="${hi}" stop-opacity=".7"/><stop offset="1" stop-color="${hi}" stop-opacity="0"/></radialGradient>`;
  }).join('');

  G.build = names => {
    const pick = (L, v) => G.shapes.filter(s => s.L === L && s.v === v);
    const layer = (L, inner) => `<g class="layer" data-l="${L}"><g class="plx">${inner}</g></g>`;
    const set = (L, v) => renderSet(pick(L, v), names);
    const body = layer('bone', set('bone', 'f'))
      + layer('organs', `<g class="gr">${G.GHOST_RIBS.map(d => `<path d="${d}"/>`).join('')}</g>${set('organs', 'f')}`)
      + layer('muscle', `<g class="view" data-v="f">${set('muscle', 'f')}</g><g class="view" data-v="b">${set('muscle', 'b')}</g>`)
      + layer('skin', set('skin', 'f'));
    return `<defs>${defs()}</defs><ellipse class="floor" cx="200" cy="914" rx="70" ry="8"/>`
      + `<g class="layer ghost"><g class="plx"><path class="gol" d="${G.BODY}"/><path class="gf" d="${G.BODY}"/></g></g>` + body;
  };
})();
