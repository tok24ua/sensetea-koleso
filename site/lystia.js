/* SenseTea — декоративне чайне листя на сторінці «Колесо смаків» (Юрій 19.12.2026, варіант «Колесо й гілки з боків»).
   Листя визирає з-за колеса в чотирьох кутах, і чотири гілки заходять з боків екрана. Листя гойдається від руху мишки
   чи пальця, як від вітерця; листок біля колеса — перемикач швидкості обертання. Листя під вид чаю й наявність.
   Швидкодія: кожен листок малюється один раз у маленьку картинку, а далі лише повертається (transform) — браузер нічого
   не перемальовує. Скрипт працює лише, поки листя рухається; у спокої — жодної роботи. Зменшений рух — листя нерухоме.
   Правила — у CLAUDE.md («Чайне листя»). */
(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(3, window.devicePixelRatio || 1);
  // Кольори: лише шавлія та її відтінки до молока (t > 0) чи до пуеру (t < 0)
  const SH = [135, 145, 107], MO = [243, 235, 221], PU = [43, 29, 22];
  const tone = t => SH.map((v, i) => Math.round(t >= 0 ? v + (MO[i] - v) * t : v + (PU[i] - v) * -t));
  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const $ = s => document.querySelector(s);
  // side — у який бік листок хилиться, коли рух іде вздовж нього (поперечного поштовху немає)
  const spring = (f, z) => { const k = (2 * Math.PI * f) ** 2; return { k, c: 2 * z * Math.sqrt(k), a: 0, w: 0, tg: 0, side: Math.random() < 0.5 ? -1 : 1 }; };
  // Сила відгуку. До 19.12 (13:43) листок від мишки хилився на 1°, від дотику на 2° — на око «не рухається».
  // Тепер: дотик ≈ 11°, рух мишкою чи пальцем через листок — 5–16°, швидкий змах — до ≈ 25°.
  // PUSH — палець чи мишка біля листка відхиляє його (до ≈ 14°), поки не відійдуть; так помітний і повільний рух
  const BRUSH = 2, POKE = 3, PUSH = 0.28;

  /* ---------- Чайне листя (Юрій 19.12, 15:30): малюється один раз у маленьке полотно ----------
     Щоб листок читався саме як чайний: виразні зубці по краю, що дивляться до кінчика (біля черешка край гладкий),
     бічні жилки дугою з'єднуються, не доходячи до краю, кінчик витягнутий, лист трохи горбкуватий і з глянцем.
     Гілочка «брунька + два листки» (一芽两叶 — саме так збирають чай) і біла квітка чаю з жовтими тичинками.
     Кольори — лише палітра й відтінки її кольорів до молока чи пуеру. */
  const TL = (() => {
    const C = { sh: [135, 145, 107], mo: [243, 235, 221], pu: [43, 29, 22], na: [214, 174, 114], zo: [192, 143, 55], dh: [140, 59, 36], hl: [255, 250, 236], card: [255, 253, 248], sv: [233, 214, 184] };
    const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    const green = t => (t >= 0 ? mix(C.sh, C.mo, Math.min(1, t)) : mix(C.sh, C.pu, Math.min(1, -t)));
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // ratio — півширина до довжини; pk — де найширше; full — повнота; acum — витягнутий кінчик; teeth — зубців на бік;
    // tooth — висота зубця від півширини; veins — пар бічних жилок
    const SHAPE = {
      big: { ratio: 0.215, pk: 0.8, full: 0.78, acum: 0.46, teeth: 16, tooth: 0.11, veins: 8 },   // великолистий юньнанський
      small: { ratio: 0.17, pk: 0.86, full: 0.88, acum: 0.38, teeth: 13, tooth: 0.11, veins: 7 },  // дрібнолистий
      thick: { ratio: 0.2, pk: 0.84, full: 0.84, acum: 0.4, teeth: 13, tooth: 0.1, veins: 7 },     // улун: середній, щільний
      young: { ratio: 0.165, pk: 0.9, full: 0.92, acum: 0.34, teeth: 10, tooth: 0.09, veins: 5 },  // молодий листок біля бруньки
      bud: { ratio: 0.13, pk: 0.72, full: 0.8, acum: 0.25, teeth: 0, tooth: 0, veins: 0 }
    };
    function geom(L, sp, bend) {
      const pet = L * (sp.teeth ? 0.07 : 0.03), Lb = L - pet, hw = L * sp.ratio;
      const sc = clamp(L / 110, 0.6, 1); // дрібний листок: менше зубців і жилок, щоб не рябіло
      const T = sp.teeth ? Math.max(6, Math.round(sp.teeth * sc)) : 0, TA = sp.tooth * (1 + 0.5 * (1 - sc));
      const W = u => hw * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, u)), sp.pk)), sp.full) * (1 - sp.acum * smooth(0.68, 1, u));
      const mid = u => [bend * Lb * u * u, pet + u * Lb];
      const nrm = u => { const dx = 2 * bend * Lb * u, dy = Lb, l = Math.hypot(dx, dy); return [dy / l, -dx / l]; };
      const at = (u, side, off = 0, k = 1) => { const m = mid(u), n = nrm(u), w = W(u) * k + off; return [m[0] + side * n[0] * w, m[1] + side * n[1] * w]; };
      const edge = side => {
        const pts = [], u0 = side > 0 ? 0.2 : 0.23, u1 = 0.93;
        if (!T) { for (let i = 0; i <= 40; i++) pts.push(at(i / 40, side)); return pts; }
        for (let i = 0; i <= 8; i++) pts.push(at(u0 * i / 8, side));
        const p = (u1 - u0) / T;
        for (let k = 0; k < T; k++) { // зубець дивиться до кінчика: пологий підйом, гострий вершечок, різкий спуск у виїмку
          const uk = u0 + k * p, A = TA * hw * (0.5 + 0.5 * W(uk + 0.9 * p) / hw);
          pts.push(at(uk + 0.5 * p, side, A * 0.38), at(uk + 0.88 * p, side, A), at(uk + p, side, A * 0.06));
        }
        for (let i = 1; i <= 10; i++) pts.push(at(u1 + (1 - u1) * i / 10, side));
        return pts;
      };
      return { L, pet, Lb, hw, W, mid, nrm, at, V: sp.veins ? Math.max(4, Math.round(sp.veins * sc)) : 0, R: edge(1), Lf: edge(-1) };
    }
    const pathOf = g => { const P = new Path2D(), m0 = g.mid(0); P.moveTo(m0[0], m0[1]); for (const p of g.R) P.lineTo(p[0], p[1]); for (let i = g.Lf.length - 1; i >= 0; i--) P.lineTo(g.Lf[i][0], g.Lf[i][1]); P.closePath(); return P; };
    // Листок: черешок у (0, 0), листок дивиться вниз (+y). o: { kind, t (тон), bend, gloss, red, fuzz, lite }
    // lite — листок, над яким може бути текст: без темних місць (найтемніша точка дає з текстом пуеру щонайменше 4,5 : 1)
    function drawLeaf(x, L, o) {
      const sp = SHAPE[o.kind] || SHAPE.small, g = geom(L, sp, o.bend || 0), P = pathOf(g), t = o.t || 0, lite = !!o.lite;
      x.strokeStyle = rgba(green(t - (lite ? 0.06 : 0.32))); x.lineWidth = Math.max(0.8, L * 0.022); x.lineCap = 'round';
      x.beginPath(); x.moveTo(0, 0); x.lineTo(...g.mid(0.02)); x.stroke();
      x.save(); x.shadowColor = `rgba(43,29,22,${lite ? 0.08 : 0.2})`; x.shadowBlur = Math.max(2, L * 0.03); x.shadowOffsetY = Math.max(1, L * 0.012);
      x.fillStyle = rgba(green(t)); x.fill(P); x.restore();
      x.save(); x.clip(P);
      const lg = x.createLinearGradient(0, g.pet, 0, L);
      lg.addColorStop(0, rgba(green(t - (lite ? 0.04 : 0.14)))); lg.addColorStop(0.55, rgba(green(t))); lg.addColorStop(1, rgba(green(t + 0.12)));
      x.fillStyle = lg; x.fillRect(-L, 0, 2 * L, L + 2);
      const H = new Path2D(), m0 = g.mid(0); H.moveTo(m0[0], m0[1]); for (const p of g.R) H.lineTo(p[0], p[1]); // права половина світліша
      for (let i = 40; i >= 0; i--) H.lineTo(...g.mid(i / 40)); H.closePath();
      x.fillStyle = rgba(C.mo, 0.12); x.fill(H);
      if (o.kind === 'big') { // горбики між жилками великого листка
        for (let i = 1; i < g.V; i++) for (const s of [1, -1]) {
          const u = 0.12 + (i + 0.5) * 0.76 / g.V, c = g.at(u, s, 0, 0.5), r = g.W(u) * 0.34;
          const rg = x.createRadialGradient(c[0] - r * 0.2, c[1] - r * 0.3, 0, c[0], c[1], r);
          rg.addColorStop(0, rgba(C.hl, 0.13)); rg.addColorStop(1, rgba(C.hl, 0)); x.fillStyle = rg; x.fillRect(c[0] - r, c[1] - r, 2 * r, 2 * r);
        }
      }
      const gl = o.gloss ?? 1;
      if (gl > 0) { // глянець: м'який відблиск на лівій половині й уздовж жилки
        const u = 0.36, c = g.at(u, -1, 0, 0.42), ang = Math.atan2(g.Lb, 2 * (o.bend || 0) * g.Lb * u) - Math.PI / 2;
        x.save(); x.translate(c[0], c[1]); x.rotate(ang); x.scale(1, 2.6);
        const r = g.W(u) * 0.55, rg = x.createRadialGradient(0, 0, 0, 0, 0, r);
        rg.addColorStop(0, rgba(C.hl, Math.min(0.62, 0.3 * gl))); rg.addColorStop(0.6, rgba(C.hl, Math.min(0.22, 0.1 * gl))); rg.addColorStop(1, rgba(C.hl, 0));
        x.fillStyle = rg; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); x.restore();
      }
      if (g.V) { // бічні жилки: від центральної під гострим кутом, біля краю загинаються дугою й з'єднуються з наступною
        const lw = Math.max(0.45, L * 0.0075), ends = { 1: [], '-1': [] };
        x.lineWidth = lw; x.strokeStyle = rgba(green(t + 0.46), 0.5);
        for (let i = 0; i < g.V; i++) {
          const us = 0.08 + i * 0.8 / g.V, ue = us + 0.15;
          for (const s of [1, -1]) {
            const m = g.mid(us), e = g.at(ue, s, 0, 0.8), c = g.at(us + 0.035, s, 0, 0.5);
            x.beginPath(); x.moveTo(m[0], m[1]); x.quadraticCurveTo(c[0], c[1], e[0], e[1]); x.stroke(); ends[s].push([ue, e]);
          }
        }
        x.strokeStyle = rgba(green(t + 0.46), 0.34); x.lineWidth = lw * 0.85;
        for (const s of [1, -1]) { const E = ends[s];
          for (let i = 0; i + 1 < E.length; i++) { const [ua, a] = E[i], [ub, b] = E[i + 1], c = g.at((ua + ub) / 2, s, 0, 0.93); x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(c[0], c[1], b[0], b[1]); x.stroke(); } }
        for (let k = 0; k < 6; k++) { // центральна жилка: світла, звужується до кінчика
          const a = k / 6, b = (k + 1) / 6 * 0.97;
          x.strokeStyle = rgba(green(t + 0.5), 0.85); x.lineWidth = Math.max(0.45, L * 0.022 * (1 - a * 0.8));
          x.beginPath(); x.moveTo(...g.mid(a * 0.97)); x.quadraticCurveTo(...g.mid((a * 0.97 + b) / 2), ...g.mid(b)); x.stroke();
        }
        if (gl > 0) { x.strokeStyle = rgba(C.hl, Math.min(0.42, 0.22 * gl)); x.lineWidth = Math.max(0.6, L * 0.01); x.beginPath(); const s0 = g.at(0.1, -1, -L * 0.012); x.moveTo(s0[0], s0[1]); for (let u = 0.15; u <= 0.8; u += 0.05) x.lineTo(...g.at(u, -1, -L * 0.012)); x.stroke(); }
      }
      x.restore();
      x.strokeStyle = rgba(green(t - 0.34), lite ? 0.2 : 0.42); x.lineWidth = Math.max(0.5, L * 0.006); x.stroke(P); // тонкий темніший край
      if (o.red) { x.save(); x.clip(P); x.strokeStyle = rgba(lite ? C.na : C.dh, (lite ? 0.75 : 0.6) * Math.min(1, o.red)); x.lineWidth = Math.max(1.2, L * 0.026); x.stroke(P); x.restore(); } // улун: червона облямівка
      if (o.fuzz) { // ворсинки (молодий листок, білий чай)
        x.strokeStyle = rgba(C.card, 0.75 * Math.min(1, o.fuzz)); x.lineWidth = 0.55;
        for (const E of [g.R, g.Lf]) for (let i = 4; i < E.length - 2; i += 2) { const p = E[i], q = E[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, s = E === g.R ? 1 : -1; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + (dx / l) * 1.2 + s * (dy / l) * 1.4, p[1] + (dy / l) * 1.2 - s * (dx / l) * 1.4); x.stroke(); }
      }
    }
    // Брунька: веретено під густим пушком — срібляста (білий чай, шен пуер), золотиста (дяньхун) чи зелена
    function drawBud(x, L, o) {
      const g = geom(L, SHAPE.bud, o.bend || 0), P = pathOf(g), st = o.style || 'silver', lite = !!o.lite;
      const base = st === 'gold' ? C.zo : st === 'silver' ? green(0.4) : green(0.12);
      x.save(); x.shadowColor = `rgba(43,29,22,${lite ? 0.08 : 0.2})`; x.shadowBlur = Math.max(1.5, L * 0.04); x.shadowOffsetY = Math.max(0.8, L * 0.015); x.fillStyle = rgba(base); x.fill(P); x.restore();
      x.save(); x.clip(P);
      const lg = x.createLinearGradient(-g.hw, 0, g.hw, 0);
      if (st === 'gold') { lg.addColorStop(0, rgba(mix(C.zo, C.pu, lite ? 0.04 : 0.15))); lg.addColorStop(0.45, rgba(C.na)); lg.addColorStop(1, rgba(C.zo)); }
      else if (st === 'silver') { lg.addColorStop(0, rgba(green(0.25))); lg.addColorStop(0.45, rgba(C.card, 0.95)); lg.addColorStop(1, rgba(green(0.5))); }
      else { lg.addColorStop(0, rgba(green(lite ? 0.06 : -0.05))); lg.addColorStop(0.5, rgba(green(0.3))); lg.addColorStop(1, rgba(green(0.08))); }
      x.fillStyle = lg; x.fillRect(-L, 0, 2 * L, L + 2); x.restore();
      x.strokeStyle = st === 'gold' ? rgba(C.sv, 0.95) : st === 'silver' ? rgba(C.card, 0.95) : rgba(C.card, 0.55); x.lineWidth = 0.55; // пушок
      const step = st === 'plain' ? 3 : 1;
      for (const E of [g.R, g.Lf]) for (let i = 3; i < E.length - 1; i += step) { const p = E[i], q = E[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, s = E === g.R ? 1 : -1, h = 1 + (i % 3) * 0.5;
        x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + (dx / l) * h * 0.9 + s * (dy / l) * h, p[1] + (dy / l) * h * 0.9 - s * (dx / l) * h); x.stroke(); }
      if (st !== 'plain') { x.strokeStyle = st === 'gold' ? rgba(C.hl, 0.5) : rgba(C.card, 0.6); for (let u = 0.15; u < 0.9; u += 0.07) { const a = g.at(u, 1, 0, 0.3), b = g.at(u + 0.05, -1, 0, 0.25); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } }
    }
    // Гілочка «брунька і два листки»: стебло вниз від місця кріплення, старший листок, молодий, брунька на кінці
    function drawSprig(x, L, o) {
      const Ls = L * 0.64, k = o.mirror ? -1 : 1, bend = 0.08 * k, t = o.t || 0;
      const S = u => [bend * Ls * u * u * 2, u * Ls];
      x.strokeStyle = rgba(green(t - 0.1)); x.lineWidth = Math.max(0.9, L * 0.022); x.lineCap = 'round';
      x.beginPath(); x.moveTo(0, 0); for (let u = 0.1; u <= 1.0001; u += 0.1) x.lineTo(...S(u)); x.stroke();
      const leafAt = (u, ang, size, opt) => { const [px, py] = S(u); x.save(); x.translate(px, py); x.rotate(ang); drawLeaf(x, size, opt); x.restore(); };
      leafAt(0.3, k * 0.72, L * 0.64, { kind: o.kind, t, bend: -0.05 * k, gloss: o.gloss, red: o.red, fuzz: o.fuzz ? o.fuzz * 0.5 : 0 });
      leafAt(0.66, -k * 0.58, L * 0.46, { kind: 'young', t: t + 0.24, bend: 0.06 * k, gloss: (o.gloss ?? 1) * 0.7, fuzz: o.budStyle === 'silver' ? 0.7 : 0.35 });
      const [bx, by] = S(1); x.save(); x.translate(bx, by - L * 0.02); x.rotate(-k * 0.08); drawBud(x, L * 0.36 * (o.budK || 1), { style: o.budStyle || 'plain', bend: 0.03 * k }); x.restore();
    }
    // Квітка чаю: 6 білих пелюсток (папір і молочний), у центрі — пучок тичинок золота й Настіного
    function drawFlower(x, D, o = {}) {
      const R = D / 2, n = 6, rot = o.rot || 0;
      x.save(); x.shadowColor = 'rgba(43,29,22,0.22)'; x.shadowBlur = Math.max(2, D * 0.05); x.shadowOffsetY = Math.max(1, D * 0.025);
      for (const [ring, off, col] of [[0, Math.PI / n, C.mo], [1, 0, C.card]]) {
        for (let i = 0; i < n; i++) {
          const a = rot + off + i * 2 * Math.PI / n;
          x.save(); x.translate(Math.cos(a) * R * 0.48, Math.sin(a) * R * 0.48); x.rotate(a);
          const pg = x.createRadialGradient(-R * 0.3, 0, 0, -R * 0.1, 0, R * 0.62);
          pg.addColorStop(0, rgba(C.sv, ring ? 0.9 : 1)); pg.addColorStop(0.45, rgba(col)); pg.addColorStop(1, rgba(ring ? C.card : C.mo));
          x.fillStyle = pg; x.beginPath(); x.ellipse(0, 0, R * 0.52, R * (ring ? 0.4 : 0.36), 0, 0, Math.PI * 2); x.fill();
          x.shadowColor = 'transparent'; x.strokeStyle = rgba(C.sv, 0.9); x.lineWidth = 0.6; x.stroke();
          x.restore();
        }
        x.shadowColor = 'transparent';
      }
      x.restore();
      const N = Math.max(18, Math.round(D * 0.7)); // тичинки
      for (let i = 0; i < N; i++) {
        const a = i * 2.399, r0 = R * 0.06, r1 = R * (0.22 + (i % 5) * 0.035);
        x.strokeStyle = rgba(C.zo, 0.8); x.lineWidth = Math.max(0.45, D * 0.008);
        x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); x.stroke();
        x.fillStyle = rgba(i % 3 ? C.na : C.zo); x.beginPath(); x.arc(Math.cos(a) * r1, Math.sin(a) * r1, Math.max(0.7, D * 0.018), 0, Math.PI * 2); x.fill();
      }
      x.fillStyle = rgba(green(0.25)); x.beginPath(); x.arc(0, 0, R * 0.07, 0, Math.PI * 2); x.fill();
    }
    return { SHAPE, green, drawLeaf, drawBud, drawSprig, drawFlower };
  })();

  // Спрайт: полотно з точкою кріплення (ax, ay), малюнок дивиться вниз (+y). Однакові листки беремо з кешу (розміри й тони
  // округлені). Малюємо не все одразу, а порціями до 7 мс на кадр, щільність пікселів — не більше 2 (листя — тло,
  // різкіше не треба), а картинку браузер кодує у фоні (toBlob → FileReader). Так вибір виду чаю не підвисає й на слабкому телефоні:
  // листки проступають один за одним за частку секунди.
  const SPR = new Map(), SPRQ = [], SDPR = Math.min(2, DPR), qz = (v, s) => Math.round(v / s) * s;
  let sprT = 0;
  function sprite(key, w, h, ax, ay, draw) {
    let s = SPR.get(key); if (s) return s;
    s = { cw: Math.ceil(w), ch: Math.ceil(h), ax, ay, url: '', wait: [] };
    SPR.set(key, s); SPRQ.push([s, draw]);
    if (!sprT) sprT = requestAnimationFrame(sprWork);
    return s;
  }
  function sprWork() {
    sprT = 0; const t0 = performance.now();
    while (SPRQ.length && performance.now() - t0 < 7) { const [s, draw] = SPRQ.shift(); sprDraw(s, draw); }
    if (SPRQ.length) sprT = requestAnimationFrame(sprWork);
  }
  function sprDraw(s, draw) {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(s.cw * SDPR); cv.height = Math.ceil(s.ch * SDPR);
    const x = cv.getContext('2d'); x.scale(SDPR, SDPR); x.translate(s.ax, s.ay); draw(x);
    const done = url => { s.url = url; for (const im of s.wait) { im.addEventListener('load', () => im.classList.add('is-on'), { once: true }); im.src = url; } s.wait = []; };
    // data:-адреса, а не blob: — так картинку пропускають і суворі правила безпеки (переглядач артефактів)
    const viaReader = b => { const fr = new FileReader(); fr.onload = () => done(fr.result); fr.onerror = () => done(cv.toDataURL('image/png')); fr.readAsDataURL(b); };
    if (cv.toBlob) cv.toBlob(b => (b ? viaReader(b) : done(cv.toDataURL('image/png'))), 'image/png'); else done(cv.toDataURL('image/png'));
  }
  const KS = { big: 1, thick: 0.9, small: 0.8, young: 0.62 }; // довжина листка від виду: юньнанський — найбільший
  function teaLeaf(L, o) {
    L = Math.max(10, qz(L, 4)); const t = qz(o.t || 0, 0.04), bend = qz(o.bend || 0, 0.04), gl = qz(o.gloss ?? 1, 0.25), red = qz(o.red || 0, 0.25), fz = qz(o.fuzz || 0, 0.25), kind = o.kind || 'small';
    const sp = TL.SHAPE[kind] || TL.SHAPE.small, hw = L * sp.ratio * 1.25 + Math.abs(bend) * L, pad = L * 0.06 + 4;
    return sprite(`l|${kind}|${L}|${t}|${bend}|${gl}|${red}|${fz}|${o.lite ? 1 : 0}`, 2 * (hw + pad), L + 2 * pad, hw + pad, pad,
      x => TL.drawLeaf(x, L, { kind, t, bend, gloss: gl, red, fuzz: fz, lite: o.lite }));
  }
  function teaBud(L, style, lite) {
    L = Math.max(8, qz(L, 3)); const hw = L * 0.13 + 3, pad = L * 0.08 + 4;
    return sprite(`b|${style}|${L}|${lite ? 1 : 0}`, 2 * (hw + pad), L + 2 * pad, hw + pad, pad, x => TL.drawBud(x, L, { style, lite }));
  }
  function teaSprig(L, rc, mirror, gloss, t) {
    L = Math.max(16, qz(L, 5)); t = qz(t, 0.04); gloss = qz(gloss, 0.25);
    const red = rc.red ? 0.75 : 0, w = 0.62 * L + 4, pad = L * 0.06 + 4;
    return sprite(`s|${rc.kind}|${rc.bud}|${L}|${t}|${gloss}|${red}|${rc.fuzz || 0}|${rc.budK || 1}|${mirror ? 1 : 0}`, 2 * w, 1.1 * L + 2 * pad, w, pad,
      x => TL.drawSprig(x, L, { kind: rc.kind, t, gloss, red, fuzz: rc.fuzz || 0, budStyle: rc.bud, budK: rc.budK, mirror }));
  }
  function teaFlower(D, rot) { D = Math.max(12, qz(D, 4)); const r = qz(rot, 0.35), h = D * 0.62 + 4; return sprite(`f|${D}|${r}`, 2 * h, 2 * h, h, h, x => TL.drawFlower(x, D, { rot: r })); }

  // Листя під вид чаю. Тон t: 0 — шавлія, мінус — темніше (до пуеру), плюс — світліше (до молока).
  const RC = {
    shu: { kind: 'big', t: [-0.36, -0.16], gloss: 0.55, bud: 'plain' },              // шу пуер: великий юньнанський лист, темний
    shen: { kind: 'big', t: [-0.1, 0.08], gloss: 1, bud: 'silver' },                 // шен пуер: великий свіжий лист, срібляста брунька
    red: { kind: 'big', t: [-0.18, 0], gloss: 0.9, bud: 'gold' },                   // червоний (дяньхун): золотиста брунька
    ulun: { kind: 'thick', t: [-0.24, -0.06], gloss: 1.35, red: 0.75, bud: 'plain' }, // улун: щільний глянцевий лист із червоною облямівкою
    white: { kind: 'small', t: [0.08, 0.28], gloss: 0.6, fuzz: 0.6, bud: 'silver', budK: 1.3 }, // білий: дрібний світлий лист із пушком, велика срібляста брунька
    green: { kind: 'small', t: [-0.04, 0.14], gloss: 1, bud: 'plain' },
    yellow: { kind: 'small', t: [0.02, 0.2], gloss: 0.9, fuzz: 0.3, bud: 'silver' },
    kheicha: { kind: 'big', t: [-0.4, -0.2], gloss: 0.5, bud: 'plain' },
    mix: { kind: 'small', t: [-0.12, 0.2], gloss: 0.9, bud: 'plain' }
  };
  const pick = (r, [a, b]) => a + (b - a) * r();
  // Які види зараз у наявності й які вибрані (чипи «Обери вид чаю»). Не вибрано нічого — листя від різних видів;
  // вибрано — лише їхнє. Густота листя — від того, скільки чаїв лишилось: 20 і більше — повна, 1 чай — 30 %.
  function teaMix() {
    const all = [...document.querySelectorAll('#types [data-vyd]')].map(c => ({ key: c.dataset.vyd, n: parseInt((c.querySelector('.n') || {}).textContent, 10) || 0, on: c.getAttribute('aria-pressed') === 'true', shown: !c.hidden }));
    const avail = all.filter(t => t.shown && t.n > 0), sel = avail.filter(t => t.on), use = (sel.length ? sel : avail).filter(t => RC[t.key]);
    const total = use.reduce((a, t) => a + t.n, 0), dens = use.length ? clamp(0.3 + 0.7 * Math.min(1, total / 20), 0.3, 1) : 1;
    use.sort((a, b) => b.n - a.n);
    return { use: use.length ? use : [{ key: 'mix', n: 1 }], dens, sig: use.map(t => t.key + ':' + t.n).join(',') + '|' + (sel.length ? 's' : 'a') };
  }
  // k місць (кути колеса, гілки) ділимо між видами пропорційно числу чаїв (метод найбільшої остачі)
  function slots(use, k) {
    const tot = use.reduce((a, t) => a + t.n, 0) || 1, q = use.map(t => ({ key: t.key, f: k * t.n / tot })), out = [];
    for (const t of q) for (let i = 0; i < Math.floor(t.f); i++) out.push(t.key);
    q.sort((a, b) => (b.f % 1) - (a.f % 1));
    for (let i = 0; out.length < k; i++) out.push(q[i % q.length].key);
    return out.slice(0, k);
  }
  // Окремий шар на листок: картинка малюється раз, далі змінюється лише transform (без перемальовування)
  const imgOf = (cv, w, h) => { const im = new Image(); im.alt = ''; im.decoding = 'async'; im.draggable = false; im.src = cv.toDataURL('image/png'); im.width = w; im.height = h; return im; };
  function leafEl(host, s, px, py) {
    const c = new Image(); c.alt = ''; c.decoding = 'async'; c.draggable = false; c.className = 'lys-el lys-t';
    if (s.url) { c.src = s.url; c.classList.add('is-on'); } else s.wait.push(c); // ще малюється — проступить, щойно буде готовий
    c.style.cssText = `width:${s.cw}px;height:${s.ch}px;left:${(px - s.ax).toFixed(1)}px;top:${(py - s.ay).toFixed(1)}px;transform-origin:${s.ax.toFixed(1)}px ${s.ay.toFixed(1)}px`;
    host.append(c); return c;
  }
  // Пружина для вітру: центр листка (cx, cy) і напрямок від черешка до кінчика (dx, dy); листок дивиться вниз (+y), кут — за годинниковою
  function leafItem(host, px, py, a0, L, s, f, z, gain) {
    const el = leafEl(host, s, px, py), it = Object.assign(spring(f, z), { el, a0, gain, dx: -Math.sin(a0), dy: Math.cos(a0), cx: px - Math.sin(a0) * L * 0.55, cy: py + Math.cos(a0) * L * 0.55, set: a => `rotate(${(a0 + a).toFixed(4)}rad)` });
    el.style.transform = it.set(0); return it;
  }
  function box(cls, w, h) {
    const d = document.createElement('div'); d.className = 'lys ' + cls; d.setAttribute('aria-hidden', 'true');
    d.style.width = w + 'px'; d.style.height = h + 'px'; return d;
  }
  function canvasEl(cls, w, h) {
    const c = document.createElement('canvas'); c.className = cls; c.width = Math.max(1, Math.round(w * DPR)); c.height = Math.max(1, Math.round(h * DPR));
    c.style.width = w + 'px'; c.style.height = h + 'px'; return c;
  }

  /* ---------- Чайне листя визирає з-за колеса ---------- */
  function buildKolo() {
    const bx = $('#wheelBox'); if (!bx) return null;
    const S = Math.round(bx.getBoundingClientRect().width); if (S < 50) return null;
    const Rw = S / 2, wrap = box('lys-kolo', S, S);
    wrap.style.width = wrap.style.height = '100%'; // рівно колесо, без округлення: інакше частка пікселя виходить за колонку
    bx.insertBefore(wrap, bx.firstChild);
    // Листки (з прозорими полями й тінню) не мають розширювати ні сторінку, ні колонку з власною прокруткою (на комп'ютері
    // колесо лежить у .wheel-col з overflow: auto — інакше в ній з'являється смуга гортання вбік, Юрій 19.12, 17:11).
    // Тому листя лежить у рамці з полями до 40 px, але не далі за край екрана чи такої колонки, і з overflow: hidden.
    // Координати пружин лишаються в системі колеса.
    const br = bx.getBoundingClientRect();
    let lo = 0, hi = document.documentElement.clientWidth;
    for (let p = bx.parentElement; p && p !== document.body; p = p.parentElement) {
      if (!/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) continue;
      const q = p.getBoundingClientRect(); lo = Math.max(lo, q.left + p.clientLeft); hi = Math.min(hi, q.left + p.clientLeft + p.clientWidth);
    }
    // Межі рамки — цілі пікселі всередині дозволеного: ні частки пікселя за край (на екрані з масштабом 125 % вона дає повзунок)
    const cl = Math.ceil(Math.max(lo, br.left - 40)), cr = Math.floor(Math.min(hi, br.right + 40)), mL = br.left - cl, mT = 40;
    const clip = document.createElement('div'); clip.className = 'lys-clip';
    clip.style.cssText = `left:${(-mL).toFixed(2)}px;top:${-mT}px;width:${Math.max(0, cr - cl)}px;height:${S + 2 * mT}px`;
    wrap.append(clip);
    const r = rng(2026), items = [], vinyl = bx.dataset.styl === 'plativka', M = teaMix(), gk = vinyl ? 2 : 1; // на темній платівці глянець удвічі сильніший
    // кути колеса ділимо між видами чаю пропорційно наявності; кожен кут — листя одного виду
    const at = {}, sl = slots(M.use, 4); [225, 45, 135, 315].forEach((d, i) => { at[d] = RC[sl[i]] || RC.mix; });
    const add = (psi, rb, a0, L, sp, f) => items.push(leafItem(clip, mL + Rw + Math.cos(psi) * rb, mT + Rw + Math.sin(psi) * rb, a0, L, sp, f, 0.28, 0.85));
    const leafOf = (rc, L) => teaLeaf(L, { kind: rc.kind, t: pick(r, rc.t), bend: (r() - 0.5) * 0.16, gloss: (rc.gloss ?? 1) * gk, red: rc.red ? rc.red * (0.8 + r() * 0.4) : 0, fuzz: rc.fuzz || 0 });
    for (const d of [45, 135, 225, 315]) {
      const rc = at[d], ks = KS[rc.kind];
      if (vinyl && d === 315) { // «Платівка»: правий верхній кут — головка програвача (поверх листя). Листя рідке, до трьох листків
        // ліворуч від основи головки, кінчиками до верхнього краю; самої головки не торкаються ні в спокої, ні коли грає.
        const plan = [[301, 0.3], [309, 0.27], [293, 0.24]].slice(0, Math.max(1, Math.round(3 * M.dens)));
        for (const [a, k] of plan) {
          const psi = (a + (r() - 0.5) * 2) * Math.PI / 180, rb = Rw * (0.86 + r() * 0.02), dEdge = Rw / Math.max(Math.abs(Math.cos(psi)), Math.abs(Math.sin(psi)));
          const L = Math.min(Rw * k * Math.max(0.85, ks), dEdge * 0.97 - rb); if (L < Rw * 0.14) continue;
          add(psi, rb, psi - Math.PI / 2 + (r() - 0.5) * 0.08, L, leafOf(rc, L), 1.6);
        }
        continue;
      }
      const offs = [-15, -5, 5, 15], keep = Math.max(1, Math.round(4 * M.dens)); // густота від наявності: спершу лишаються середні листки
      for (const i of [1, 2, 0, 3].slice(0, keep).sort()) {
        const psi = (d + offs[i] + (r() - 0.5) * 5) * Math.PI / 180;
        const rb = Rw * (0.8 + r() * 0.08), dEdge = Rw / Math.max(Math.abs(Math.cos(psi)), Math.abs(Math.sin(psi)));
        const L = Math.min(Rw * (0.3 + r() * 0.13) * ks, dEdge * 0.97 - rb);
        if (L < Rw * 0.16) continue;
        add(psi, rb, psi - Math.PI / 2 + (r() - 0.5) * 0.1, L, leafOf(rc, L), 1.5 + r() * 0.4);
      }
      // на кожному куті — гілочка «брунька + два листки» (一芽两叶: так збирають чай)
      const psi = (d + (r() - 0.5) * 6) * Math.PI / 180, rb = Rw * 0.88, dEdge = Rw / Math.max(Math.abs(Math.cos(psi)), Math.abs(Math.sin(psi)));
      const Ls = Math.min(Rw * 0.36 * (rc.kind === 'small' ? 0.88 : 1), (dEdge * 0.97 - rb) / 1.05);
      add(psi, rb, psi - Math.PI / 2, Ls, teaSprig(Ls, rc, r() < 0.5, (rc.gloss ?? 1) * gk, pick(r, rc.t)), 1.9);
    }
    for (const it of items) { it.cx -= mL; it.cy -= mT; } // центри для вітру й дотику — від кута колеса
    return { name: 'kolo', root: wrap, W: S, H: S, springs: items, wheel: true, watch: [bx] };
  }


  /* ---------- Гілки з боків екрана (Юрій 19.12) ----------
     Дві гілочки заходять з правого й лівого краю на різній висоті: права нижче, де ходить великий палець,
     ліва вище й менша. Стоять на місці, поки сторінка гортається (за вмістом, на тлі), — палець, що гортає,
     зачіпає гілку, і вона колишеться. Під текстом лише листя, світліше за шавлію; стебло теж світле. */
  function sideBranch(host, side, y0, reach, bh, seed, size, rc, dens, flower) {
    const vw = document.documentElement.clientWidth, r = rng(seed), mx = x => (side > 0 ? x : vw - x);
    const P = [[vw + 10, y0 - 4], [vw - 0.3 * reach, y0 - 0.16 * bh], [vw - 0.62 * reach, y0 - 0.05 * bh], [vw - reach, y0 + 0.24 * bh]].map(([x, y]) => [mx(x), y]);
    const bez = (t, i) => { const m = 1 - t; return m * m * m * P[0][i] + 3 * m * m * t * P[1][i] + 3 * m * t * t * P[2][i] + t * t * t * P[3][i]; };
    const tan = t => { const m = 1 - t, d = i => 3 * m * m * (P[1][i] - P[0][i]) + 6 * m * t * (P[2][i] - P[1][i]) + 3 * t * t * (P[3][i] - P[2][i]); return Math.atan2(d(1), d(0)); };
    const down = Math.PI / 2, plan = [];
    const big = [[0.15, 1, 0.42, 0.02], [0.28, -1, 0.4, 0.05], [0.42, 1, 0.39, 0.08], [0.55, -1, 0.36, 0.11], [0.67, 1, 0.33, 0.15], [0.78, -1, 0.3, 0.18], [0.88, 1, 0.27, 0.22]];
    const keep = Math.max(3, Math.round(big.length * dens)); // густота від наявності; кінчик «брунька + два листки» — завжди
    big.filter((_, i) => [1, 3, 5, 0, 6, 2, 4].indexOf(i) < keep).forEach(([t, sd, sc, tn]) => plan.push({ t, sd, sc, tn, spread: 1.0, droop: 0.36 }));
    plan.push({ t: 0.98, sd: 1, sc: 0.23, tn: 0.26, spread: 0.5, droop: 0.2, young: true }, { t: 0.98, sd: -1, sc: 0.24, tn: 0.28, spread: 0.45, droop: 0.2, young: true }, { t: 1, sd: 0, sc: 0.2, tn: 0.4, spread: 0, droop: 0.1, bud: true });
    // Над гілками буває текст: лише світле листя (тон від 0,14), ледь помітна тінь, без темних країв — пуер на ньому читається від 4,5 : 1.
    // Вид чаю тут видно з форми листка, бруньки, облямівки й пушку, а не з темного тону.
    const sh = clamp((rc.t[0] + rc.t[1]) / 4, -0.1, 0.12);
    const leaves = plan.map(o => { const px = bez(o.t, 0), py = bez(o.t, 1);
      let psi = tan(o.t) + o.sd * o.spread; psi += (down - psi) * o.droop;
      const L = bh * o.sc * size * (0.92 + r() * 0.14) * (o.bud ? rc.budK || 1 : o.young ? 1 : KS[rc.kind]);
      const s = o.bud ? teaBud(L, rc.bud, true) : teaLeaf(L, { kind: o.young ? 'young' : rc.kind, t: Math.max(0.14, o.tn + sh), bend: (r() - 0.5) * 0.16, gloss: rc.gloss, red: rc.red ? 0.6 : 0, fuzz: (rc.fuzz || 0) + (o.young ? 0.35 : 0), lite: true });
      return { px, py, a0: psi - down + (r() - 0.5) * 0.1, L, s }; });
    if (flower) { // біла квітка чаю на стеблі, трохи нижче середини гілки
      const tf = 0.46, px = bez(tf, 0), py = bez(tf, 1), D = bh * 0.3 * size;
      leaves.push({ px, py: py + D * 0.18, a0: (r() - 0.5) * 0.5, L: D * 0.62, Lw: D * 0.1, s: teaFlower(D, r() * 6.28) });
    }
    // межі гілки: шар не більший, ніж треба
    let x0 = 1e9, y1 = -1e9, x1 = -1e9, ya = 1e9;
    for (let t = 0; t <= 1.0001; t += 0.05) { const x = bez(t, 0), y = bez(t, 1); x0 = Math.min(x0, x); x1 = Math.max(x1, x); ya = Math.min(ya, y); y1 = Math.max(y1, y); }
    for (const l of leaves) { x0 = Math.min(x0, l.px - l.L); x1 = Math.max(x1, l.px + l.L); ya = Math.min(ya, l.py - l.L); y1 = Math.max(y1, l.py + l.L); }
    x0 = Math.floor(x0); ya = Math.floor(ya); const w = Math.ceil(x1 - x0), h = Math.ceil(y1 - ya);
    const el = document.createElement('div'); el.className = 'lys-br';
    el.style.cssText = `left:${x0}px;top:${ya}px;width:${w}px;height:${h}px;transform-origin:${(P[0][0] - x0).toFixed(1)}px ${(P[0][1] - ya).toFixed(1)}px`;
    const bw = document.createElement('div'); bw.className = 'lys-bw'; bw.append(el); host.append(bw);
    const BO = { el: bw, side, oy: 0, x0, x1: x0 + w, y0: ya, y1: ya + h }; // межі гілки на екрані — щоб відводити її від колеса
    const tw = canvasEl('', w, h), x = tw.getContext('2d'); x.scale(DPR, DPR); x.lineCap = 'round';
    const sw = clamp(bh / 55, 1.6, 3);
    x.beginPath(); x.moveTo(P[0][0] - x0, P[0][1] - ya); x.bezierCurveTo(P[1][0] - x0, P[1][1] - ya, P[2][0] - x0, P[2][1] - ya, P[3][0] - x0, P[3][1] - ya);
    x.strokeStyle = rgba(tone(0.02)); x.lineWidth = sw; x.stroke(); // світле молоде стебло: текст поверх нього читається
    const twi = imgOf(tw, w, h); twi.className = 'lys-twig'; el.append(twi);
    const springs = leaves.map(l => leafItem(el, l.px - x0, l.py - ya, l.a0, l.Lw || l.L, l.s, l.Lw ? 1.2 : 1.5 + r() * 0.4, l.Lw ? 0.3 : 0.28, l.Lw ? 0.5 : 0.85));
    // координати для вітру — у системі всього шару (екрана)
    for (const it of springs) { it.cx += x0; it.cy += ya; }
    const mid = Math.atan2(P[3][1] - P[0][1], P[3][0] - P[0][0]);
    springs.push(Object.assign(spring(0.7, 0.3), { el, gain: 0.2, dx: Math.cos(mid), dy: Math.sin(mid), cx: bez(0.6, 0), cy: bez(0.6, 1), set: a => `rotate(${a.toFixed(4)}rad)` }));
    for (const it of springs) it.bo = BO;
    springs.bo = BO;
    return springs;
  }
  function buildBoky() {
    const vw = document.documentElement.clientWidth, vh = innerHeight, mob = vw < 700;
    const pt = $('.page-title'), gut = pt ? Math.max(16, pt.getBoundingClientRect().left) : 16;
    const wrap = box('lys-boky', vw, vh); wrap.style.width = '100%'; wrap.style.height = '100%';
    document.body.append(wrap);
    const reach = mob ? vw * 0.36 : clamp(gut + 90, 150, 320), bh = mob ? 118 : clamp(gut * 1.1 + 60, 130, 210);
    // Вид чаю для кожної гілки: спершу ті види, яких немає на кутах колеса, далі — за кількістю чаїв
    const M = teaMix(), corner = new Set(slots(M.use, 4)), order = [...M.use.filter(t => !corner.has(t.key)), ...M.use].map(t => RC[t.key] || RC.mix);
    const bk = i => order[i % order.length];
    // Юрій 19.12 (14:27): гілки з обох боків — і вгорі, і внизу екрана; різні за розміром і висотою, щоб не дзеркалили одна одну
    // Юрій 19.12 (17:11): дві гілки — зліва вгорі й справа внизу (як він просив спершу, 14:05), квітка одна — на правій
    const rb = sideBranch(wrap, 1, vh * 0.72, reach, bh, 7, 1, bk(0), M.dens, true),              // справа внизу, під великим пальцем; з квіткою
      lt = sideBranch(wrap, -1, vh * 0.2, reach * 0.8, bh * 0.85, 11, 0.95, bk(1), M.dens, false); // зліва вгорі, менша
    lt.bo.pos = 'top'; rb.bo.pos = 'bottom';
    lt.bo.below = 12; // під шапкою — трохи нижче за її край
    return { name: 'boky', root: wrap, W: vw, H: vh, springs: [...rb, ...lt], bo: [rb.bo, lt.bo], watch: [], win: true };
  }

  /* ---------- Вітер: рух мишки чи пальця ---------- */
  // Час беремо в момент обробки (performance.now): у дотиків і прокрутки свої мітки часу, і вони бувають не по порядку.
  // Швидкість — за останні ≈90 мс руху, а не за один крок: у Chrome на Android під час гортання дотики приходять рідше.
  const SEG = [], PT = { x: 0, y: 0, on: false, h: [], ux: 0, uy: 0, touch: false, dirty: false };
  function move(x, y, touch) {
    const t = performance.now();
    PT.touch = touch;
    if (!PT.on) { PT.h = [[x, y, t]]; PT.x = x; PT.y = y; PT.ux = PT.uy = 0; PT.on = true; PT.dirty = true; wake(); return; }
    if (Math.hypot(x - PT.x, y - PT.y) < 0.5) return;
    PT.h.push([x, y, t]); while (PT.h.length > 2 && t - PT.h[0][2] > 90) PT.h.shift();
    const o = PT.h[0], v = Math.hypot(x - o[0], y - o[1]) / Math.max(16, t - o[2]) * 1000;
    const d = Math.hypot(x - PT.x, y - PT.y); PT.ux = (x - PT.x) / d; PT.uy = (y - PT.y) / d;
    SEG.push({ x0: PT.x, y0: PT.y, x1: x, y1: y, v, touch }); PT.dirty = true; wake();
    PT.x = x; PT.y = y;
  }
  function windSeg(g, s) {
    const rc = g.rect; if (!rc || !onScreen(rc)) return;
    const x0 = s.x0 - rc.left, y0 = s.y0 - rc.top, x1 = s.x1 - rc.left, y1 = s.y1 - rc.top, R = s.touch ? 80 : 90;
    if (Math.max(x0, x1) < -R || Math.min(x0, x1) > g.W + R || Math.max(y0, y1) < -R || Math.min(y0, y1) > g.H + R) return;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy); if (len < 0.5) return;
    // Навіть повільний рух помітний: нижня межа сили (палець — 1, мишка — 0,5)
    const ux = dx / len, uy = dy / len, sp = clamp(s.v / 700, s.touch ? 1 : 0.5, 2.2) * BRUSH;
    for (const it of g.springs) {
      const px = it.cx - x0, py = cyOf(it) - y0, al = px * ux + py * uy, pe = Math.abs(px * uy - py * ux);
      if (pe >= R) continue;
      const h = Math.sqrt(R * R - pe * pe), lin = Math.min(len, al + h) - Math.max(0, al - h);
      if (lin <= 0) continue;
      const f = 1 - pe / R, wgt = s.touch ? f : f * f; // палець широкий — зачіпає ширше, ніж мишка
      // Поперек листка штовхає найсильніше; уздовж — листок однаково тріпоче (раніше тут виходило майже 0)
      const c = it.dx * uy - it.dy * ux, dir = Math.abs(c) > 0.15 ? Math.sign(c) * Math.max(Math.abs(c), 0.6) : it.side * 0.6;
      it.w += it.gain * sp * (lin / R) * wgt * (dir + (Math.random() - 0.5) * 0.4);
    }
  }
  function release() { if (PT.on) { PT.on = false; PT.dirty = true; wake(); } }
  // Палець чи мишка поруч відводять листок у бік руху; відійшли — листок пружно вертається й трохи гойдається
  function pushField(g) {
    const rc = g.rect, on = PT.on && rc && onScreen(rc), R = PT.touch ? 80 : 70;
    const px = on ? PT.x - rc.left : 0, py = on ? PT.y - rc.top : 0;
    for (const it of g.springs) {
      let tg = 0;
      if (on) {
        const d = Math.hypot(it.cx - px, cyOf(it) - py);
        if (d < R) {
          const q = 1 - d / R, prox = q * q * (3 - 2 * q); // плавно: на краю кола — нуль
          const c = it.dx * PT.uy - it.dy * PT.ux, dir = Math.abs(c) > 0.15 ? Math.sign(c) * Math.max(Math.abs(c), 0.6) : it.side * 0.6;
          tg = PUSH * it.gain * prox * dir;
        }
      }
      it.tg = tg;
    }
  }
  function poke(cx, cy, R) { // дотик пальцем чи клацання: листя поруч помітно здригається, гілка хитається
    for (const g of G) {
      if (!g.vis) continue; const rc = g.win ? VIEW : g.root.getBoundingClientRect();
      for (const it of g.springs) { const d = Math.hypot(it.cx - (cx - rc.left), cyOf(it) - (cy - rc.top)); if (d < R) it.w += it.gain * POKE * (1 - d / R) * (Math.random() < 0.5 ? -1 : 1); }
    }
    wake();
  }
  // Вітер від колеса: швидке крутіння (рулетка, змах) розгойдує листя довкола
  const WH = { phi: null, t: 0, v: 0 };
  function wheelSpeed(now) {
    const SP = window.__kolesoSP; if (!SP) return 0;
    if (WH.phi === null || now - WH.t > 400) { WH.phi = SP.phi; WH.t = now; WH.v = 0; return 0; }
    const dt = (now - WH.t) / 1000; if (dt < 0.004) return WH.v;
    WH.v = ((((SP.phi - WH.phi) % 360) + 540) % 360 - 180) / dt; WH.phi = SP.phi; WH.t = now; return WH.v;
  }

  /* ---------- Цикл: працює лише поки щось рухається ---------- */
  let G = [], raf = 0, lastT = 0;
  const cyOf = it => it.cy + (it.bo ? it.bo.oy : 0);
  const onScreen = rc => rc.bottom > 0 && rc.top < innerHeight && rc.right > 0 && rc.left < innerWidth;
  function wake() { if (!raf && !RM && G.length) raf = requestAnimationFrame(step); }
  function step(now) {
    raf = 0;
    const dt = lastT ? Math.min(0.034, (now - lastT) / 1000) : 1 / 60; lastT = now;
    // Розмітку читаємо, лише коли поруч рухається палець чи мишка, і лише для видимих груп: у решті кадрів — тільки рахунок пружин
    if (SEG.length || PT.dirty) {
      for (const g of G) if (g.vis) g.rect = g.win ? VIEW : g.root.getBoundingClientRect();
      for (const s of SEG) for (const g of G) if (g.vis) windSeg(g, s);
      SEG.length = 0;
      if (PT.dirty) { PT.dirty = false; for (const g of G) if (g.vis) pushField(g); }
    }
    let live = false;
    for (const g of G) {
      if (g.wheel) {
        const ws = wheelSpeed(now);
        if (Math.abs(ws) > 150) { live = true; const k = Math.sign(ws) * Math.min(1.6, (Math.abs(ws) - 150) / 400); for (const it of g.springs) it.w += 12 * k * dt * (1 + (Math.random() - 0.5) * 1.4); }
      }
      for (const it of g.springs) {
        if (it.a === it.tg && it.w === 0) continue;
        it.w += (-it.k * (it.a - it.tg) - it.c * it.w) * dt; it.a += it.w * dt;
        if (it.a > 0.5) { it.a = 0.5; it.w *= -0.3; } else if (it.a < -0.5) { it.a = -0.5; it.w *= -0.3; }
        if (Math.abs(it.a - it.tg) < 1.5e-3 && Math.abs(it.w) < 1.5e-2) { it.a = it.tg; it.w = 0; } else live = true; // хвіст менший за 0,1° оку не видно
        if (g.vis && (Math.abs(it.a - (it.shown || 0)) > 1e-3 || (it.w === 0 && it.a !== it.shown))) { it.el.style.transform = it.set(it.a); it.shown = it.a; }
      }
    }
    if (live || SEG.length) raf = requestAnimationFrame(step); else lastT = 0;
  }

  /* ---------- Гілки з боків не заходять на колесо (Юрій 19.12) ----------
     Коли колесо з листям біля нього підходить до гілки, верхні гілки зупиняються над колесом, нижні — під ним.
     Верхні гілки не ховаються й за шапку: поки шапку видно, вони стоять під нею, одна трохи вище за другу.
     Рахується на кожен кадр гортання: один замір колеса й зсув двох шарів (transform), без перемальовування. */
  let AV = 0;
  function avoidWheel() {
    AV = 0;
    const g = G.find(q => q.bo); if (!g) return;
    const wb = $('#wheelBox'), r = wb && wb.getBoundingClientRect();
    const hero = $('.hero'), hr = hero && hero.getBoundingClientRect(); // шапка (сонце, журавель) — верхні гілки не ховаються за неї
    for (const b of g.bo) {
      let oy = 0;
      if (b.pos === 'top' && hr && hr.bottom > 0) oy = Math.max(0, hr.bottom + (b.below || 0) - b.y0);
      if (r && r.width > 50) {
        const pad = 14 + r.width * 0.08; // запас: листя біля колеса визирає за його межі
        if (b.x1 > r.left - pad && b.x0 < r.right + pad) { // гілка й колесо на одній висоті екрана
          if (b.pos === 'top') { if (b.y1 + oy > r.top - pad) oy = r.top - pad - b.y1; } // колесо важливіше за шапку
          else oy = Math.max(0, r.bottom + pad - b.y0);
        }
      }
      if (Math.abs(oy - b.oy) > 0.5 || (oy === 0 && b.oy !== 0)) { b.oy = oy; b.el.style.transform = oy ? `translate3d(0,${oy.toFixed(1)}px,0)` : ''; }
    }
  }
  const avoidSoon = () => { if (!AV) AV = requestAnimationFrame(avoidWheel); };

  /* ---------- Листя біля колеса — перемикач швидкості (Юрій 19.12) ----------
     Тап по листку біля колеса: швидко → повільно → стоп → швидко. Біля пальця спливає назва нової швидкості, кнопка
     в перемикачі «Обертання колеса» коротко підстрибує, колесо плавно сповільнюється чи зупиняється, листок здригається.
     Уперше, коли колесо з'являється на екрані, — підказка біля листка (раз за відвідування). */
  const ORDER = ['fast', 'slow', 'stop'], SPNAME = { fast: 'Швидко', slow: 'Повільно', stop: 'Стоп' };
  const fl = document.createElement('div'); fl.className = 'lys-float'; fl.setAttribute('aria-hidden', 'true');
  const say = document.createElement('p'); say.className = 'lys-sr'; say.setAttribute('aria-live', 'polite');
  function leafAt(x, y) {
    const g = G.find(q => q.wheel); if (!g || !g.vis) return null;
    const rc = g.root.getBoundingClientRect(), R = clamp(rc.width * 0.07, 24, 40);
    // Лише поза колом: тап по сектору колеса, навіть якщо під ним сховався листок, лишається вибором смаку
    if (Math.hypot(x - (rc.left + rc.width / 2), y - (rc.top + rc.height / 2)) < rc.width * 0.47) return null;
    let best = null, bd = R;
    for (const it of g.springs) { const d = Math.hypot(it.cx + rc.left - x, it.cy + rc.top - y); if (d < bd) { bd = d; best = it; } }
    return best;
  }
  function floatAt(x, y, text, cls) { // підпис у координатах сторінки: їде разом із колесом
    fl.textContent = text; fl.className = 'lys-float' + (cls ? ' ' + cls : '');
    const vw = document.documentElement.clientWidth, hw = Math.min(fl.offsetWidth, vw - 24) / 2 + 12; // підпис не виходить за край екрана
    fl.style.left = `${Math.round(clamp(x, hw, Math.max(hw, vw - hw)) + scrollX)}px`; fl.style.top = `${Math.round(Math.max(28, y - 44) + scrollY)}px`;
    void fl.offsetWidth; fl.classList.add('on');
  }
  function speedTap(x, y) {
    if (!leafAt(x, y)) return;
    const cur = document.querySelector('#spinCtl [aria-pressed="true"]'), v = cur ? cur.dataset.spin : 'fast';
    const nx = ORDER[(ORDER.indexOf(v) + 1) % ORDER.length], btn = document.querySelector(`#spinCtl [data-spin="${nx}"]`);
    if (!btn) return;
    btn.click();
    btn.classList.remove('lys-ping'); void btn.offsetWidth; btn.classList.add('lys-ping');
    floatAt(x, y, SPNAME[nx]);
    say.textContent = `Швидкість колеса: ${SPNAME[nx].toLowerCase()}`;
    try { sessionStorage.setItem('lystia-hint', '1'); } catch (e) { /* без сховища підказка просто покажеться ще раз */ }
  }
  const TAP = { id: null, x: 0, y: 0, t: 0 };
  function tapDown(e) { TAP.id = e.isPrimary && !(e.target.closest && e.target.closest('#plBtn')) && leafAt(e.clientX, e.clientY) ? e.pointerId : null; TAP.x = e.clientX; TAP.y = e.clientY; TAP.t = performance.now(); }
  function tapUp(e) {
    if (e.pointerId !== TAP.id) return; TAP.id = null;
    if (performance.now() - TAP.t < 450 && Math.hypot(e.clientX - TAP.x, e.clientY - TAP.y) < 10) {
      speedTap(TAP.x, TAP.y);
      // Цей тап — перемикач швидкості: клацання, що йде слідом, колесу не віддаємо
      const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
      addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', stop, { capture: true }), 500);
    }
  }
  // На комп'ютері над листком — рука-вказівник і підказка
  function tapHover(e) {
    if (e.pointerType !== 'mouse') return;
    const box = document.querySelector('#wheelBox'); if (!box) return;
    const on = !!leafAt(e.clientX, e.clientY);
    if (on !== !!box._lysOn) { box._lysOn = on; box.style.cursor = on ? 'pointer' : ''; box.title = on ? 'Листок — швидкість колеса: швидко, повільно, стоп' : ''; }
  }
  function hintOnce() {
    let seen = false; try { seen = sessionStorage.getItem('lystia-hint') === '1'; } catch (e) { seen = false; }
    if (seen) return;
    const g = G.find(q => q.wheel); if (!g || !g.vis) return;
    const rc = g.root.getBoundingClientRect(); if (rc.top < 0 || rc.bottom > innerHeight) return; // колесо видно повністю
    const it = g.springs.reduce((a, b) => (b.cx - b.cy > a.cx - a.cy ? b : a)); // листок у правому верхньому куті
    floatAt(it.cx + rc.left, it.cy + rc.top, 'Торкнись листка — зміниш швидкість', 'is-hint');
    try { sessionStorage.setItem('lystia-hint', '1'); } catch (e) { /* не страшно */ }
  }

  /* ---------- Побудова: листя біля колеса й чотири гілки з боків ---------- */
  let ro = null, io = null;
  const VIEW = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; // прямокутник екрана для шару, що стоїть на місці
  const WIN = { w: 0, h: 0 }; // гілки з боків прив'язані до екрана: перебудувати, коли він помітно змінився
  function teardown() { if (io) { io.disconnect(); io = null; } for (const g of G) g.root.remove(); G = []; if (ro) { ro.disconnect(); ro = null; } if (raf) { cancelAnimationFrame(raf); raf = 0; } lastT = 0; }
  function build() {
    teardown();
    G = [buildKolo(), buildBoky()].filter(Boolean);
    VIEW.right = VIEW.width = innerWidth; VIEW.bottom = VIEW.height = innerHeight;
    io = new IntersectionObserver(es => { for (const e of es) { const g = G.find(q => q.root === e.target); if (!g) continue; g.vis = e.isIntersecting;
      if (g.vis) for (const it of g.springs) if (it.a !== (it.shown || 0)) { it.el.style.transform = it.set(it.a); it.shown = it.a; } } });
    for (const g of G) { g.vis = g.win; if (!g.win) io.observe(g.root); }
    let first = true; ro = new ResizeObserver(() => { if (first) { first = false; return; } clearTimeout(build.t); build.t = setTimeout(build, 180); });
    for (const g of G) for (const el of g.watch) if (el) ro.observe(el);
    WIN.w = innerWidth; WIN.h = innerHeight;
    avoidWheel();
  }
  // Вибрали вид чаю (чи змінилась наявність): старе листя тане, нове проступає; при зменшеному русі — одразу
  function rebuildSoft() {
    const old = G.map(g => g.root); G = [];
    build();
    if (RM) { old.forEach(e => e.remove()); return; }
    for (const g of G) g.root.classList.add('lys-in');
    old.forEach(e => { e.classList.add('lys-out'); setTimeout(() => e.remove(), 450); });
  }
  window.__lystia = { get G() { return G; } }; // для перевірок

  function init() {
    document.body.append(fl, say);
    build();
    addEventListener('resize', () => { if (!G.some(g => g.win)) return; if (Math.abs(innerWidth - WIN.w) > 2 || Math.abs(innerHeight - WIN.h) > 140) { clearTimeout(build.t); build.t = setTimeout(build, 200); } });
    addEventListener('scroll', avoidSoon, { passive: true });
    // Листя біля колеса — перемикач швидкості: працює й при зменшеному русі (це кнопка, а не анімація)
    addEventListener('pointerdown', tapDown, { passive: true, capture: true });
    addEventListener('pointerup', tapUp, { passive: true, capture: true });
    addEventListener('pointermove', tapHover, { passive: true });
    setInterval(() => { if (!document.hidden) hintOnce(); }, 1200);
    // Листя під вид чаю: стежимо за чипами «Обери вид чаю» (вибір і кількість чаїв у наявності)
    const tps = $('#types');
    if (tps) { let sig = teaMix().sig; new MutationObserver(() => { const s2 = teaMix().sig; if (s2 === sig) return; sig = s2; clearTimeout(build.t); build.t = setTimeout(rebuildSoft, 160); })
      .observe(tps, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] }); }
    // «Платівка» вмикається й вимикається: листя біля колеса перебудовується (у правому верхньому куті — головка програвача)
    const wbx = $('#wheelBox');
    if (wbx) { let was = wbx.dataset.styl === 'plativka'; new MutationObserver(() => { const now = wbx.dataset.styl === 'plativka'; if (now !== was) { was = now; clearTimeout(build.t); build.t = setTimeout(build, 60); } }).observe(wbx, { attributes: true, attributeFilter: ['data-styl'] }); }
    // Поки грає музика (клас is-playing ставить сторінка), листя біля колеса гойдається в такт: на кожен удар — легкий поштовх,
    // по черзі в різні боки. Темп — той самий, що й пульс кільця довкола монети (--pl-beat)
    if (!RM && wbx) {
      let beatT = 0, k = 0;
      const beat = () => {
        clearTimeout(beatT);
        const on = wbx.classList.contains('is-playing') && !document.hidden, sec = parseFloat(getComputedStyle(wbx).getPropertyValue('--pl-beat')) || 0.79;
        if (on) { const g = G.find(q => q.wheel); if (g && g.vis) { k++; for (const it of g.springs) it.w += (k % 2 ? 1 : -1) * 0.55 * (it.gain || 1) * (0.8 + Math.random() * 0.4); wake(); } }
        beatT = setTimeout(beat, on ? sec * 1000 : 600);
      };
      beat();
    }
    setInterval(() => { if (!document.hidden) avoidSoon(); }, 500); // колесо могло зсунутися без гортання (дані, панелі)
    if (RM) return; // зменшений рух: листя намальоване, але не рухається
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') move(e.clientX, e.clientY, false); }, { passive: true });
    addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') poke(e.clientX, e.clientY, 70); }, { passive: true });
    document.addEventListener('pointerleave', release, { passive: true });
    addEventListener('touchstart', e => { const t = e.touches[0]; if (!t) return; PT.on = false; move(t.clientX, t.clientY, true); poke(t.clientX, t.clientY, 80); }, { passive: true });
    addEventListener('touchmove', e => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY, true); }, { passive: true });
    addEventListener('touchend', e => { if (!e.touches.length) release(); }, { passive: true });
    addEventListener('touchcancel', e => { if (!e.touches.length) release(); }, { passive: true });
    setInterval(() => { if (!raf && G.some(g => g.wheel) && !document.hidden && Math.abs(wheelSpeed(performance.now())) > 150) wake(); }, 200);
  }
  // Колесо й шапка будуються після завантаження даних: чекаємо, поки з'являться плитки станів
  const ready = () => document.querySelector('.state') && document.querySelector('#wheelBox');
  (function wait(n) { if (ready() || n > 60) init(); else setTimeout(() => wait(n + 1), 100); })(0);
})();
