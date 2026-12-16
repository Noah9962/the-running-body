{
  const D = window.RB_DATA, A = window.RB_AUDIO, G = window.RB_GEO;
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const LIDS = D.LAYERS.map(l => l.id);
  const LCOL = { skin: '#f0b48e', muscle: '#dd4f47', organs: '#f28fa2', bone: '#f2e8d3' };
  const names = Object.fromEntries(Object.entries(D.PARTS).map(([k, v]) => [k, v.name]));
  const svg = $('#body'), stage = $('#stage'), fig = $('#fig'), panel = $('#panel');
  const pbody = $('#pbody'), pscroll = $('#pscroll'), tip = $('#tip');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const narrowQ = matchMedia('(max-width: 899px)');
  const narrow = () => narrowQ.matches;
  const vib = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) { } };

  svg.innerHTML = G.build(names);
  const layerEls = LIDS.map(id => svg.querySelector(`.layer[data-l="${id}"]`));
  const ghost = svg.querySelector('.ghost');
  const partsIn = L => Object.keys(D.PARTS).filter(k => D.PARTS[k].L === L);

  let li = 0, view = 'f', sel = null, pace = 1, sheet = 'peek', hb = 0;

  // ---------- tabs, pace ----------
  const tabs = $('#tabs');
  tabs.innerHTML = D.LAYERS.map((l, i) => `<button class="tab" type="button" role="tab" id="tab-${l.id}" aria-selected="${i === 0}" data-i="${i}"><i style="background:${LCOL[l.id]}"></i>${l.name}<small>${partsIn(l.id).length} parts</small></button>`).join('');
  tabs.addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) { A.unlock(); setLayer(+b.dataset.i); } });

  const seg = $('#seg'), read = $('#read');
  seg.innerHTML = D.PACES.map((p, i) => `<button type="button" role="radio" id="pace-${p.id}" aria-checked="${i === pace}" data-i="${i}">${p.name}</button>`).join('');
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { A.unlock(); setPace(+b.dataset.i, true); } });
  read.innerHTML = [['Heart rate', 'bpm'], ['Breathing', '/min'], ['Blood flow', 'L/min'], ['Sweat', 'L/h']]
    .map(([t, u]) => `<div><dt>${t}</dt><dd><span>0</span><small>${u}</small></dd></div>`).join('');
  const readNums = [...read.querySelectorAll('dd span')];
  let shown = [0, 0, 0, 0];
  function setPace(i, loud) {
    pace = i;
    const p = D.PACES[i];
    root.style.setProperty('--hr', (60 / p.hr).toFixed(3) + 's');
    root.style.setProperty('--br', (60 / p.br).toFixed(2) + 's');
    root.style.setProperty('--heat', p.heat);
    [...seg.children].forEach((b, k) => b.setAttribute('aria-checked', k === i));
    const to = [p.hr, p.br, p.co, +p.sweat], from = shown.slice(), t0 = performance.now();
    const run = t => {
      const k = calm.matches ? 1 : Math.min(1, (t - t0) / 420), e = 1 - (1 - k) ** 3;
      shown = to.map((v, j) => from[j] + (v - from[j]) * e);
      readNums.forEach((n, j) => { n.textContent = j === 3 ? shown[j].toFixed(1) : Math.round(shown[j]); });
      if (k < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
    if (loud) { A.play('pace', i); vib(8); }
  }

  // ---------- camera ----------
  const FIG = G.FIG;
  let cam = { ...FIG }, tgt = { ...FIG }, raf = 0, last = 0;
  const box = (b, pad, frac = 1) => {
    const W = Math.max(1, svg.clientWidth), H = Math.max(1, svg.clientHeight) * frac, r = W / H;
    let w = b.w * pad, h = b.h * pad;
    if (w / h < r) w = h * r; else h = w / r;
    return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h: h / frac };
  };
  const homeBox = () => box(FIG, 1.04);
  const zoomed = () => tgt.w < homeBox().w * .9;
  const setVB = () => {
    svg.setAttribute('viewBox', `${cam.x.toFixed(2)} ${cam.y.toFixed(2)} ${cam.w.toFixed(2)} ${cam.h.toFixed(2)}`);
    stage.classList.toggle('zoomed', zoomed());
  };
  const frame = t => {
    const dt = Math.min(64, t - (last || t)); last = t;
    const k = calm.matches ? 1 : 1 - Math.exp(-dt / 105);
    let done = true;
    for (const key of ['x', 'y', 'w', 'h']) {
      const d = tgt[key] - cam[key];
      cam[key] += d * k;
      if (Math.abs(d) > .04) done = false;
    }
    setVB();
    if (done) { cam = { ...tgt }; setVB(); raf = 0; last = 0; } else raf = requestAnimationFrame(frame);
  };
  const go = (now) => { if (now) { cam = { ...tgt }; setVB(); return; } if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  const clampW = w => Math.max(45, Math.min(homeBox().w * 1.25, w));
  const clampT = () => {
    tgt.x = Math.max(FIG.x - tgt.w * .5, Math.min(FIG.x + FIG.w - tgt.w * .5, tgt.x));
    tgt.y = Math.max(FIG.y - tgt.h * .5, Math.min(FIG.y + FIG.h - tgt.h * .5, tgt.y));
  };
  const home = now => { tgt = homeBox(); go(now); };
  function zoomAt(cx, cy, f) {
    const r = stage.getBoundingClientRect(), w = clampW(tgt.w * f), h = w * tgt.h / tgt.w;
    const fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
    tgt = { x: tgt.x + fx * tgt.w - fx * w, y: tgt.y + fy * tgt.h - fy * h, w, h };
    clampT(); go();
  }
  const sheetFrac = () => {
    if (!narrow()) return 1;
    const top = innerHeight - Math.round(innerHeight * .46);
    return Math.max(.3, Math.min(1, top / stage.clientHeight));
  };
  function focusOn(g, now) {
    const r = g.getBBox(), b = { x: r.x, y: r.y, w: r.width, h: r.height }, mw = 110, mh = 140;
    if (b.w < mw) { b.x -= (mw - b.w) / 2; b.w = mw; }
    if (b.h < mh) { b.y -= (mh - b.h) / 2; b.h = mh; }
    tgt = box(b, 1.35, sheetFrac());
    go(now);
  }

  // ---------- layers & views ----------
  const slabel = $('#slabel'), flipBtn = $('#flip');
  function syncTabIndex() {
    svg.querySelectorAll('.p').forEach(g => {
      const L = g.closest('.layer'), V = g.closest('.view');
      const live = L === layerEls[li] && (!V || V.dataset.v === view);
      g.setAttribute('tabindex', live ? '0' : '-1');
    });
  }
  function labels() {
    slabel.textContent = D.LAYERS[li].name + (LIDS[li] === 'muscle' ? (view === 'b' ? ', back' : ', front') : '');
    flipBtn.hidden = LIDS[li] !== 'muscle';
    flipBtn.querySelector('span').textContent = view === 'b' ? 'Show front' : 'Show back';
  }
  function bump(dir) {
    if (calm.matches) return;
    fig.animate([{ transform: 'none' }, { transform: `translateX(${dir * 18}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    vib(4);
  }
  function setLayer(i, o = {}) {
    if (i < 0 || i >= LIDS.length) return bump(i < 0 ? 1 : -1);
    if (i === li && !o.force) return;
    clearSel();
    li = i;
    layerEls.forEach((el, k) => { el.dataset.s = k < i ? 'out' : k > i ? 'in' : 'on'; });
    ghost.style.opacity = i === 0 ? 0 : 1;
    [...tabs.children].forEach((b, k) => b.setAttribute('aria-selected', k === i));
    labels(); syncTabIndex();
    if (!o.quiet) { A.play('layer', i); vib(10); }
    if (!o.keep) { renderLayer(true); home(); setSheet('peek'); }
  }
  function setView(v, quiet) {
    if (v === view) return;
    const swap = () => {
      view = v;
      svg.querySelectorAll('.layer[data-l="muscle"] .view').forEach(el => el.classList.toggle('off', el.dataset.v !== v));
      labels(); syncTabIndex();
    };
    if (sel && !(D.PARTS[sel].v || 'f').includes(v)) { clearSel(); renderLayer(true); home(); }
    if (quiet || calm.matches) return swap();
    A.play('flip'); vib(12);
    fig.animate([{ transform: 'perspective(1400px) rotateY(0)' }, { transform: 'perspective(1400px) rotateY(90deg)' }], { duration: 170, easing: 'ease-in' })
      .onfinish = () => {
        swap();
        fig.animate([{ transform: 'perspective(1400px) rotateY(-90deg)' }, { transform: 'perspective(1400px) rotateY(0)' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
      };
  }
  flipBtn.addEventListener('click', () => { A.unlock(); setView(view === 'f' ? 'b' : 'f'); });

  // ---------- selection ----------
  const activeGroup = id => [...layerEls[li].querySelectorAll(`.p[data-part="${id}"]`)]
    .find(g => { const V = g.closest('.view'); return !V || V.dataset.v === view; });
  const squish = g => {
    if (calm.matches) return;
    g.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9,1.08)', offset: .22 }, { transform: 'scale(1.07,.94)', offset: .5 }, { transform: 'scale(.98,1.02)', offset: .78 }, { transform: 'scale(1)' }],
      { duration: 540, easing: 'ease-out' });
  };
  const voice = P => {
    if (P.snd === 'organ') A.play('squelch', 1);
    else if (P.snd === 'lungs') { A.play('squelch', 1); A.play('breath'); }
    else if (P.snd === 'heart') { A.play('squelch', .6); A.play('heart', .8); }
    else A.play(P.snd);
    vib(P.snd === 'bone' ? [6, 40, 6] : P.snd === 'skin' ? 8 : 16);
  };
  function clearSel() {
    if (!sel) return;
    svg.querySelectorAll('.p.sel').forEach(g => {
      g.classList.remove('sel');
      if (g._home !== undefined && g.parentNode) g.parentNode.insertBefore(g, g._home);
    });
    layerEls.forEach(el => el.classList.remove('has-sel'));
    sel = null; heart(false);
  }
  function select(id, o = {}) {
    const P = D.PARTS[id];
    if (!P) return;
    if (id === sel && !o.zoom) { const g = activeGroup(id); if (g) { squish(g); voice(P); } return; }
    const i = LIDS.indexOf(P.L);
    if (i !== li) setLayer(i, { quiet: true, keep: true });
    if (P.L === 'muscle' && !(P.v || 'f').includes(view)) setView((P.v || 'f')[0], true);
    clearSel();
    const g = activeGroup(id);
    if (!g) return;
    sel = id;
    g._home = g.nextSibling;
    g.parentNode.appendChild(g);
    g.classList.add('sel');
    layerEls[li].classList.add('has-sel');
    squish(g);
    if (!o.silent) voice(P);
    renderPart(id);
    if (narrow()) {
      setSheet('half');
      const top = stage.getBoundingClientRect().top;
      if (Math.abs(top) > 24) scrollBy({ top, behavior: calm.matches ? 'auto' : 'smooth' });
    }
    focusOn(g, o.now);
    heart(id === 'heart');
    if (o.focus) g.focus({ preventScroll: true });
    try { history.replaceState(null, '', '#' + id); } catch (e) { }
    $('#hint').classList.add('gone');
  }
  function deselect() {
    const had = sel;
    clearSel();
    if (had) { renderLayer(true); A.play('pop'); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
    home(); setSheet('peek');
  }
  function step(d) {
    if (!sel) return;
    const ids = partsIn(D.PARTS[sel].L), k = ids.indexOf(sel);
    select(ids[(k + d + ids.length) % ids.length], { zoom: true, focus: true });
  }
  function heart(on) {
    clearTimeout(hb); hb = 0;
    if (!on || document.hidden) return;
    const beat = () => { A.play('heart', .4); hb = setTimeout(beat, 60000 / D.PACES[pace].hr); };
    hb = setTimeout(beat, 650);
  }
  document.addEventListener('visibilitychange', () => heart(sel === 'heart'));

  // ---------- panel ----------
  const swap = (html, anim) => {
    pbody.innerHTML = html;
    pscroll.scrollTop = 0;
    if (anim && !calm.matches) pbody.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const item = id => `<li><button type="button" data-go="${id}"><b>${names[id]}${D.PARTS[id].v === 'b' ? '<em>Back</em>' : ''}</b><span>${D.PARTS[id].lead}</span></button></li>`;
  function renderLayer(anim) {
    const L = D.LAYERS[li], ids = partsIn(L.id);
    let list;
    if (L.id === 'muscle') {
      const f = ids.filter(k => (D.PARTS[k].v || 'f').includes('f')), b = ids.filter(k => D.PARTS[k].v === 'b');
      list = `<h3>Front of the body</h3><ul class="plist">${f.map(item).join('')}</ul><h3>Back of the body</h3><ul class="plist">${b.map(item).join('')}</ul>`;
    } else list = `<ul class="plist">${ids.map(item).join('')}</ul>`;
    swap(`<p class="kick"><i style="background:${LCOL[L.id]}"></i>${L.name} layer</p><h2>${L.name}</h2><p class="lead">${L.desc}</p>${list}`, anim);
  }
  function renderPart(id) {
    const P = D.PARTS[id], L = D.LAYERS[LIDS.indexOf(P.L)], ids = partsIn(P.L), k = ids.indexOf(id);
    const prev = ids[(k - 1 + ids.length) % ids.length], next = ids[(k + 1) % ids.length];
    swap(`<button type="button" class="back" data-act="up"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>All ${L.name.toLowerCase()}</button>
      <p class="kick"><i style="background:${LCOL[P.L]}"></i>${L.name} layer${P.v === 'b' ? ', back of the body' : ''}</p>
      <h2>${P.name}</h2><p class="latin">${P.latin}</p><p class="lead">${P.lead}</p>
      <div class="stats">${P.stats.map(([b, s]) => `<div class="stat"><b>${b.length < 12 ? b.replace(/ /g, ' ') : b}</b><span>${s}</span></div>`).join('')}</div>
      <div class="sec"><h3>On the run</h3><p>${P.run}</p></div>
      <div class="sec warn"><h3>When it goes wrong</h3><p>${P.wrong}</p></div>
      <div class="sec"><h3>How to train it</h3><p>${P.train}</p></div>
      <div class="pnav"><button type="button" data-go="${prev}" data-step="1"><small>Previous</small><b>${names[prev]}</b></button><button type="button" data-go="${next}" data-step="1"><small>Next</small><b>${names[next]}</b></button></div>`, true);
  }
  pbody.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    A.unlock();
    if (b.dataset.act === 'up') return deselect();
    if (b.dataset.go) select(b.dataset.go, { zoom: true });
  });

  // ---------- bottom sheet (narrow screens) ----------
  const PEEK = 104;
  const sheetY = s => {
    const H = panel.offsetHeight;
    return s === 'full' ? 0 : s === 'half' ? H - Math.round(innerHeight * .46) : H - PEEK;
  };
  function setSheet(s) {
    sheet = s;
    panel.classList.toggle('full', s === 'full');
    if (!narrow()) { panel.style.removeProperty('--sheet'); return; }
    panel.style.setProperty('--sheet', sheetY(s) + 'px');
  }
  root.style.setProperty('--peek', PEEK + 'px');
  let sd = null;
  panel.addEventListener('pointerdown', e => {
    if (!narrow()) return;
    sd = { y: e.clientY, x: e.clientX, t: performance.now(), base: sheetY(sheet), on: false, grab: !!e.target.closest('.grab'), id: e.pointerId };
  });
  panel.addEventListener('pointermove', e => {
    if (!sd || e.pointerId !== sd.id) return;
    const dy = e.clientY - sd.y;
    if (!sd.on) {
      if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(e.clientX - sd.x)) return;
      if (!(sd.grab || sheet !== 'full' || (pscroll.scrollTop <= 0 && dy > 0))) { sd = null; return; }
      sd.on = true; panel.classList.add('drag');
      try { panel.setPointerCapture(e.pointerId); } catch (_) { }
    }
    const y = Math.max(0, sd.base + dy);
    panel.style.setProperty('--sheet', y + 'px');
    sd.last = { y, t: performance.now(), dy };
  });
  const sheetEnd = e => {
    if (!sd) return;
    const d = sd; sd = null;
    if (!d.on) { if (d.grab && e.type === 'pointerup') setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'half'); return; }
    panel.classList.remove('drag');
    const y = d.last ? d.last.y : d.base, v = d.last ? d.last.dy / Math.max(1, d.last.t - d.t) : 0;
    const proj = y + v * 160;
    const opts = ['full', 'half', 'peek'].map(s => [s, Math.abs(sheetY(s) - proj)]).sort((a, b) => a[1] - b[1]);
    setSheet(opts[0][0]);
    vib(6);
  };
  panel.addEventListener('pointerup', sheetEnd);
  panel.addEventListener('pointercancel', sheetEnd);
  new IntersectionObserver(es => es.forEach(en => panel.classList.toggle('away', !en.isIntersecting)), { threshold: .12 }).observe(stage);

  // ---------- stage gestures ----------
  const pts = new Map();
  let g0 = null, pinch = null, hovG = null;
  const plx = (el, x, y) => el.querySelector('.plx').setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
  function hover(e) {
    const g = e.target.closest ? e.target.closest('.p') : null;
    if (g !== hovG) {
      if (hovG) hovG.classList.remove('hov');
      hovG = g;
      if (g) { g.classList.add('hov'); A.play('tick'); }
    }
    const r = stage.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
    if (g) {
      tip.textContent = names[g.dataset.part];
      tip.style.setProperty('--tx', Math.min(r.width - tip.offsetWidth - 8, e.clientX - r.left + 16) + 'px');
      tip.style.setProperty('--ty', (e.clientY - r.top + 14) + 'px');
      tip.classList.add('on');
    } else tip.classList.remove('on');
    if (!calm.matches) {
      svg.style.setProperty('--ry', (nx * 7).toFixed(2) + 'deg');
      svg.style.setProperty('--rx', (-ny * 4).toFixed(2) + 'deg');
      plx(ghost, -nx * 10, -ny * 6);
      plx(layerEls[li], nx * 3, ny * 2);
    }
  }
  const unhover = () => {
    if (hovG) hovG.classList.remove('hov');
    hovG = null; tip.classList.remove('on');
    svg.style.setProperty('--ry', '0deg'); svg.style.setProperty('--rx', '0deg');
    plx(ghost, 0, 0); layerEls.forEach(el => plx(el, 0, 0));
  };
  const pinchStart = () => {
    const [a, b] = [...pts.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cam: { ...tgt }, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };
  const pinchMove = () => {
    const [a, b] = [...pts.values()], r = stage.getBoundingClientRect();
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, c = pinch.cam;
    const w = clampW(c.w * pinch.d / d), h = w * c.h / c.w;
    const ax = c.x + (pinch.mx - r.left) / r.width * c.w, ay = c.y + (pinch.my - r.top) / r.height * c.h;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    tgt = { x: ax - (mx - r.left) / r.width * w, y: ay - (my - r.top) / r.height * h, w, h };
    clampT(); go(true);
  };
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.tools')) return;
    A.unlock();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { stage.setPointerCapture(e.pointerId); } catch (_) { }
    if (pts.size === 1) {
      const g = e.target.closest ? e.target.closest('.p') : null;
      g0 = { x: e.clientX, y: e.clientY, moved: false, cam: { ...tgt }, g, mode: '' };
      if (g) g.classList.add('press');
    } else if (pts.size === 2) {
      if (g0) { g0.moved = true; g0.mode = 'pinch'; if (g0.g) g0.g.classList.remove('press'); }
      fig.classList.remove('drag'); fig.style.transform = '';
      pinchStart();
    }
  });
  stage.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) return pinchMove();
    if (g0 && pts.has(e.pointerId)) {
      const dx = e.clientX - g0.x, dy = e.clientY - g0.y;
      if (!g0.moved && Math.hypot(dx, dy) > 8) {
        g0.moved = true;
        if (g0.g) g0.g.classList.remove('press');
        g0.mode = zoomed() ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'none';
        if (g0.mode === 'swipe') { fig.classList.add('drag'); tip.classList.remove('on'); }
      }
      if (g0.mode === 'pan') {
        const s = tgt.w / stage.clientWidth;
        tgt.x = g0.cam.x - dx * s; tgt.y = g0.cam.y - dy * s;
        clampT(); go(true);
      } else if (g0.mode === 'swipe') {
        const edge = (dx > 0 && li === 0) || (dx < 0 && li === LIDS.length - 1) ? .12 : .35;
        fig.style.transform = `translateX(${(dx * edge).toFixed(1)}px) rotate(${(dx * .012).toFixed(2)}deg)`;
      }
      return;
    }
    if (e.pointerType === 'mouse') hover(e);
  });
  const stageEnd = e => {
    pts.delete(e.pointerId);
    if (pinch) { if (pts.size < 2) pinch = null; if (!pts.size) g0 = null; return; }
    if (!g0) return;
    const g = g0; g0 = null;
    if (g.g) g.g.classList.remove('press');
    fig.classList.remove('drag'); fig.style.transform = '';
    if (e.type === 'pointercancel') return;
    if (!g.moved) {
      if (g.g) select(g.g.dataset.part); else if (sel || zoomed()) deselect();
      return;
    }
    if (g.mode === 'swipe') {
      const dx = e.clientX - g.x;
      if (Math.abs(dx) > 60) setLayer(li + (dx < 0 ? 1 : -1));
    }
  };
  stage.addEventListener('pointerup', stageEnd);
  stage.addEventListener('pointercancel', stageEnd);
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pts.size) unhover(); });
  stage.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * .01));
  }, { passive: false });
  const center = f => { const r = stage.getBoundingClientRect(); A.unlock(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, f); vib(5); };
  $('#zin').addEventListener('click', () => center(.7));
  $('#zout').addEventListener('click', () => center(1.45));
  $('#zhome').addEventListener('click', () => { A.unlock(); if (sel) deselect(); else home(); vib(5); });

  // ---------- keyboard ----------
  svg.addEventListener('keydown', e => {
    const g = e.target.closest ? e.target.closest('.p') : null;
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); A.unlock(); select(g.dataset.part, { zoom: true, focus: true }); }
  });
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea,select')) return;
    if (/^[1-4]$/.test(e.key)) { A.unlock(); setLayer(+e.key - 1); }
    else if (e.key === 'Escape') deselect();
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && sel) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });

  // ---------- sound toggle ----------
  const snd = $('#snd');
  const sndUI = () => { const on = A.isOn(); snd.setAttribute('aria-pressed', on); snd.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); };
  snd.addEventListener('click', () => { A.set(!A.isOn()); sndUI(); if (A.isOn()) A.play('pop'); heart(sel === 'heart'); });
  sndUI();

  // ---------- minute by minute ----------
  $('#steps').innerHTML = D.STEPS.map(s => `<li><span class="t">${s.t}</span><h3>${s.h}</h3><p>${s.p}</p><div class="chips">${s.go.map(id => `<button type="button" data-go="${id}">${names[id]}</button>`).join('')}</div></li>`).join('');
  $('#steps').addEventListener('click', e => {
    const b = e.target.closest('button[data-go]');
    if (!b) return;
    A.unlock();
    if (!narrow()) $('#explore').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
    setTimeout(() => select(b.dataset.go, { zoom: true }), narrow() ? 0 : 380);
  });

  // ---------- boot ----------
  const fromHash = () => { const h = location.hash.slice(1); if (D.PARTS[h]) select(h, { silent: true, zoom: true }); };
  addEventListener('hashchange', fromHash);
  const ro = new ResizeObserver(() => {
    setSheet(sheet);
    const g = sel && activeGroup(sel);
    if (g) focusOn(g, true); else home(true);
  });
  ro.observe(stage);
  narrowQ.addEventListener('change', () => setSheet(sheet));

  setPace(pace, false);
  layerEls.forEach((el, k) => { el.dataset.s = k === 0 ? 'on' : 'in'; });
  svg.querySelectorAll('.layer[data-l="muscle"] .view[data-v="b"]').forEach(el => el.classList.add('off'));
  ghost.style.opacity = 0;
  panel.classList.add('drag');
  labels(); syncTabIndex(); renderLayer(false); setSheet('peek');
  requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.remove('drag')));

  if (location.hash && D.PARTS[location.hash.slice(1)]) requestAnimationFrame(fromHash);
  else if (!calm.matches) {
    // one entrance: the runner assembles from the bone out
    layerEls.forEach((el, k) => { el.dataset.s = k === 3 ? 'on' : 'in'; });
    ghost.style.opacity = 1;
    [2, 1, 0].forEach((k, n) => setTimeout(() => {
      layerEls.forEach((el, j) => { el.dataset.s = j < k ? 'in' : j === k ? 'on' : 'out'; });
      if (k === 0) { layerEls.forEach((el, j) => { el.dataset.s = j === 0 ? 'on' : 'in'; }); ghost.style.opacity = 0; }
    }, 260 + n * 260));
  }
}
