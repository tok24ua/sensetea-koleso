/* SenseTea — коники вдень і світлячки вночі на чайному листі (Юрій 19.12, 18:25, 18:29; 19:48: «світлячки кожен раз на різних
   листочках, і їх три»). Правила — розділ «Комахи на листі» в CLAUDE.md.
   Вдень: коник-стрибунець на листку лівої гілки (того, що біля колеса, Юрій 19.12, 20:16 попросив прибрати). Грає музика — коник
   «грає ніжками»: задні стегна ходять, як смичок по крилу, вусики хитаються в такт. Зачепили листок — коник підстрибує.
   Уночі: три світлячки — один на правій гілці біля квітки чаю (Юрій 19.12, 20:16 і 20:23), один біля колеса (20:38: «навколо колеса
   завжди має бути один світлячок») і один на гілках; той, що біля колеса, і той, що на гілках, — щоразу на інших листках (19:48).
   Світло світлячка не обрізається: сідає лише туди, де ореол цілий у межах шару листя й екрана. Черевце світиться, під музику —
   яскравіше й у такт.
   Комаха «сидить» на листку: окремий шар з тією самою точкою кріплення й поворотом, що в листка (копіюємо transform, коли
   листок рухається, — лише тоді й працює). Малюнок — SVG у кольорах палітри. Зменшений рух — комахи нерухомі. */
