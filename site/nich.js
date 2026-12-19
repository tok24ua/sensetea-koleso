/* SenseTea — нічний режим сторінки «Колесо смаків» (Юрій 19.12, 18:25; вибір 19:48: тло «Пуер», глибокі тони колеса,
   перемикач під сонцем зі значком сонце/місяць). Чи зараз ніч, ще до малювання вирішує nich-rano.js (клас nich на <html>).
   Тут: кнопка «Ніч / День» під сонцем у шапці (саме сонце теж натискається), нічна шапка й кремова монета, колір рядка
   браузера, перемикання самостійно на світанку й смерканні та слідом за темою пристрою. Колесо слухає подію sensetea:nich і
   перемальовується саме. */
(() => {
  'use strict';
  const H = document.documentElement, K = window.__nichSky;
  if (!K) return;
  const $ = (s, r = document) => r.querySelector(s);
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const COIN = { den: 'sensetea-coin-stamp.svg', nich: 'moneta/sensetea-coin-svitlyi-nastii.svg' }; // готові файли, монету не перемальовуємо
  const SUN = { W: 1920, H: 1080, x: 1660.8, y: 140.4, r: 70.2 }; // сонце (уночі — місяць) у hero.svg і hero-nich.svg, конструктор фонів, зерно 1531
  // Значок сонце/місяць — власний малюнок (рішення Юрія 19.12, 19:48). Місяць — більший диск, із якого тінь вирізає серп;
  // сонце — менший диск і вісім променів. Перехід — лише transform і opacity.
  const ICON = '<svg class="nich-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><mask id="nichMask" maskUnits="userSpaceOnUse" x="-6" y="-6" width="36" height="36">' +
    '<rect x="-6" y="-6" width="36" height="36" fill="#fff"/><circle class="nich-ic-cut" cx="16" cy="8.5" r="6" fill="#000"/></mask></defs>' +
    '<circle class="nich-ic-core" cx="12" cy="12" r="5" fill="currentColor" mask="url(#nichMask)"/>' +
    '<g class="nich-ic-rays" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 1.4V3.8M12 20.2v2.4M1.4 12h2.4M20.2 12h2.4M4.5 4.5l1.7 1.7M19.5 4.5l-1.7 1.7M4.5 19.5l1.7-1.7M19.5 19.5l-1.7-1.7"/></g></svg>';
  const S = { night: H.classList.contains('nich'), until: 0 };
  let B = null;

  function hero() {
    const img = $('.hero .scene'), src = $('.hero picture source'), coin = $('.hero .coin');
    const base = S.night ? 'hero-nich' : 'hero', done = () => H.classList.remove('nich-wait');
    if (src && src.getAttribute('srcset') !== base + '-bez-rukhu.svg') src.setAttribute('srcset', base + '-bez-rukhu.svg');
    if (img && img.getAttribute('src') !== base + '.svg') { img.addEventListener('load', done, { once: true }); setTimeout(done, 1500); img.setAttribute('src', base + '.svg'); } else done();
    if (coin && coin.getAttribute('src') !== (S.night ? COIN.nich : COIN.den)) coin.setAttribute('src', S.night ? COIN.nich : COIN.den);
    const m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', S.night ? '#2B1D16' : '#F3EBDD');
  }
  // Кнопка під сонцем; на комп'ютері шапка низька — тоді праворуч від сонця (там лише небо), інакше ліворуч. Кнопка не лягає
  // на рядки напису й пояснення, на монету й сонце (перевірка 19.12: на планшеті й телефоні лежачи вона закривала кінець
  // пояснення): спершу — під сонцем, нижче за рядок тексту, якщо він там; потім праворуч і ліворуч від сонця; потім правий
  // нижній кут шапки. Чистого місця немає — під сонцем, як раніше.
  function busy(cx, cy, rs) {
    const hr = B.hero.getBoundingClientRect(), out = [{ l: cx - rs, t: cy - rs, r: cx + rs, b: cy + rs }];
    for (const el of B.hero.querySelectorAll('.hero-in p, .coin')) {
      if (el.tagName === 'IMG') { const r = el.getBoundingClientRect(); out.push({ l: r.left - hr.left, t: r.top - hr.top, r: r.right - hr.left, b: r.bottom - hr.top }); continue; }
      const rg = document.createRange(); rg.selectNodeContents(el);
      for (const r of rg.getClientRects()) if (r.width) out.push({ l: r.left - hr.left - 6, t: r.top - hr.top - 3, r: r.right - hr.left + 6, b: r.bottom - hr.top + 3 });
    }
    return out;
  }
  function place() {
    if (!B) return;
    const w = B.hero.clientWidth, h = B.hero.clientHeight, s = Math.max(w / SUN.W, h / SUN.H), ox = w - SUN.W * s;
    const cx = ox + SUN.x * s, cy = SUN.y * s, rs = SUN.r * s, r = Math.max(22, rs * 1.1);
    B.sun.style.cssText = `left:${(cx - r).toFixed(1)}px;top:${(cy - r).toFixed(1)}px;width:${(2 * r).toFixed(1)}px;height:${(2 * r).toFixed(1)}px`;
    const bw = B.btn.offsetWidth || 80, bh = B.btn.offsetHeight || 32, mid = Math.max(8, Math.min(h - bh - 6, cy - bh / 2));
    const T = busy(cx, cy, rs), hits = (x, y) => T.filter(q => x < q.r && x + bw > q.l && y < q.b && y + bh > q.t);
    const fit = (x, y) => x >= 10 && x + bw <= w - 10 && y >= 6 && y + bh <= h - 6;
    const ux = Math.min(w - 10 - bw, Math.max(10, cx - bw / 2));
    let uy = cy + rs + 8;
    for (let k = 0, q; k < 4 && (q = hits(ux, uy)).length; k++) uy = Math.max(...q.map(o => o.b)) + 2;
    const pos = [[ux, uy], [cx + rs + 12, mid], [cx - rs - 12 - bw, mid], [w - 10 - bw, h - bh - 6]].find(([x, y]) => fit(x, y) && !hits(x, y).length)
      || [ux, Math.min(cy + rs + 8, h - bh - 6)];
    B.btn.style.left = pos[0].toFixed(1) + 'px'; B.btn.style.top = pos[1].toFixed(1) + 'px';
  }
  function paint() {
    if (!B) return;
    B.t.textContent = S.night ? 'День' : 'Ніч';
    B.sr.textContent = S.night ? ' — увімкнути денний вигляд' : ' — увімкнути нічний вигляд';
    place();
  }
  function apply(anim) {
    if (anim && !RM.matches) { H.classList.add('nich-anim'); clearTimeout(apply.t); apply.t = setTimeout(() => H.classList.remove('nich-anim'), 700); }
    H.classList.toggle('nich', S.night);
    hero(); paint();
    dispatchEvent(new CustomEvent('sensetea:nich', { detail: { night: S.night } }));
  }
  function sync() { const d = K.decide(); S.night = d.night; S.until = d.until; }
  // Сама зміна на світанку й смерканні: таймер до наступної зміни (не довше 6 год) і перевірка, коли вкладку відкривають знову
  function schedule() {
    clearTimeout(schedule.t);
    const ms = Math.max(1000, Math.min(S.until - Date.now() + 500, 6 * 3600e3));
    schedule.t = setTimeout(recheck, ms);
  }
  function recheck() { const was = S.night; sync(); if (S.night !== was) apply(true); schedule(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recheck(); });
  // Пристрій змінив тему (людина сама чи телефон увечері) — сторінка одразу йде слідом; ручний вибір на сторінці скасовано (decide)
  if (K.dm) { if (K.dm.addEventListener) K.dm.addEventListener('change', recheck); else if (K.dm.addListener) K.dm.addListener(recheck); }
  function flip() { K.choose(!S.night); sync(); apply(true); schedule(); }

  const hr = $('.hero');
  if (hr) {
    const sun = document.createElement('span'); sun.className = 'nich-sun'; sun.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'nich-btn';
    btn.innerHTML = ICON + '<span class="nich-t"></span><span class="sr"></span>';
    hr.append(sun, btn);
    B = { hero: hr, sun, btn, t: $('.nich-t', btn), sr: $('.sr', btn) };
    sun.addEventListener('click', flip); btn.addEventListener('click', flip);
    new ResizeObserver(place).observe(hr);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place); // шрифти змінюють перенесення рядків напису
  }
  sync(); apply(false); schedule();
})();