(() => {
  'use strict';
  const H = document.documentElement, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Коник: збоку, голова праворуч. Шавлія з дещицею золота (тон у тон із листям, тож у CSS — тонка кремова облямівка), темний обвід
  const KONYK = '<svg viewBox="0 0 64 40" aria-hidden="true" focusable="false">' +
    '<g class="kn-hf" fill="none" stroke="#4f503a" stroke-linecap="round" stroke-linejoin="round"><path d="M31 25.2 C28 21 23.6 16.6 19.6 13.4" stroke-width="3.6"/><path d="M19.4 13.6 L23.4 34.6 L27.6 35.4" stroke-width="1.5"/></g>' +
    '<g fill="none" stroke="#4f503a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M41.4 26.8 L44.2 31.2 L41.6 35.6"/><path d="M47 26.2 L50.8 30.4 L49.4 35.6"/></g>' +
    '<path d="M37.4 17.6 C29 15 15 15.6 5 21.8 C15 22.8 27.4 22.6 37.4 22 Z" fill="#6b6e52" stroke="#3f4030" stroke-width=".8"/>' +
    '<path d="M10 23.6 C12 20.4 21 19.2 30 19.6 L39.4 20.2 L39.4 27.6 C30 28.6 20 28.4 13.4 26.8 C11 26.2 10 25 10 23.6 Z" fill="#929161" stroke="#3f4030" stroke-width=".8"/>' +
    '<path d="M14.4 26.4 C21 27.7 30 28 38.8 27 L38.8 25.9 C30 26.7 21 26.5 14.4 25.3 Z" fill="#c4bf9a"/>' +
    '<path d="M34.6 16.2 C37.6 14.4 42.8 14.4 45.6 16.3 L46 25.4 C42.4 26.6 37.6 26.6 34.8 25.3 Z" fill="#87916b" stroke="#3f4030" stroke-width=".8"/>' +
    '<g class="kn-ant" fill="none" stroke="#3f4030" stroke-width="1.1" stroke-linecap="round"><path d="M51.6 13.4 C55 6.6 59 3.2 63.4 2"/><path d="M50.4 13.6 C52 7.4 53.8 3.6 57.6 1"/></g>' +
    '<path d="M45 15.4 C47.6 11.8 53.8 11.6 56 15.9 C57.4 19 57 24.2 54.5 26.6 C52.1 28.4 47.9 27.9 45.8 25.8 Z" fill="#929161" stroke="#3f4030" stroke-width=".8"/>' +
    '<ellipse cx="51.8" cy="17.6" rx="2.8" ry="3.2" fill="#3a3226"/><circle cx="52.7" cy="16.6" r=".9" fill="#f3ebdd"/>' +
    '<path d="M51 26.7 L53.4 28.9 L55.2 26.5" fill="none" stroke="#3f4030" stroke-width="1.1" stroke-linecap="round"/>' +
    '<g class="kn-hn" stroke-linecap="round" stroke-linejoin="round"><path d="M35.4 25.4 C31.6 20.4 25.6 14 19.6 10.2 C18 9.3 16.8 11 18 12.4 C22.2 17.4 27.4 23.6 30.8 29 Z" fill="#a3a072" stroke="#3f4030" stroke-width=".8"/>' +
    '<path d="M22.2 15 l1.6 3.2 M25.3 18.3 l1.6 3.2 M28.4 21.6 l1.5 3.1" fill="none" stroke="#5c5c43" stroke-width=".9"/>' +
    '<path d="M18.5 11.4 L22.5 34.6 L27.4 35.6" fill="none" stroke="#4f503a" stroke-width="1.8"/><path d="M19.7 17.2 l1.5 -.8 M20.5 22.2 l1.5 -.8 M21.3 27.2 l1.5 -.8" fill="none" stroke="#4f503a" stroke-width=".8"/></g></svg>';
  // Світлячок: зверху, голова вгору. Надкрила темні (шавлія до пуеру), щиток настій, черевце світиться (молоко із золотом)
  let gid = 0;
  const svitl = () => { const g = 'svG' + (++gid); return '<span class="sv-halo"></span><svg viewBox="0 0 28 36" aria-hidden="true" focusable="false"><defs><radialGradient id="' + g + '" cx=".5" cy=".42" r=".6">' +
    '<stop offset="0" stop-color="#fffaf0"/><stop offset=".45" stop-color="#f6e6b0"/><stop offset="1" stop-color="#d9b45e"/></radialGradient></defs>' +
    '<g fill="none" stroke="#3a3226" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14 L5.4 11.6 L3.6 13.4 M9.8 18 L4.6 18.6 L3.4 21 M10.4 21.6 L6.6 24.8 L6.8 27.4 M18 14 L22.6 11.6 L24.4 13.4 M18.2 18 L23.4 18.6 L24.6 21 M17.6 21.6 L21.4 24.8 L21.2 27.4"/>' +
    '<path d="M12.8 5.2 C11.4 3 9.8 2 7.6 1.6 M15.2 5.2 C16.6 3 18.2 2 20.4 1.6"/></g>' +
    '<ellipse class="sv-core" cx="14" cy="27.4" rx="5" ry="6.6" fill="url(#' + g + ')"/>' +
    '<path d="M13.6 11.4 C10.6 11.6 8.6 13 8.6 15.6 L9.4 25.6 C10.4 27.2 12 27.6 13.2 27.2 Z" fill="#4a4232" stroke="#8a7d5c" stroke-width=".7"/>' +
    '<path d="M14.4 11.4 C17.4 11.6 19.4 13 19.4 15.6 L18.6 25.6 C17.6 27.2 16 27.6 14.8 27.2 Z" fill="#4a4232" stroke="#8a7d5c" stroke-width=".7"/>' +
    '<path d="M9 10.6 C9.6 6.8 18.4 6.8 19 10.6 C17.2 12.8 10.8 12.8 9 10.6 Z" fill="#d6ae72" stroke="#8a6a3c" stroke-width=".6"/><ellipse cx="14" cy="9.8" rx="2.2" ry="1.4" fill="#6b4f2e"/>' +
    '<circle cx="14" cy="6" r="2" fill="#3a3226"/></svg>'; };

  const S = { roots: [], konyky: [], svitl: [], night: H.classList.contains('nich') };
  const num = v => parseFloat(v) || 0;
  // Листок → довжина й точка кріплення (з розміру й transform-origin картинки, як їх ставить lystia.js)
  function leafInfo(it) {
    const el = it.el; if (!el || el.tagName !== 'IMG' || typeof it.a0 !== 'number') return null;
    const [ax, ay] = (el.style.transformOrigin || '0 0').split(' ').map(num), h = num(el.style.height);
    return { el, a0: it.a0, ax, ay, L: Math.max(10, (h - 8) / 1.13), dx: -Math.sin(it.a0), dy: Math.cos(it.a0), it };
  }
  // Шар-«вершник»: той самий прямокутник і точка повороту, що в листка; комаха — на частці f довжини листка
  function ride(info, kind, f, size) {
    const r = document.createElement('div'); r.className = 'kmh kmh-' + kind; r.setAttribute('aria-hidden', 'true');
    const st = info.el.style, k = kind === 'konyk';
    r.style.cssText = `left:${st.left};top:${st.top};width:${st.width};height:${st.height};transform-origin:${st.transformOrigin};transform:${st.transform}`;
    const inn = document.createElement('div'); inn.className = 'kmh-in';
    const w = k ? size : size * 28 / 36, hh = k ? size * 40 / 64 : size;
    // коник стоїть рівно (поворот листка знято, лишається лише гойдання) і дивиться туди, куди кінчик листка;
    // світлячок лежить уздовж листка головою до кінчика
    inn.style.cssText = `width:${w.toFixed(1)}px;height:${hh.toFixed(1)}px;left:${(info.ax - w / 2).toFixed(1)}px;top:${(info.ay + f * info.L - hh * (k ? 0.9 : 0.5)).toFixed(1)}px;` +
      (k ? `transform:rotate(${(-info.a0).toFixed(4)}rad) scaleX(${info.dx < 0 ? -1 : 1})` : 'transform-origin:50% 50%;transform:rotate(180deg)');
    inn.innerHTML = k ? KONYK : svitl();
    r.append(inn); info.el.parentNode.append(r);
    let hopT = 0;
    const mo = new MutationObserver(() => {
      r.style.transform = info.el.style.transform;
      if (!k || RM) return;
      const m = /rotate\((-?[\d.]+)rad\)/.exec(info.el.style.transform); if (!m) return;
      const a = num(m[1]) - info.a0, now = performance.now();
      if (Math.abs(a) > 0.12 && now - hopT > 2200) { hopT = now; r.classList.remove('hop'); void r.offsetWidth; r.classList.add('hop'); } // зачепили листок — підстрибує
    });
    mo.observe(info.el, { attributes: true, attributeFilter: ['style'] });
    return { el: r, mo, leaf: info.el, side: !!info.side };
  }
  const drop = r => { r.mo.disconnect(); r.el.remove(); };
  // Листки біля колеса, у яких кінчик за краєм колеса (його видно); на «Вінілі» не правий верхній кут — там головка
  function wheelLeaves(g) {
    const R = g.W / 2, vinyl = document.getElementById('wheelBox')?.dataset.styl === 'plativka', out = [];
    for (const it of g.springs) {
      const i = leafInfo(it); if (!i || i.L < 28) continue;
      const tx = it.cx + i.dx * i.L * 0.17, ty = it.cy + i.dy * i.L * 0.17; // точка на 0,72 довжини від черешка
      const deg = (Math.atan2(ty - R, tx - R) * 180 / Math.PI + 360) % 360;
      if (Math.hypot(tx - R, ty - R) < R * 1.04 || (vinyl && deg > 270)) continue;
      out.push(Object.assign(i, { deg }));
    }
    return out;
  }
  function branchLeaves(g, top) { return g.springs.filter(it => it.bo && (!top || it.bo.pos === 'top')).map(leafInfo).filter(i => i && i.L >= 30).map(i => Object.assign(i, { side: true })); }
  // Гілки лежать під вмістом сторінки: комаха там, де над нею текст чи картка, ховається (текст має читатися без тіні)
  function inky(el) {
    if (!el || el === document.documentElement || el === document.body) return false;
    if (/^(IMG|svg|SVG|CANVAS|IFRAME|INPUT|TEXTAREA|SELECT|BUTTON|VIDEO|PICTURE|LABEL|A)$/.test(el.tagName)) return true;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    const cs = getComputedStyle(el);
    if (cs.backgroundImage !== 'none' || (cs.borderTopStyle !== 'none' && parseFloat(cs.borderTopWidth) > 0)) return true;
    const m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor); if (!m) return false;
    const a = m[1].split(','); return a.length < 4 || parseFloat(a[3]) > 0;
  }
  function covered(r) {
    const rc = r.el.querySelector('.kmh-in').getBoundingClientRect(), g = r.el.classList.contains('kmh-svitl') ? 10 : 2;
    for (const [fx, fy] of [[0.5, 0.5], [0.12, 0.15], [0.88, 0.15], [0.12, 0.88], [0.88, 0.88]]) {
      const x = rc.left - g + (rc.width + 2 * g) * fx, y = rc.top - g + (rc.height + 2 * g) * fy;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      if (document.elementsFromPoint(x, y).some(inky)) return true;
    }
    return false;
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const center = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const svSize = i => Math.max(24, Math.min(32, i.L * (i.side ? 0.34 : 0.28)));
  // Світло цілком у межах шару листя (.lys-clip біля колеса, екран для гілок) — інакше ореол обрізався рівним краєм (Юрій 19.12, 20:16).
  // Видиме світло — до 68 % ореолу; під музику ореол більшає на 25 %.
  function haloFits(r) {
    const inn = r.el.querySelector('.kmh-in'), h = r.el.querySelector('.sv-halo'); if (!h) return true;
    const [cx, cy] = center(h), R = parseFloat(inn.style.width) * 4.2 / 2 * 0.68 * 1.25;
    const layer = r.el.closest('.lys-clip, .lys-boky'), box = layer.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const across = cx - R >= Math.max(box.left, 0) && cx + R <= Math.min(box.right, vw);
    // гілки з боків сторінка зсуває вгору-вниз (щоб не заходили на колесо), тож для них важать лише краї екрана ліворуч і праворуч
    return layer.classList.contains('lys-boky') ? across : across && cy - R >= box.top && cy + R <= box.bottom;
  }
  // Три світлячки: один на правій гілці — на листку біля квітки чаю (Юрій 19.12, 20:16: «одного посадити на гілку справа, там, де
  // світло»), один — на випадковому листку біля колеса (20:38: «навколо колеса смаку завжди має бути один світлячок»), третій — на
  // випадковому листку гілок. Листки не повторюються, світлячки не впритул один до одного.
  function placeSvitl() {
    for (const r of S.svitl) drop(r); S.svitl = [];
    const G = window.__lystia && window.__lystia.G; if (!G) return;
    const kolo = G.find(g => g.name === 'kolo'), boky = G.find(g => g.name === 'boky'), taken = [];
    if (boky) {
      const right = boky.springs.filter(it => it.bo && it.bo.pos === 'bottom' && it.el && it.el.tagName === 'IMG');
      const flower = right.find(it => it.el.style.width === it.el.style.height); // квітка — єдиний квадратний малюнок на гілці
      const fc = flower ? center(flower.el) : null;
      const pool = right.filter(it => it !== flower).map(leafInfo).filter(i => i && i.L >= 24).map(i => Object.assign(i, { side: true }));
      if (fc) pool.sort((a, b) => { const p = center(a.el), q = center(b.el); return Math.hypot(p[0] - fc[0], p[1] - fc[1]) - Math.hypot(q[0] - fc[0], q[1] - fc[1]); });
      // найближчий до квітки листок, де світло ціле й над світлячком немає тексту чи картки; якщо такого зараз немає — найближчий
      // із цілим світлом (сховається, поки його закриває вміст, і з'явиться, щойно місце звільниться)
      let pick = null, spare = null;
      for (const i of pool) {
        const r = ride(i, 'svitl', 0.58, svSize(i));
        if (!haloFits(r)) { drop(r); continue; }
        if (!covered(r)) { pick = r; break; }
        if (!spare) spare = r; else drop(r);
      }
      if (pick && spare) drop(spare);
      const got = pick || spare;
      if (got) { S.svitl.push(got); taken.push(center(got.el.querySelector('.kmh-in'))); }
    }
    const near = c => taken.some(t => Math.hypot(t[0] - c[0], t[1] - c[1]) < 70);
    if (kolo) for (const i of shuffle(wheelLeaves(kolo))) { // рівно один біля колеса
      const r = ride(i, 'svitl', 0.7, svSize(i)), c = center(r.el.querySelector('.kmh-in'));
      if (!haloFits(r) || near(c)) { drop(r); continue; }
      S.svitl.push(r); taken.push(c); break;
    }
    if (boky) { // третій — на випадковому листку гілок: де світло ціле й над ним зараз немає вмісту, а як такого немає — де світло ціле
      const used = new Set(S.svitl.map(r => r.leaf));
      let pick = null, spare = null;
      for (const i of shuffle(branchLeaves(boky, false).filter(i => !used.has(i.el) && i.el.style.width !== i.el.style.height))) {
        const r = ride(i, 'svitl', 0.58, svSize(i)), c = center(r.el.querySelector('.kmh-in'));
        if (!haloFits(r) || near(c)) { drop(r); continue; }
        if (!covered(r)) { pick = r; break; }
        if (!spare) spare = r; else drop(r);
      }
      if (pick && spare) drop(spare);
      const got = pick || spare;
      if (got) { S.svitl.push(got); taken.push(center(got.el.querySelector('.kmh-in'))); }
    }
  }
  function placeKonyky() {
    for (const r of S.konyky) drop(r); S.konyky = [];
    const G = window.__lystia && window.__lystia.G; if (!G) return;
    const boky = G.find(g => g.name === 'boky');
    if (boky) { // ліва гілка (коника біля колеса Юрій 19.12, 20:16 попросив прибрати): великий і якомога горизонтальніший листок, ближче до краю екрана (там його менше закриває вміст)
      let best = null, bs = -1;
      for (const i of branchLeaves(boky, true)) { const sc = i.L * i.dx * i.dx / (1 + Math.max(0, i.it.cx) / 400); if (sc > bs) { bs = sc; best = i; } }
      if (best) S.konyky.push(ride(best, 'konyk', 0.55, Math.max(40, Math.min(56, best.L * 0.72))));
    }
  }
  function vet() {
    for (const r of (S.night ? S.svitl : S.konyky)) {
      if (!r.side || !r.el.isConnected) continue;
      r.el.classList.toggle('skryto', covered(r));
    }
  }
  // Листя перебудовується (розмір вікна, вид чаю, стиль колеса) — комахи сідають знову
  function check() {
    const G = window.__lystia && window.__lystia.G; if (!G) return;
    const roots = G.map(g => g.root), changed = roots.length !== S.roots.length || roots.some((r, i) => r !== S.roots[i]);
    const lost = [...S.konyky, ...S.svitl].some(r => !r.leaf.isConnected);
    if (changed || lost) { S.roots = roots; placeKonyky(); if (S.night) placeSvitl(); }
  }
  setInterval(() => { if (!document.hidden) { check(); vet(); } }, 400);
  let vt = 0; addEventListener('scroll', () => { if (!vt) vt = setTimeout(() => { vt = 0; vet(); }, 120); }, { passive: true });
  // Настала ніч — світлячки сідають на нові листки
  addEventListener('sensetea:nich', e => { S.night = !!(e.detail && e.detail.night); if (S.night) placeSvitl(); setTimeout(vet, 60); });
  // Музика: клас на <html>, щоб і комахи на гілках (вони не в колесі) знали, що грає, і темп удару
  const box = document.getElementById('wheelBox');
  const muz = () => {
    const on = !!box && box.classList.contains('is-playing');
    H.classList.toggle('muz-hraje', on);
    if (on) H.style.setProperty('--kmh-beat', (getComputedStyle(box).getPropertyValue('--pl-beat') || '').trim() || '.79s');
  };
  if (box) { new MutationObserver(muz).observe(box, { attributes: true, attributeFilter: ['class', 'style'] }); muz(); }
})();
