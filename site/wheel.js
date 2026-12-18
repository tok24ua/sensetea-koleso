/* SenseTea — колесо смаків. Чистий JavaScript без бібліотек.
   Дані: cards.json (словник колеса) і JSON аркуша «Вітрина» з Apps Script (Vitryna.gs). */
(() => {
  'use strict';

  /* ================= Налаштування ================= */
  const CONFIG = {
    // JSON «Вітрини». Vitryna.gs віддає {updated, count, teas: [...]}
    dataUrl: 'https://script.google.com/macros/s/AKfycbx32llx6gvVcslHRBC4eO6tRzT932-WUX4HH-yCjgGH6Wy2l57pppLW97ziCKdOwlCR/exec', // @data-url
    // Куди йде «Замовити»: Telegram людини або бота, напр. 'https://t.me/username'.
    // Поки порожньо, кнопка відкриває посилання для питань і копіює текст замовлення.
    orderTelegram: '', // @order-telegram
    // «Написати в Telegram» у підвалі й у повідомленні про помилку
    questionsTelegram: 'https://t.me/senseTea', // @questions-telegram
    cardsUrl: 'cards.json',
    // Смаки з cards.json → draftTastes, поки в аркуші «Колесо» порожня колонка D. Смаки з таблиці мають перевагу.
    useDraftTastes: true,
    cacheMinutes: 5,
    brewGrams: 5,
    // Фасування, вибране у відкритій картці чаю, поки покупець не вибрав інше (якщо в чаю таке є)
    defaultGrams: 50,
    demoNote: '', // @demo-note
    // Монета в центрі колеса: пласка дяньхунова з гаслом, як печатка (вибір Олега 18.12, варіант В).
    // Об'ємна без гасла: 'koleso-moneta.webp'
    hubCoin: 'koleso-moneta-plaska.svg',
    // Фото чаїв: список у foto/foto.json (див. foto/README.md)
    fotoUrl: 'foto/foto.json',
    // Описи чаїв для картки: opysy.json (артикул або код серії → текст). Опис із таблиці (поле description) має перевагу.
    opysyUrl: 'opysy.json'
  };

  /* ================= Дрібниці ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const plural = (n, one, few, many) => {
    const a = Math.abs(n) % 10, b = Math.abs(n) % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  };
  const teasWord = n => plural(n, 'чай', 'чаї', 'чаїв');
  const notesWord = n => plural(n, 'нота', 'ноти', 'нот');
  const num1 = v => { const r = Math.round(v * 10) / 10; return String(r).replace('.', ','); };

  const TINTS = [ // [сектор, нота] — насиченіші тони настою (вибір Юрія 18.12): ті самі відтінки, що були, трохи густіші
    ['#ddad98', '#e7c7b7'], ['#d9b98c', '#e5cfb0'], ['#d2a878', '#ddc099'], ['#cfae6e', '#ddc899'],
    ['#e0cda2', '#e9dabc'], ['#d3a488', '#dcb59c'], ['#d2a979', '#dfc29e'], ['#d9c08c', '#e4d3af'],
    ['#d8a58c', '#e0b8a3'], ['#bfae9c', '#d0c0af'], ['#abb38f', '#c7cdb1'], ['#bec7a2', '#d4dac0']
  ];
  // Стилі колеса — перемикач «Стиль колеса» під колесом (запит Юрія 18.12, щоб порівняти й вибрати):
  // akvarel — акварельна фактура з тонами TINTS (як було); obiem — як на картинці Юрія: густіші кольори палітри
  // (дяньхун, золото, шавлія, настій), м'який об'єм кожного сектора, темний обідок дяньхуну з тінню, кремові просвіти й
  // кільце довкола монети; zmish — акварельна фактура з проміжними тонами плюс той самий об'єм і обідок.
  // Тони obiem темніші за TINTS, але puer на них — від 5,8 : 1 (на краю сектора, де об'єм притемнює, — від 4,6 : 1).
  const VOL = ['#df9787', '#d8866c', '#d99a63', '#dcaa50', '#e4c48e', '#c79176', '#d4a670', '#dbb66d', '#d38a62', '#c0a086', '#a6ae80', '#b6c18c'];
  const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const STYLES = {
    akvarel: { tints: TINTS, tex: true, vol: 0, rim: false, disp: false },
    obiem: { tints: VOL.map(c => [c, mixHex(c, '#fbf6ec', 0.35)]), tex: false, vol: 1, rim: true, disp: true },
    zmish: { tints: TINTS.map((t, i) => [mixHex(t[0], VOL[i], 0.5), mixHex(t[1], mixHex(VOL[i], '#fbf6ec', 0.35), 0.5)]), tex: true, vol: 0.5, rim: true, disp: true },
    // Платівка (Юрій 18.12): кольоровий вініл — ті самі проміжні тони, доріжки-канавки з проміжками між «треками», відблиск, що
    // стоїть на місці, поки платівка крутиться, тонкий край і монета як наліпка платівки. Під перемикачем з'являється плеєр.
    plativka: { tints: TINTS.map((t, i) => [mixHex(t[0], VOL[i], 0.5), mixHex(t[1], mixHex(VOL[i], '#fbf6ec', 0.35), 0.5)]), tex: false, vol: 0.35, rim: true, disp: true, vinyl: true }
  };
  // disp: підписи на колі — Philosopher 700 і більші (як на картинці; Олег 18.12: «літери в середині колеса збільшити,
  // зробити об'ємними»), з легким тисненням (світла тінь під літерами, wheel.css). Числа лишаються Onest.
  const DISP_FONT = 'Philosopher, "Trebuchet MS", sans-serif';
  const STYL_KEY = 'sensetea-styl-kolesa';
  let STYL = 'akvarel';
  const TYPE_DOTS = { shu: '#7b5132', shen: '#6e6a3e', red: '#8c3b24', ulun: '#5e8f86', white: '#e6dcc8', green: '#879c5c', yellow: '#ddb54e', kheicha: '#2b1d16' };

  /* ================= Модель і стан ================= */
  const M = { foto: { teas: {}, demo: [] }, opys: {}, cards: new Map(), sectors: [], sectorByKey: new Map(), palate: [], states: [], stateByKey: new Map(), stateByWord: new Map(), draft: {}, teas: [], loaded: false, failed: false };
  // Види чаю для фільтра. Вид береться з колонки «Категорія» («Довідник»); невідома категорія стає окремим видом зі своєю назвою.
  const TYPE_ORDER = ['shu', 'shen', 'red', 'ulun', 'white', 'green', 'yellow', 'kheicha'];
  const TYPE_NAMES = { shu: 'Шу пуер', shen: 'Шен пуер', red: 'Червоний', ulun: 'Улун', white: 'Білий', green: 'Зелений', yellow: 'Жовтий', kheicha: 'Хей ча' };
  const typeName = k => TYPE_NAMES[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : 'Інші');
  const S = { stan: null, types: [], gaba: false, mode: 'simple', sel: [], panel: null, open: null, packs: {}, foto: {}, found: null, gone: null, chaiURL: null, listOpen: false, rows: [], counts: new Map() };

  const isSector = k => M.sectorByKey.has(k);
  const nameOf = k => (isSector(k) ? M.sectorByKey.get(k).name : (M.cards.get(k) || {}).name || k);

  function setupModel(d) {
    (d.states || []).forEach(s => {
      M.states.push(s); M.stateByKey.set(s.key, s);
      M.stateByWord.set(s.key, s.key); M.stateByWord.set(s.name.toLowerCase(), s.key);
      (s.aliases || []).forEach(a => M.stateByWord.set(String(a).toLowerCase(), s.key));
    });
    M.sectors = (d.sectors || []).slice().sort((a, b) => a.order - b.order)
      .map((s, i) => Object.assign({}, s, { i, notes: [] }));
    M.sectors.forEach(s => M.sectorByKey.set(s.key, s));
    (d.cards || []).forEach(c => {
      const key = c.id.toLowerCase();
      const card = Object.assign({}, c, { key });
      M.cards.set(key, card);
      if (c.kind === 'aroma' && M.sectorByKey.has(c.sector)) M.sectorByKey.get(c.sector).notes.push(key);
    });
    M.palate = (d.palate || []).map(p => Object.assign({}, p, { ids: (d.cards || []).filter(c => c.kind === p.kind).map(c => c.id.toLowerCase()) }));
    M.draft = d.draftTastes || {};
  }

  function typeOf(cat) {
    const c = cat.toLowerCase();
    if (c.includes('шу')) return 'shu';
    if (c.includes('шен')) return 'shen';
    if (c.includes('червон')) return 'red';
    if (c.includes('улун')) return 'ulun';
    if (c.includes('біл')) return 'white';
    if (c.includes('зелен')) return 'green';
    if (c.includes('жовт')) return 'yellow';
    if (c.includes('хей')) return 'kheicha';
    return c.replace(/\s*чай\s*/g, ' ').replace(/[,&=?#]/g, ' ').trim();
  }
  function stateByCategory(cat) {
    const c = cat.toLowerCase();
    for (const s of M.states) if ((s.categories || []).some(x => c.includes(x))) return s.key;
    return null;
  }
  // Запасна розкладка, поки в таблиці для чаю немає станів: стан, що пасує виду як другий (cards.json → states[].also),
  // позначці GABA (alsoGaba) чи витриманому чаю (alsoAged: види й скільки років). Стани з таблиці мають перевагу.
  function stateAlso(cat, gaba, year, not) {
    const c = cat.toLowerCase(), age = Number(year) > 0 ? new Date().getFullYear() - Number(year) : 0;
    for (const s of M.states) {
      if (s.key === not) continue;
      if ((s.also || []).some(x => c.includes(x))) return s.key;
      if (s.alsoGaba && gaba) return s.key;
      if (s.alsoAged && age >= s.alsoAged.years && (s.alsoAged.categories || []).some(x => c.includes(x))) return s.key;
    }
    return null;
  }
  const toList = v => (Array.isArray(v) ? v : String(v || '').split(',')).map(x => String(x).trim().toLowerCase()).filter(Boolean);

  function normTea(t) {
    const category = String(t.category || '');
    const name = String(t.name || '');
    // GABA — позначка обробки, не вид: упізнається за словом GABA (або «габа») в назві чи категорії
    const gaba = /gaba|габа/i.test(name + ' ' + category);
    const own = toList(t.tastes);
    let ids = own.filter(id => M.cards.has(id));
    if (!own.length && CONFIG.useDraftTastes && M.draft[t.series]) ids = toList(M.draft[t.series]).filter(id => M.cards.has(id));
    ids = Array.from(new Set(ids));
    const st = toList(t.states).map(w => M.stateByWord.get(w)).filter(Boolean);
    const byCat = st.length ? null : stateByCategory(category);
    const main = st[0] || byCat || stateAlso(category, gaba, t.year, null);
    const extra = st.length ? (st.find(x => x !== main) || null) : stateAlso(category, gaba, t.year, main);
    const avail = Number(t.availableGrams) || 0;
    const byGrams = new Map();
    (t.packs || []).forEach(p => {
      const g = Number(p.grams), pr = Number(p.price);
      if (!(g > 0 && pr > 0) || (avail && g > avail)) return;
      if (!byGrams.has(g) || p.whole) byGrams.set(g, { grams: g, price: pr, whole: !!p.whole });
    });
    const packs = Array.from(byGrams.values()).sort((a, b) => a.grams - b.grams);
    const sectors = new Set();
    ids.forEach(id => { const c = M.cards.get(id); if (c.kind === 'aroma') sectors.add(c.sector); });
    return {
      sku: String(t.sku || ''), series: String(t.series || ''), category, type: typeOf(category),
      name, display: gaba ? (name.replace(/\s*\(\s*(?:gaba|габа)\s*\)/i, '').replace(/\s*\b(?:gaba)\b/i, '').trim() || name) : name, gaba,
      pinyin: String(t.pinyin || ''), year: t.year || '', description: String(t.description || '').trim(), availableGrams: avail, packs, minPrice: packs.length ? Math.min.apply(null, packs.map(p => p.price)) : 0,
      main, extra, expert: String(t.level || '').toLowerCase() === 'знавець',
      tastes: new Set(ids), order: ids, sectors
    };
  }

  /* ================= Підбір ================= */
  const teaHas = (t, k) => (isSector(k) ? t.sectors.has(k) : t.tastes.has(k));
  const byStan = t => !S.stan || t.main === S.stan || t.extra === S.stan;
  const byType = t => !S.types.length || S.types.includes(t.type);
  const byGaba = t => !S.gaba || t.gaba;
  const pool = () => M.teas.filter(t => byStan(t) && byType(t) && byGaba(t));

  function countMap(list) {
    const m = new Map();
    list.forEach(t => {
      t.tastes.forEach(id => m.set(id, (m.get(id) || 0) + 1));
      t.sectors.forEach(s => m.set(s, (m.get(s) || 0) + 1));
    });
    return m;
  }

  function computeRows(list) {
    const sel = S.sel, n = sel.length;
    let rows = list.map(t => ({ t, m: sel.reduce((a, k) => a + (teaHas(t, k) ? 1 : 0), 0) }));
    if (n) rows = rows.filter(r => r.m > 0);
    rows.sort((a, b) =>
      (n ? (b.m === n) - (a.m === n) : 0) ||
      (S.stan ? (a.t.main !== S.stan) - (b.t.main !== S.stan) : 0) ||
      (S.mode === 'simple' ? a.t.expert - b.t.expert : 0) ||
      b.t.availableGrams - a.t.availableGrams ||
      a.t.name.localeCompare(b.t.name, 'uk'));
    return rows;
  }

  /* ================= Колесо (SVG) ================= */
  const W = { size: 0, geo: null };
  let measureCtx = null;
  function textWidth(str, size, weight, family) {
    measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
    measureCtx.font = `${weight || 500} ${size}px ${family || 'Onest, system-ui, sans-serif'}`;
    return measureCtx.measureText(str).width;
  }
  const f2 = v => Math.round(v * 100) / 100;
  function pt(c, r, deg) { const a = (deg - 90) * Math.PI / 180; return [c + r * Math.cos(a), c + r * Math.sin(a)]; }
  function ringPath(c, r0, r1, a0, a1) {
    if (a1 - a0 >= 359.99) return ringPath(c, r0, r1, a0, a0 + 180) + ringPath(c, r0, r1, a0 + 180, a0 + 360);
    const big = a1 - a0 > 180 ? 1 : 0;
    const p = (r, a) => pt(c, r, a).map(f2).join(' ');
    return `M${p(r1, a0)}A${f2(r1)} ${f2(r1)} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${f2(r0)} ${f2(r0)} 0 ${big} 0 ${p(r0, a0)}Z`;
  }
  function splitTwo(name) {
    const w = name.split(' ');
    if (w.length < 2) return null;
    let best = null, score = Infinity;
    for (let i = 1; i < w.length; i++) {
      const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
      // однолітерний сполучник не лишаємо в кінці рядка: «Фрукти / і ягоди»
      const s = Math.abs(a.length - b.length) + (/^(і|й|та|з|в|у)$/i.test(w[i - 1]) ? 100 : 0);
      if (s < score) { score = s; best = [a, b]; }
    }
    return best;
  }
  function fitRadial(names, rA, rB, spanDeg, o) {
    const span = spanDeg * Math.PI / 180;
    const chord = r => 2 * r * Math.sin(Math.min(span, Math.PI) / 2);
    for (const name of names) {
      if (!name) continue;
      const variants = [[name]];
      if (o.multi) { const two = splitTwo(name); if (two) variants.push(two); }
      for (const fs of o.sizes) {
        const lh = Math.round(fs * 1.2);
        for (const lines of variants) {
          const w = Math.max.apply(null, lines.map(l => textWidth(l, fs, o.weight, o.family)));
          if (w > rB - rA) continue;
          const need = lines.length * lh + 2;
          let mid = (rA + rB) / 2;
          if (chord(mid - w / 2) < need) { mid = rB - w / 2; if (chord(mid - w / 2) < need) continue; }
          return { lines, fs, lh, mid };
        }
      }
    }
    return null;
  }
  // Один розмір для всіх підписів кільця: найбільший, за якого влазять усі (кожен — повною назвою, у два рядки чи короткою).
  // Кому не вистачає й найменшого розміру, той без підпису на колі (нота є в панелі сектора).
  function fitUniform(items, rA, rB, o) {
    for (const fs of o.sizes) {
      const fits = items.map(it => fitRadial(it.names, rA, rB, it.span, Object.assign({}, o, { sizes: [fs] })));
      if (fits.every(Boolean) || fs === o.sizes[o.sizes.length - 1]) return fits;
    }
    return items.map(() => null);
  }
  function labelSVG(c, theta, fit) {
    const [x, y] = pt(c, fit.mid, theta);
    const th = ((theta % 360) + 360) % 360;
    const rot = th < 180 ? th - 90 : th + 90;
    const n = fit.lines.length;
    const spans = fit.lines.map((l, i) => `<tspan x="0" y="${f2((i - (n - 1) / 2) * fit.lh + fit.fs * 0.36)}">${esc(l)}</tspan>`).join('');
    return `<text class="lbl" data-th="${f2(theta)}" data-x="${f2(x)}" data-y="${f2(y)}" transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(rot)})" text-anchor="middle" font-size="${fit.fs}">${spans}</text>`;
  }
  function countSVG(c, r, theta, fs) {
    const [x, y] = pt(c, r, theta);
    return `<text class="cnt" data-cx="${f2(x)}" data-cy="${f2(y)}" x="${f2(x)}" y="${f2(y + fs * 0.36)}" text-anchor="middle" font-size="${fs}"></text>`;
  }
  /* На колесі лише те, для чого є чай з урахуванням стану, і те, що вже вибрано. Порожніх (сірих) немає. */
  function shownKey(k) { return !M.loaded || (S.counts.get(k) || 0) > 0 || S.sel.includes(k); }
  function visibleLayout() {
    const sectors = M.sectors.map(s => ({ s, notes: s.notes.filter(shownKey) }))
      .filter(x => !M.loaded || x.notes.length || S.sel.includes(x.s.key));
    const palate = M.palate.map(g => ({ g, ids: g.ids.filter(shownKey) })).filter(x => x.ids.length);
    return { sectors, palate };
  }
  function layoutSig(v) {
    if (S.mode === 'simple') return 'simple#' + v.sectors.map(x => x.s.key).join('|');
    return 'expert#' + v.sectors.map(x => x.s.key + ':' + x.notes.join(',')).join('|') + '#' + v.palate.map(x => x.ids.join(',')).join('|');
  }
  function sectorAngles(v, minA) {
    const count = v.sectors.length;
    if (!count) return [];
    if (S.mode === 'simple') return v.sectors.map(() => 360 / count);
    minA = Math.min(minA, 360 / count);
    const n = v.sectors.map(x => Math.max(1, x.notes.length));
    const fixed = n.map(() => false);
    for (let k = 0; k < 20; k++) {
      const freeNotes = n.reduce((a, v, i) => a + (fixed[i] ? 0 : v), 0);
      const freeDeg = 360 - fixed.filter(Boolean).length * minA;
      const per = freeDeg / freeNotes;
      let changed = false;
      n.forEach((v, i) => { if (!fixed[i] && v * per < minA) { fixed[i] = true; changed = true; } });
      if (!changed) return n.map((v, i) => (fixed[i] ? minA : v * per));
    }
    return n.map(() => 360 / n.length);
  }

  function buildWheel(vIn) {
    const box = $('#wheelBox'), svg = $('#wheel');
    const size = Math.floor(Math.min(box.clientWidth || 320, 920));
    if (size < 200) return;
    const v = vIn || visibleLayout();
    W.size = size;
    // Стиль колеса: в об'ємних по краю — обідок (rimW) і місце для тіні, у акварельному — смуга для позначки вибору
    const st = STYLES[STYL];
    // Обідок тонкий (Юрій 18.12: «рамка дуже груба, зроби витонченішою»): 3–5 px, від секторів — кремовий просвіт 2 px
    // (у платівки канавки доходять до самого краю), зовні — місце для тіні 7 px.
    const rimW = st.rim ? Math.max(3, Math.min(5, Math.round(size * 0.007))) : 0;
    const rimGap = st.rim ? (st.vinyl ? 0 : 2) : 0;
    const c = size / 2, R = c - 2 - (st.rim ? rimGap + rimW + 7 : 7);
    const HG = st.rim ? 5 : 3; // від монети до секторів: просвіт 3 px (в об'ємних — кільце 2 px і просвіт 3 px)
    const expert = S.mode === 'expert';
    const wide = expert && size >= 640; // ноти підписані на колі лише там, де вони влазять у 14 px
    const fsC = size >= 640 ? 15 : 14; // числа чаїв на колі; менше 14 px не буває
    const g = expert
      ? (wide ? { hub: R * 0.17, inner: [R * 0.17 + HG, R * 0.55], outer: [R * 0.55 + 3, R], cz: Math.round(fsC * 1.6) }
              : { hub: R * 0.18, inner: [R * 0.18 + HG, R * 0.9], outer: [R * 0.9 + 3, R], cz: Math.round(fsC * 1.6) })
      : { hub: R * 0.25, inner: [R * 0.25 + HG, R], cz: fsC * 2 };
    g.fsC = fsC;
    // Позначка вибраного смаку — дуга по краю колеса над сектором (на обідку в об'ємних стилях)
    g.sel = st.rim ? { r: R + rimGap + rimW / 2, w: rimW } : { r: R + 4.5, w: 4 };
    g.c = c; g.R = R; g.wide = wide; W.geo = g;
    const ang = sectorAngles(v, wide ? 21 : 28);
    let a = ang.length ? -ang[0] / 2 : 0;
    // Вибраний смак — опуклий: від середини сектора світліє, до країв трохи темнішає (той самий колір, лише з об'ємом)
    const parts = ['<defs><radialGradient id="selGlow" cx="0.5" cy="0.5" r="0.62"><stop offset="0" stop-color="#fffaf0" stop-opacity="0.42"/>' +
      '<stop offset="0.45" stop-color="#fffaf0" stop-opacity="0.14"/><stop offset="0.75" stop-color="#743420" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#743420" stop-opacity="0.2"/></radialGradient></defs>'];
    if (st.rim) { // обідок: дяньхун, до краю темніший (dianhong-deep), по внутрішньому краю — світла лінія
      const r0 = R + rimGap, r1 = r0 + rimW;
      parts.push(`<defs><radialGradient id="rimG" gradientUnits="userSpaceOnUse" cx="${f2(c)}" cy="${f2(c)}" r="${f2(r1)}">` +
        `<stop offset="${f2(r0 / r1)}" stop-color="#9c4a31"/><stop offset="${f2((r0 + rimW * 0.45) / r1)}" stop-color="#8c3b24"/><stop offset="1" stop-color="#743420"/></radialGradient></defs>`,
        `<circle class="rim" cx="${f2(c)}" cy="${f2(c)}" r="${f2((r0 + r1) / 2)}" stroke="url(#rimG)" stroke-width="${rimW}"/>`,
        `<circle class="rim-hl" cx="${f2(c)}" cy="${f2(c)}" r="${f2(r0 + 0.6)}"/>`);
    }
    // Відблиск платівки: лежить у колесі під підписами, але повертається назад (spinApply) і тому стоїть на місці
    const shn = $('#wheelSheen');
    if (shn) {
      shn.hidden = !st.vinyl;
      shn.style.setProperty('--sh-in', f2(g.inner[0] / c * 100) + '%');
      shn.style.setProperty('--sh-out', f2(R / c * 100) + '%');
    }
    const sh = $('#wheelShade');
    if (sh) {
      sh.hidden = !st.rim;
      const rr = R + rimGap + rimW, pc = v0 => f2(v0 / size * 100) + '%';
      sh.style.left = sh.style.top = pc(c - rr); sh.style.width = sh.style.height = pc(rr * 2);
    }
    $('#wheelBox').dataset.styl = STYL;
    // Підписи на колі — від 14 px. Не влазить і коротка назва — підпису на колі немає, нота є в панелі сектора.
    const sizes = st.disp
      ? (size >= 640 ? [24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14] : size >= 520 ? [21, 20, 19, 18, 17, 16, 15, 14] : size >= 420 ? [18, 17, 16, 15, 14] : [17, 16, 15, 14])
      : (size >= 640 ? [19, 18, 17, 16, 15, 14] : size >= 520 ? [17, 16, 15, 14] : size >= 420 ? [15, 14] : [14]);
    const noteSizes = st.disp ? (size >= 700 ? [17, 16, 15, 14] : [15, 14]) : (size >= 700 ? [15, 14] : [14]);
    const lf = st.disp ? { weight: 700, family: DISP_FONT } : { weight: 600 };
    const fitsSec = fitUniform(v.sectors.map((x, i) => ({ names: [x.s.name, x.s.short], span: ang[i] })), g.inner[0] + 4, g.inner[1] - g.cz - 2, Object.assign({ sizes, multi: true }, lf));
    const fitsNote = wide ? fitUniform([].concat(...v.sectors.map((x, i) => x.notes.map(id => {
      const c0 = M.cards.get(id); return { names: [c0.name, c0.short], span: ang[i] / Math.max(1, x.notes.length) };
    }))), g.outer[0] + 5, g.outer[1] - fsC * 2, Object.assign({ sizes: noteSizes, multi: false }, lf)) : [];
    let noteN = 0;
    const texPaths = [];
    v.sectors.forEach((x, i) => {
      const s = x.s, notes = x.notes;
      const a0 = a, a1 = a + ang[i]; a = a1;
      const th = (a0 + a1) / 2;
      const [r0, r1] = g.inner;
      s.geo = { a0, a1, th };
      const fit = fitsSec[i];
      const role = `role="button" tabindex="-1" data-ring="sec" aria-describedby="hint-${s.key}"` + (expert ? ' aria-expanded="false"' : ' aria-pressed="false"');
      const pd = ringPath(c, r0, r1, a0, a1);
      const tn = st.tints[s.i % st.tints.length];
      texPaths.push([pd, tn[0]]);
      const [dx, dy] = pt(c, r1 - 6, th);
      const cp = 'cp-' + s.key;
      parts.push(`<g class="seg sec" data-key="${s.key}" ${role}><clipPath id="${cp}"><path d="${pd}"/></clipPath><path class="fill" d="${pd}" fill="${tn[0]}"/><path class="glow" d="${pd}"/>${fit ? labelSVG(c, th, fit) : ''}${countSVG(c, r1 - g.cz / 2 - (expert ? 2 : 0), th, fsC)}${expert ? `<circle class="pdot" cx="${f2(dx)}" cy="${f2(dy)}" r="3"/>` : ''}</g>`);
      if (expert) {
        const [q0, q1] = g.outer, step = (a1 - a0) / Math.max(1, notes.length);
        notes.forEach((id, j) => {
          const b0 = a0 + j * step, b1 = b0 + step, bt = (b0 + b1) / 2;
          const card = M.cards.get(id);
          card.geo = { a0: b0, a1: b1, th: bt };
          const npd = ringPath(c, q0, q1, b0, b1);
          texPaths.push([npd, tn[1]]);
          if (wide) {
            const nf = fitsNote[noteN++];
            const ncp = 'cp-n-' + j + '-' + s.key;
            parts.push(`<g class="seg note" data-key="${id}" role="button" tabindex="-1" data-ring="note" aria-pressed="false" aria-describedby="hint-${id}"><clipPath id="${ncp}"><path d="${npd}"/></clipPath><path class="fill" d="${npd}" fill="${tn[1]}"/><path class="glow" d="${npd}"/>${nf ? labelSVG(c, bt, nf) : ''}${countSVG(c, q1 - fsC, bt, fsC)}</g>`);
          } else {
            parts.push(`<g class="seg note tick" data-key="${id}" aria-hidden="true"><path class="fill" d="${npd}" fill="${tn[1]}"/></g>`);
          }
        });
      }
    });
    // Центр — монета SenseTea на весь кружок-папір: світла смуга до секторів = просвіт 3 px, як між кільцями.
    // Кружок і монета лежать над колесом окремо (#hubFix) і не крутяться разом із ним: лого не повертаємо.
    // Число чаїв — у заголовку списку.
    const hf = $('#hubFix');
    if (hf) {
      hf.style.width = hf.style.height = f2(g.hub * 2 / size * 100) + '%';
      const img = $('img', hf);
      if (img.getAttribute('src') !== CONFIG.hubCoin) img.setAttribute('src', CONFIG.hubCoin);
    }
    parts.push('<g class="sel-arcs" id="selArcs"></g><g class="ov"><g id="ovHl"></g><path class="ov-panel" id="ovPanel" d=""/><path class="ov-focus" id="ovFocus" d=""/><path class="ov-focus-in" id="ovFocusIn" d=""/></g>');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.innerHTML = parts.join('');
    ['sec', 'note'].forEach(ring => {
      const list = $$(`.seg[data-ring="${ring}"]`, svg);
      const first = list.find(x => S.sel.includes(x.dataset.key)) || list[0];
      if (first) first.setAttribute('tabindex', '0');
    });
    W.sig = layoutSig(v);
    W.secs = v.sectors.map(x => x.s);
    paintWheel();
    spinApply(true);
    texPaint(texPaths, size, st, { c, r0: g.inner[0], r1: R });
    askSize();
  }

  function segPath(g) { const p = g.querySelector('.fill'); return p ? p.getAttribute('d') : ''; }

  /* ================= Акварельна фактура колеса ================= */
  // Варіант «Обидві разом» із прототипу (вибір Юрія 18.12): м'яка заливка з хмарками й дрібне зерно; фарба густішає
  // до країв сегмента, по краю — тонка темніша лінія, між сегментами — просвіти паперу. Темніші місця — той самий колір
  // густіше (фарба лягла двічі), світліші — крізь фарбу просвічує папір.
  // SVG з фільтром один раз перетворюється на картинку на полотні під колесом (#wheelTex), і колесо крутить уже готову
  // картинку. Живого фільтра в колесі, що крутиться, не став: браузер перемальовує його шматками, і плями блимають.
  // Поки картинка не готова (або якщо браузер її не намалював), сегменти лишаються пласкими — тими самими тонами.
  const TEX = { wob: 1.4, clouds: [0.009, 0.40, 0.30], blooms: [0.04, 0.10], mott: [0.2, 0.26, 0.14], speck: [1.0, 0.18, 0.10], pool: [7, 0.42], rim: [1.1, 0.45], paper: 0.035, maxPx: 1100 };
  // 21 значення для feComponentTransfer: ламана через точки [x, y]
  const texTbl = pts => Array.from({ length: 21 }, (_, j) => {
    const x = j / 20; let y = pts[pts.length - 1][1];
    for (let q = 1; q < pts.length; q++) if (x <= pts[q][0]) { const [x0, y0] = pts[q - 1], [x1, y1] = pts[q]; y = y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1); break; }
    return Math.max(0, y).toFixed(3);
  }).join(' ');
  function texFilter(size) {
    const k = size / 600, v = TEX, P = [], dark = [], light = [];
    const noise = (res, fq, oct, seed) => P.push(`<feTurbulence type="fractalNoise" baseFrequency="${f2(fq / k * 1000) / 1000}" numOctaves="${oct}" seed="${seed}" result="${res}"/>`);
    // маска в альфі: з червоного каналу шуму ('R') або з прозорості ('A'), значення — за ламаною
    const mask = (src, res, ch, pts, list) => {
      const row = ch === 'A' ? '0 0 0 1 0' : '1 0 0 0 0';
      P.push(`<feColorMatrix in="${src}" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${row}" result="${res}c"/>`,
        `<feComponentTransfer in="${res}c" result="${res}"><feFuncA type="table" tableValues="${texTbl(pts)}"/></feComponentTransfer>`);
      list.push(res);
    };
    const sum = (list, tag) => { let d = list[0]; list.slice(1).forEach((m, j) => { P.push(`<feComposite in="${d}" in2="${m}" operator="arithmetic" k2="1" k3="1" result="${tag}${j}"/>`); d = tag + j; }); return d; };
    noise('nw', 0.03, 2, 7);
    P.push(`<feDisplacementMap in="SourceGraphic" in2="nw" scale="${f2(v.wob * k)}" xChannelSelector="R" yChannelSelector="G" result="shape"/>`);
    noise('nc', v.clouds[0], 4, 3);
    mask('nc', 'dc', 'R', [[0, 0], [0.46, 0], [0.7, v.clouds[1]], [1, v.clouds[1]]], dark);
    mask('nc', 'lc', 'R', [[0, v.clouds[2]], [0.28, v.clouds[2]], [0.44, 0], [1, 0]], light);
    noise('nm', v.mott[0], 3, 41);
    mask('nm', 'dm', 'R', [[0, 0], [0.46, 0], [0.76, v.mott[1]], [1, v.mott[1]]], dark);
    mask('nm', 'lm', 'R', [[0, v.mott[2]], [0.22, v.mott[2]], [0.45, 0], [1, 0]], light);
    noise('nb', v.blooms[0], 2, 23);
    mask('nb', 'db', 'R', [[0, 0], [0.52, 0], [0.68, v.blooms[1]], [1, v.blooms[1]]], dark);
    noise('ng', v.speck[0], 2, 9);
    mask('ng', 'dg', 'R', [[0, 0], [0.6, 0], [0.75, v.speck[1]], [1, v.speck[1]]], dark);
    mask('ng', 'lg', 'R', [[0, v.speck[2]], [0.27, v.speck[2]], [0.4, 0], [1, 0]], light);
    P.push(`<feGaussianBlur in="shape" stdDeviation="${f2(v.pool[0] * k)}" result="ba"/>`);
    mask('ba', 'dp', 'A', [[0, v.pool[1]], [0.5, v.pool[1] * 0.6], [0.85, v.pool[1] * 0.1], [1, 0]], dark);
    P.push(`<feMorphology in="shape" operator="erode" radius="${f2(v.rim[0] * k)}" result="er"/>`, '<feComposite in="shape" in2="er" operator="out" result="rb"/>',
      `<feGaussianBlur in="rb" stdDeviation="${f2(0.4 * k)}" result="rbb"/>`);
    mask('rbb', 'dr', 'A', [[0, 0], [1, v.rim[1]]], dark);
    const d = sum(dark, 'ds'), l = sum(light, 'ls');
    P.push('<feComposite in="shape" in2="shape" operator="arithmetic" k1="0.6" k2="0.4" result="pig"/>', // густа фарба: колір, помножений сам на себе
      `<feComposite in="${l}" in2="shape" operator="in" result="lcs"/>`, '<feFlood flood-color="#fbf6ec" result="pap"/>',
      '<feComposite in="pap" in2="lcs" operator="in" result="pa"/>', '<feComposite in="shape" in2="lcs" operator="out" result="pb"/>',
      '<feComposite in="pa" in2="pb" operator="arithmetic" k2="1" k3="1" result="lit"/>',
      `<feComposite in="pig" in2="${d}" operator="in" result="ga"/>`, `<feComposite in="lit" in2="${d}" operator="out" result="gb"/>`,
      '<feComposite in="ga" in2="gb" operator="arithmetic" k2="1" k3="1" result="dense"/>');
    noise('np', 0.11, 3, 17); // рельєф паперу: світло зверху зліва
    const t1 = texTbl([[0, 1 - v.paper * 2], [0.6, 1 - v.paper], [0.85, 1], [1, 1]]), t2 = texTbl([[0, 1 - v.paper * 2.2], [0.6, 1 - v.paper * 1.1], [0.85, 1], [1, 1]]);
    P.push('<feDiffuseLighting in="np" surfaceScale="1.2" diffuseConstant="1" lighting-color="#fff" result="lt"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting>',
      `<feComponentTransfer in="lt" result="ml"><feFuncR type="table" tableValues="${t1}"/><feFuncG type="table" tableValues="${t1}"/><feFuncB type="table" tableValues="${t2}"/><feFuncA type="discrete" tableValues="1"/></feComponentTransfer>`,
      '<feComposite in="dense" in2="ml" operator="arithmetic" k1="1" result="rel"/>', '<feComposite in="rel" in2="shape" operator="in"/>');
    return `<filter id="t" filterUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}" color-interpolation-filters="sRGB">${P.join('')}</filter>`;
  }
  // Об'єм для стилів obiem і zmish: кожен сектор — як подушечка. Біля країв сектора (і біля кремових просвітів) фарба
  // темнішає до dianhong-deep, у середині — легкий світлий відблиск. Сила k: 1 — obiem, 0,5 — zmish (там уже є акварель), 0,35 — платівка.
  // Об'єм симетричний (без напрямку світла), тож колесо може крутитися; тінь під колесом лежить окремо й не крутиться.
  function volFilter(size, k) {
    const b = f2(Math.max(4, size * 0.016));
    return `<filter id="v" filterUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}" color-interpolation-filters="sRGB">` +
      `<feGaussianBlur in="SourceAlpha" stdDeviation="${b}" result="b"/>` +
      `<feComponentTransfer in="b" result="ia"><feFuncA type="table" tableValues="${texTbl([[0, 0.3 * k], [0.5, 0.3 * k], [0.8, 0.07 * k], [0.95, 0], [1, 0]])}"/></feComponentTransfer>` +
      '<feFlood flood-color="#743420" result="dk"/><feComposite in="dk" in2="ia" operator="in" result="sh"/>' +
      `<feComponentTransfer in="b" result="ha"><feFuncA type="table" tableValues="${texTbl([[0, 0], [0.9, 0], [1, 0.22 * k]])}"/></feComponentTransfer>` +
      '<feFlood flood-color="#fffaf0" result="lt"/><feComposite in="lt" in2="ha" operator="in" result="hl"/>' +
      '<feMerge result="mg"><feMergeNode in="SourceGraphic"/><feMergeNode in="sh"/><feMergeNode in="hl"/></feMerge>' +
      '<feComposite in="mg" in2="SourceAlpha" operator="in"/></filter>';
  }
  let texJob = 0, texTimer = 0;
  // Канавки платівки: тонкі кола від монети до краю (темна лінія й світла поруч — рельєф), з трьома гладкими проміжками,
  // як між треками. Кола не залежать від повороту, тож платівка може крутитися.
  function grooves(geo, size) {
    const step = Math.max(2.2, size / 230), gaps = [0.34, 0.6, 0.83].map(f => geo.r0 + (geo.r1 - geo.r0) * f), rs = [];
    for (let r = geo.r0 + 4; r < geo.r1 - 1.5; r += step) if (!gaps.some(gp => Math.abs(r - gp) < step * 1.8)) rs.push(r);
    const ring = (dr) => rs.map(r => `<circle cx="${f2(geo.c)}" cy="${f2(geo.c)}" r="${f2(r + dr)}"/>`).join('');
    return `<g mask="url(#m)" fill="none"><g stroke="#743420" stroke-opacity="0.16" stroke-width="${f2(step * 0.4)}">${ring(0)}</g>` +
      `<g stroke="#fffaf0" stroke-opacity="0.2" stroke-width="${f2(step * 0.22)}">${ring(step * 0.45)}</g></g>`;
  }
  function texPaint(paths, size, st, geo) {
    const rot = $('#wheelRot'), cv = $('#wheelTex');
    if (!rot || !cv) return;
    const job = ++texJob;
    rot.classList.remove('tx'); // нова розкладка: стара картинка вже не пасує
    clearTimeout(texTimer);
    texTimer = setTimeout(() => {
      const W = Math.round(size * Math.min(Math.max(1, window.devicePixelRatio || 1), TEX.maxPx / size));
      const gap = f2(Math.max(3, size / 220) * (st.vinyl ? 0.8 : st.tex ? 1 : 1.4)); // в об'ємному кремові просвіти ширші, у платівки вужчі
      // просвіти між сегментами: у масці кожен сегмент білий із чорною обвідкою
      let body = `<g mask="url(#m)">${paths.map(p => `<path d="${p[0]}" fill="${p[1]}"/>`).join('')}</g>`;
      if (st.tex) body = `<g filter="url(#t)">${body}</g>`;
      if (st.vinyl) body += grooves(geo, size);
      if (st.vol) body = `<g filter="url(#v)">${body}</g>`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${size} ${size}"><defs>${st.tex ? texFilter(size) : ''}${st.vol ? volFilter(size, st.vol) : ''}` +
        `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}"><g fill="#fff" stroke="#000" stroke-width="${gap}">${paths.map(p => `<path d="${p[0]}"/>`).join('')}</g></mask></defs>` +
        `${body}</svg>`;
      const img = new Image();
      img.onload = () => {
        const put = src => {
          if (job !== texJob) return;
          try {
            cv.width = cv.height = W;
            cv.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, W, W); // програмне малювання: однаково на всіх відеокартах
            rot.classList.add('tx');
          } catch (e) { /* лишаються пласкі сегменти */ }
        };
        if (window.createImageBitmap) createImageBitmap(img).then(put, () => put(img)); else put(img);
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }, 60);
  }

  /* ================= Платівка: плеєр і мелодія ================= */
  // У стилі «Платівка» під перемикачем стилю з'являється плеєр. Мелодія «Вечірнє світло» — власна, у настрої європейського
  // кіно 60-х (Юрій 18.12 навів для настрою «Changing Light» гурту The Ironsides; саму пісню ставити не можна — вона під
  // авторським правом, вільної версії немає). Грає сам браузер (Web Audio): гітара з тремоло й віброфон, струнні, м'який бас,
  // щітки по барабанах, простір залу й тріск платівки. Акорди Am9 · Fmaj7 · Dm9 · E7, 16 тактів (≈ 50 с) по колу, друга
  // половина — відповідь першій. Файлів і чужої музики немає. Сама не вмикається — лише кнопкою «Грати». Перемкнув стиль
  // або сховав вкладку — пауза.
  const PL = { ctx: null, bus: null, master: null, echo: null, verb: null, noise: null, crackle: null, playing: false, timer: 0, t0: 0, i: 0, loop: 0, vol: 0.6 };
  const BEAT = 60 / 76, LOOP = 64;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const SONG = (() => {
    const ev = [];
    // [бас, акорд] на кожну пару тактів; останній такт — E7(b9) замість E7sus4
    const CH = [[45, [57, 60, 64, 67, 71]], [41, [53, 57, 60, 64, 71]], [38, [50, 53, 57, 60, 64]], [40, [52, 57, 59, 62]]];
    const E7 = [52, 56, 59, 62, 65];
    const A = [[0, 76, 1.5], [1.5, 74, .5], [2, 72, 1], [3, 71, .5], [3.5, 72, .5], [4, 69, 3], [7, 64, .5], [7.5, 69, .5],
      [8, 72, 1.5], [9.5, 71, .5], [10, 69, 1], [11, 67, .5], [11.5, 69, .5], [12, 76, 3], [15, 74, .5], [15.5, 72, .5],
      [16, 74, 1.5], [17.5, 76, .5], [18, 77, 1], [19, 76, .5], [19.5, 74, .5], [20, 69, 2], [22, 72, 1], [23, 74, 1],
      [24, 76, 1.5], [25.5, 74, .5], [26, 71, 2], [28, 68, 1], [29, 71, 1], [30, 74, 1], [31, 71, 1]];
    const B = [[0, 81, 1], [1, 79, .5], [1.5, 76, .5], [2, 79, 1.5], [3.5, 76, .5], [4, 74, 1], [5, 76, 1], [6, 72, 2],
      [8, 69, .5], [8.5, 72, .5], [9, 77, 1.5], [10.5, 76, .5], [11, 72, 1], [12, 71, 2], [14, 72, 1], [15, 76, 1],
      [16, 77, 1.5], [17.5, 76, .5], [18, 74, 1], [19, 72, 1], [20, 74, 1], [21, 69, 1], [22, 77, 2],
      [24, 76, 2], [26, 74, 1], [27, 71, 1], [28, 68, 1.5], [29.5, 71, .5], [30, 76, 2]];
    [A, B].forEach((mel, half) => {
      const o = half * 32;
      mel.forEach(([b, m, d], j) => ev.push({ b: o + b, k: 'g', m, d, v: 0.85 + (j % 3) * 0.06 }));
      for (let bar = 0; bar < 8; bar++) {
        const b0 = o + bar * 4, [bass, ch0] = CH[bar >> 1], ch = bar === 7 ? E7 : ch0;
        if (bar % 2 === 0 || bar === 7) ev.push({ b: b0, k: 'st', m: ch, d: bar === 6 ? 4 : bar === 7 ? 4 : 8, v: 1 });
        ev.push({ b: b0, k: 'b', m: bass, d: 1.6, v: 1 }, { b: b0 + 2, k: 'b', m: bass + 7, d: 0.9, v: 0.75 }, { b: b0 + 3, k: 'b', m: bass + 12, d: 0.9, v: 0.65 });
        ev.push({ b: b0, k: 'k', v: 1 }, { b: b0 + 2, k: 'k', v: 0.7 }, { b: b0 + 1, k: 's', v: 1 }, { b: b0 + 3, k: 's', v: 0.9 });
        for (let h = 0; h < 8; h++) ev.push({ b: b0 + h / 2, k: 'r', v: h % 2 ? 0.5 : 0.85 });
      }
    });
    return ev.sort((a, b) => a.b - b.b);
  })();
  function plEnv(g, t, peak, len, att) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (att || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  }
  function plOsc(type, f, t, end, dest, detune) {
    const o = PL.ctx.createOscillator();
    o.type = type; o.frequency.value = f;
    if (detune) o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(end);
    return o;
  }
  function plFilter(type, f, q) { const x = PL.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; }
  function plNoise(t, len, filt, peak, dest, att) {
    const src = PL.ctx.createBufferSource(), g = PL.ctx.createGain();
    src.buffer = PL.noise; src.connect(filt); filt.connect(g); g.connect(dest);
    plEnv(g, t, peak, len, att || 0.002); src.start(t, Math.random() * 0.5); src.stop(t + len + 0.02);
  }
  function plSend(node, dry, verb, echo) {
    const d = PL.ctx.createGain(); d.gain.value = dry; node.connect(d); d.connect(PL.bus);
    if (verb) { const r = PL.ctx.createGain(); r.gain.value = verb; node.connect(r); r.connect(PL.verb); }
    if (echo) { const e = PL.ctx.createGain(); e.gain.value = echo; node.connect(e); e.connect(PL.echo); }
  }
  function plPlay(e, t) {
    const c = PL.ctx;
    if (e.k === 'g') { // гітара з тремоло (як у старих фільмах) і тихий віброфон в унісон
      const f = mtof(e.m), len = Math.max(0.9, e.d * BEAT + 0.9);
      const lp = plFilter('lowpass', 2300, 1.2), env = c.createGain(), trem = c.createGain(), lfo = c.createOscillator(), dep = c.createGain();
      plOsc('sawtooth', f, t, t + len + 0.05, lp, -4); plOsc('triangle', f, t, t + len + 0.05, lp, 4);
      lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(1500, t + 0.5);
      lfo.frequency.value = 5.2; dep.gain.value = 0.32; lfo.connect(dep); dep.connect(trem.gain); trem.gain.value = 0.68;
      lfo.start(t); lfo.stop(t + len + 0.05);
      lp.connect(trem); trem.connect(env); plEnv(env, t, 0.1 * e.v, len, 0.01);
      plSend(env, 1, 0.5, 0.22);
      const vg = c.createGain(); plOsc('sine', f * 2, t, t + len + 0.05, vg); plEnv(vg, t, 0.03 * e.v, len * 1.2, 0.004);
      plSend(vg, 1, 0.6, 0);
    } else if (e.k === 'st') { // струнні: повільний наплив, два трохи розстроєні голоси на ноту
      const len = e.d * BEAT + 0.6, lp = plFilter('lowpass', 1500, 0.5), g = c.createGain();
      e.m.forEach(m => { plOsc('sawtooth', mtof(m), t, t + len + 0.1, lp, -7); plOsc('sawtooth', mtof(m), t, t + len + 0.1, lp, 7); });
      lp.connect(g);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012 * e.v, t + 0.9);
      g.gain.setValueAtTime(0.012 * e.v, t + len - 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      plSend(g, 1, 0.7, 0);
    } else if (e.k === 'b') {
      const len = e.d * BEAT + 0.2, lp = plFilter('lowpass', 600), g = c.createGain();
      plOsc('sine', mtof(e.m), t, t + len + 0.05, lp); plOsc('triangle', mtof(e.m), t, t + len + 0.05, lp);
      lp.connect(g); plEnv(g, t, 0.11 * e.v, len, 0.012); plSend(g, 1, 0.15, 0);
    } else if (e.k === 'k') {
      const g = c.createGain(), o = plOsc('sine', 95, t, t + 0.35, g);
      o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.14);
      plEnv(g, t, 0.2 * e.v, 0.3, 0.004); plSend(g, 1, 0.1, 0);
    } else if (e.k === 's') { // щітка по малому барабану
      const g = c.createGain(); g.connect(PL.bus);
      plNoise(t, 0.38, plFilter('bandpass', 2600, 0.6), 0.055 * e.v, g, 0.012);
    } else if (e.k === 'r') { // райд
      plNoise(t, 0.3, plFilter('highpass', 6500), 0.016 * e.v, PL.verb);
      plNoise(t, 0.22, plFilter('highpass', 6500), 0.022 * e.v, PL.bus);
    }
  }
  function plSched() {
    const ahead = PL.ctx.currentTime + 0.15;
    for (;;) {
      if (PL.i >= SONG.length) { PL.i = 0; PL.loop++; PL.t0 += LOOP * BEAT; }
      const e = SONG[PL.i];
      const sw = Math.abs((e.b % 1) - 0.5) < 1e-6 ? 0.06 : 0; // легкий свінг на слабких восьмих
      const t = PL.t0 + (e.b + sw) * BEAT;
      if (t > ahead) break;
      PL.i++;
      if (t < PL.ctx.currentTime - 0.05) continue;
      if (PL.loop === 0 && e.b < 8 && 'ksr'.includes(e.k)) continue; // перші два такти — без барабанів
      try { plPlay(e, t); } catch (err) { /* одна нота не зіграла — далі */ }
    }
  }
  function plInit() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const c = PL.ctx = new AC();
    PL.master = c.createGain(); PL.master.gain.value = 0.0001;
    const warm = plFilter('lowpass', 7200); // лоу-фай: трохи приглушені верхи
    PL.bus = c.createGain(); PL.bus.connect(warm); warm.connect(PL.master); PL.master.connect(c.destination);
    // Простір залу: згасаючий шум як відгук приміщення (≈ 2,6 с), стерео
    const ir = c.createBuffer(2, Math.round(c.sampleRate * 2.6), c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const dd = ir.getChannelData(ch); for (let j = 0; j < dd.length; j++) dd[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / dd.length, 3.2); }
    const conv = c.createConvolver(); conv.buffer = ir;
    PL.verb = c.createGain(); PL.verb.gain.value = 0.5; PL.verb.connect(conv); conv.connect(warm);
    PL.echo = c.createGain(); PL.echo.gain.value = 1; // відлуння гітари: пунктирна восьма
    const d = c.createDelay(2); d.delayTime.value = BEAT * 0.75;
    const fb = c.createGain(); fb.gain.value = 0.28; const dl = plFilter('lowpass', 2200);
    PL.echo.connect(d); d.connect(dl); dl.connect(fb); fb.connect(d); dl.connect(PL.bus);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = n.getChannelData(0);
    for (let j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    PL.noise = n;
    // Тріск платівки: тихе шипіння й рідкі клацання, 4 с по колу
    const cr = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), cd = cr.getChannelData(0);
    for (let j = 0; j < cd.length; j++) {
      cd[j] += (Math.random() * 2 - 1) * 0.012;
      if (Math.random() < 0.00011) { const a = (0.35 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1); for (let q = 0; q < 40 && j + q < cd.length; q++) cd[j + q] += a * Math.exp(-q / 6); }
    }
    PL.crackleBuf = cr;
    return true;
  }
  function plVol(v) {
    PL.vol = v;
    if (PL.ctx && PL.playing) PL.master.gain.setTargetAtTime(Math.max(0.0001, v * v * 1.5), PL.ctx.currentTime, 0.05);
  }
  function plStart() {
    if (!PL.ctx && !plInit()) { $('#plNote').textContent = 'Цей браузер не грає музику.'; return; }
    const c = PL.ctx;
    if (c.state === 'suspended') c.resume();
    if (!PL.t0) { PL.t0 = c.currentTime + 0.12; PL.i = 0; PL.loop = 0; }
    const src = PL.crackle = c.createBufferSource(), lp = plFilter('lowpass', 5000), g = c.createGain();
    src.buffer = PL.crackleBuf; src.loop = true; g.gain.value = 0.6; src.connect(lp); lp.connect(g); g.connect(PL.master); src.start();
    PL.playing = true;
    PL.master.gain.cancelScheduledValues(c.currentTime);
    PL.master.gain.setTargetAtTime(Math.max(0.0001, PL.vol * PL.vol * 1.5), c.currentTime, 0.08);
    clearInterval(PL.timer); PL.timer = setInterval(plSched, 25); plSched();
    plPaint();
  }
  function plStop() {
    if (!PL.playing) return;
    PL.playing = false;
    const c = PL.ctx;
    clearInterval(PL.timer);
    PL.master.gain.cancelScheduledValues(c.currentTime);
    PL.master.gain.setTargetAtTime(0.0001, c.currentTime, 0.05);
    const src = PL.crackle; PL.crackle = null;
    setTimeout(() => { try { src && src.stop(); } catch (e) { /* уже стоїть */ } if (!PL.playing) c.suspend(); }, 250);
    plPaint();
  }
  function plPaint() {
    const b = $('#plBtn');
    if (!b) return;
    b.setAttribute('aria-pressed', String(PL.playing));
    b.textContent = PL.playing ? 'Пауза' : 'Грати';
    $('#player').classList.toggle('on', PL.playing);
  }
  function plShow() {
    const p = $('#player');
    if (!p) return;
    p.hidden = !STYLES[STYL].vinyl;
    if (p.hidden) plStop();
  }
  function plSetup() {
    const b = $('#plBtn'), v = $('#plVol');
    if (!b) return;
    b.addEventListener('click', () => { if (PL.playing) plStop(); else plStart(); });
    v.addEventListener('input', () => plVol(Number(v.value) / 100));
    document.addEventListener('visibilitychange', () => { if (document.hidden) plStop(); });
    plShow();
  }

  /* ================= Картка з питанням ================= */
  // Над колесом — картка про сектор, що зараз під позначкою вгорі: питання (з cards.json → sectors[].ask, щоразу інше),
  // «Так, хочу» вибирає цей смак на колесі (те саме, що натиснути сектор) і повертає колесо до наступного, «Ні, далі» лише
  // повертає, «Навмання» розкручує колесо до випадкового сектора. Чай-підказка — один із чаїв у наявності з цим смаком;
  // натискання відкриває його картку (як вибір у пошуку). Колесо стоїть, поки над карткою миша або в ній фокус клавіатури.
  const ASK = { key: null, q: {}, tip: {}, lucky: false, tween: null, hover: false, focus: false, swapT: 0, sizeT: 0 };
  const inArc = (a, a0, a1) => (((a - a0) % 360) + 360) % 360 < a1 - a0;
  function askUnder() {
    const secs = W.secs || [];
    if (!secs.length) return null;
    return secs.find(x => x.geo && inArc(-SP.phi, x.geo.a0, x.geo.a1)) || secs[0];
  }
  const askTeas = key => (M.loaded ? pool().filter(t => t.sectors.has(key)) : []);
  function askTipHTML(t) {
    const p0 = t.packs[0];
    return `<button class="ask-tip" type="button" data-ask="tip" data-sku="${esc(t.sku)}"><span class="tip-l">Спробуй:</span> <b>${esc(t.display)}</b>` +
      (p0 ? ` <span class="pr">· від ${p0.price} грн за ${p0.grams} г</span>` : '') + '</button>';
  }
  function askHTML(s, qi, tea) {
    const qs = Array.isArray(s.ask) && s.ask.length ? s.ask : [`Шукаєш такий смак: ${s.name.toLowerCase()}?`];
    const n = M.loaded ? (S.counts.get(s.key) || 0) : null, on = S.sel.includes(s.key);
    return `<div class="ask-text"><p class="ask-kicker">${esc(s.name)}${n == null ? '' : ` · ${n} ${teasWord(n)}`}</p><p class="ask-q">${esc(qs[qi % qs.length])}</p></div>` +
      `<div class="ask-acts"><button class="btn btn-outline ask-yes" type="button" data-ask="yes" data-key="${s.key}" aria-pressed="${on}">${on ? 'Вибрано' : 'Так, хочу'}</button>` +
      `<button class="btn btn-outline" type="button" data-ask="no" data-key="${s.key}">Ні, далі</button>` +
      '<button class="btn btn-outline" type="button" data-ask="luck" aria-label="Крутнути колесо навмання">Навмання</button></div>' +
      (tea ? askTipHTML(tea) : '');
  }
  function askRender(s) {
    const box = $('#askIn'), teas = askTeas(s.key);
    const had = box.contains(document.activeElement) ? document.activeElement.dataset.ask : null;
    box.classList.remove('swap');
    box.innerHTML = askHTML(s, ASK.q[s.key] || 0, teas.length ? teas[(ASK.tip[s.key] || 0) % teas.length] : null);
    if (had) { const b = $(`[data-ask="${had}"]`, box) || $('[data-ask]', box); if (b) b.focus({ preventScroll: true }); }
  }
  // repaint — той самий сектор, але змінився вибір чи числа: перемалювати без згасання й без нового питання
  function askShow(repaint) {
    const card = $('#ask'), s = askUnder();
    if (!card) return;
    if (!s) { card.hidden = true; $('#wheelMark').hidden = true; ASK.key = null; return; }
    if (card.hidden) { card.hidden = false; $('#wheelMark').hidden = false; }
    if (s.key === ASK.key) { if (repaint) { clearTimeout(ASK.swapT); askRender(s); } return; }
    const first = ASK.key === null;
    ASK.key = s.key;
    if (!first) { // сектор щойно прийшов під позначку: нове питання й наступний чай-підказка
      const n = Array.isArray(s.ask) ? s.ask.length : 1;
      ASK.q[s.key] = n > 1 ? ((ASK.q[s.key] || 0) + 1 + Math.floor(Math.random() * (n - 1))) % n : 0;
      ASK.tip[s.key] = (ASK.tip[s.key] || 0) + 1;
    }
    clearTimeout(ASK.swapT);
    const box = $('#askIn');
    if (first || repaint || reduceMotion.matches || (SP.drag && SP.drag.moved) || (SP.vel !== null && Math.abs(SP.vel) > 90)) { askRender(s); return; }
    box.classList.add('swap');
    ASK.swapT = setTimeout(() => { const cur = askUnder(); if (cur) askRender(cur); }, 160);
  }
  // Висота вмісту — за найдовшим питанням і найдовшою назвою чаю для цієї ширини
  function askSize() {
    clearTimeout(ASK.sizeT);
    ASK.sizeT = setTimeout(() => { askMeasure(); fitCol(); }, 80);
  }
  function askMeasure() {
    {
      const card = $('#ask'), m = $('#askMeasure'), secs = W.secs || [];
      if (!card || !m || card.hidden || !secs.length) return;
      const mi = m.firstElementChild;
      m.style.width = card.getBoundingClientRect().width + 'px';
      const long = M.teas.reduce((a, t) => (!a || t.display.length > a.display.length ? t : a), null);
      let h = 0;
      secs.forEach(s => (Array.isArray(s.ask) && s.ask.length ? s.ask : ['']).forEach((q, qi) => {
        mi.innerHTML = askHTML(s, qi, long).replace(/ data-ask="[^"]*"/g, '');
        h = Math.max(h, mi.getBoundingClientRect().height);
      }));
      mi.innerHTML = '';
      $('#askIn').style.minHeight = Math.ceil(h) + 'px';
    }
  }
  // На комп'ютері колесо — до середини екрана, але цілим у висоту вікна: колонка не ширша за 100vh мінус усе, що над
  // колесом (заголовок, режими, картка з питанням, позначка). Це число міряємо по факту й пишемо в --wheel-over (wheel.css).
  // Шукаємо згори вниз: спершу найширша колонка (до середини екрана), далі звужуємо, доки колесо не влізе. Над колесом
  // при вужчій колонці може стати більше рядків (перенесення), тому кілька кроків; кожен крок — синхронний замір.
  let fitBusy = false;
  function fitCol() {
    const cols = $('.cols'), col = $('.wheel-col'), box = $('#wheelBox');
    if (!cols || !col || !box || fitBusy) return;
    if (window.innerWidth < 960) { cols.style.removeProperty('--wheel-over'); return; }
    fitBusy = true;
    const prev = cols.style.getPropertyValue('--wheel-over');
    let over = 0;
    for (let k = 0; k < 6; k++) {
      cols.style.setProperty('--wheel-over', over + 'px');
      askMeasure();
      const next = Math.round(box.getBoundingClientRect().top - col.getBoundingClientRect().top + col.scrollTop) + 16;
      if (Math.abs(next - over) < 2) break;
      over = Math.max(over, next);
    }
    cols.style.setProperty('--wheel-over', over + 'px');
    askMeasure();
    fitBusy = false;
    if (prev !== over + 'px') requestAnimationFrame(() => buildWheel()); // колесо малюється під новий розмір
  }
  // Повернути колесо так, щоб сектор став під позначку (завжди вперед, за ходом обертання)
  function askTurn(s, ms) {
    if (!s || !s.geo) return;
    const d = (((-s.geo.th - SP.phi) % 360) + 360) % 360, from = SP.phi;
    if (reduceMotion.matches || d < 0.05) { SP.phi += d; spinApply(); return; }
    const t0 = performance.now(), dur = ms || 800;
    ASK.tween = t => { const p = Math.min(1, Math.max(0, (t - t0) / dur)); SP.phi = from + d * (1 - (1 - p) ** 3); if (p >= 1) ASK.tween = null; };
    spinKick();
  }
  function askNext(key) { // наступний сектор — той, що прийде під позначку за ходом обертання
    const secs = W.secs || [], i = secs.findIndex(x => x.key === key);
    if (!secs.length) return;
    spinHold(8000);
    askTurn(secs[((i < 0 ? 0 : i) - 1 + secs.length) % secs.length]);
  }
  function askLucky() {
    const secs = W.secs || [];
    if (!secs.length) return;
    ASK.tween = null;
    if (reduceMotion.matches) { const s = secs[Math.floor(Math.random() * secs.length)]; askTurn(s); spinHold(12000); sayNow(`Випало: ${s.name}`); return; }
    ASK.lucky = true; SP.hold = 0; SP.vel = 720 + Math.random() * 720;
    spinKick();
  }
  function askOpenTea(sku) { // як вибір у пошуку: чай стає над списком, навіть коли фільтри його ховають
    const t = M.teas.find(x => x.sku === sku);
    if (!t) return;
    S.found = sku; S.gone = null; S.open = sku;
    $('#q').value = t.display; QS.sent = t.display; $('#qClear').hidden = false;
    track('select_item', { item_list_name: 'wheel_question', items: [{ item_id: t.sku, item_name: t.name }] });
    update();
    showFound(sku, true);
  }
  function askClick(b) {
    const a = b.dataset.ask, key = b.dataset.key;
    spinHold(8000);
    if (a === 'yes') {
      const was = S.sel.includes(key);
      track('wheel_question', { answer: was ? 'undo' : 'yes', taste: key });
      toggleKey(key);
      if (!was) setTimeout(() => { if (ASK.key === key) askNext(key); }, 450);
    } else if (a === 'no') { track('wheel_question', { answer: 'no', taste: key }); askNext(key); }
    else if (a === 'luck') { track('wheel_question', { answer: 'lucky' }); askLucky(); }
    else if (a === 'tip') askOpenTea(b.dataset.sku);
  }
  function askSetup() {
    const card = $('#ask');
    if (!card) return;
    card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') ASK.hover = true; });
    card.addEventListener('pointerleave', () => { ASK.hover = false; });
    card.addEventListener('pointerdown', () => spinHold(8000));
    card.addEventListener('focusin', e => { let v = true; try { v = e.target.matches(':focus-visible'); } catch (err) { /* старий браузер */ } ASK.focus = v; });
    card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget)) ASK.focus = false; });
  }

  /* ================= Обертання колеса ================= */
  // Колесо повільно крутиться; швидкість — «Стоп · Повільно · Швидше» під колесом (вибір пам'ятає браузер).
  // Колесо можна крутнути пальцем або мишею: сильніший змах розкручує швидше, далі швидкість повертається до вибраної.
  // Підписи перевертаються, щоб завжди читались; числа повертаються чвертями, щоб стояли майже рівно.
  // Колесо стоїть, поки над ним миша, поки фокус у колесі, 6 с після натискання на смак, поза екраном і у прихованій вкладці.
  // За prefers-reduced-motion — «Стоп», доки людина сама не ввімкне обертання.
  const SPIN_KEY = 'sensetea-obertannia';
  const SPEEDS = { stop: 0, slow: 360 / 110, fast: 360 / 45 };
  const SP = { speed: 'slow', phi: 0, q: 0, vel: null, drag: null, hover: false, focus: false, seen: true, hold: 0, last: 0, raf: 0, lbls: [], cnts: [] };
  function spinApply(force) {
    const svg = $('#wheel'), rot = $('#wheelRot');
    if (!svg || !rot) return;
    SP.phi = ((SP.phi % 360) + 360) % 360;
    rot.style.transform = SP.phi ? `rotate(${SP.phi.toFixed(2)}deg)` : '';
    if (force) { SP.lbls = $$('.lbl[data-th]', svg); SP.cnts = $$('.cnt[data-cx]', svg); SP.sheen = $('#wheelSheen'); }
    if (SP.sheen && !SP.sheen.hidden) SP.sheen.style.transform = SP.phi ? `rotate(${(-SP.phi).toFixed(2)}deg)` : '';
    SP.lbls.forEach(t => {
      const h = ((Number(t.dataset.th) + SP.phi) % 360 + 360) % 360 < 180 ? '0' : '1';
      if (force || t.dataset.h !== h) {
        t.dataset.h = h;
        t.setAttribute('transform', `translate(${t.dataset.x} ${t.dataset.y}) rotate(${f2(Number(t.dataset.th) + (h === '1' ? 90 : -90))})`);
      }
    });
    askShow();
    const q = Math.round(SP.phi / 90) % 4;
    if (force || q !== SP.q) {
      SP.q = q;
      SP.cnts.forEach(t => { if (q) t.setAttribute('transform', `rotate(${-q * 90} ${t.dataset.cx} ${t.dataset.cy})`); else t.removeAttribute('transform'); });
    }
  }
  function spinKick() { if (!SP.raf) { SP.last = performance.now(); SP.raf = requestAnimationFrame(spinFrame); } }
  function spinFrame(t) {
    SP.raf = 0;
    const dt = Math.min(0.1, Math.max(0, (t - SP.last) / 1000)); SP.last = t;
    const base = SPEEDS[SP.speed] || 0;
    if (SP.drag && SP.drag.moved) { SP.raf = requestAnimationFrame(spinFrame); return; }
    if (ASK.tween) { ASK.tween(t); spinApply(); SP.raf = requestAnimationFrame(spinFrame); return; } // колесо доводить сектор до позначки
    if (SP.vel !== null) {
      const goal = ASK.lucky ? 0 : base; // після «Навмання» колесо зупиняється, а не вертається до своєї швидкості
      SP.vel = goal + (SP.vel - goal) * Math.exp(-(ASK.lucky ? 0.75 : 0.9) * dt);
      SP.phi += SP.vel * dt; spinApply();
      if (Math.abs(SP.vel - goal) < (ASK.lucky ? 9 : 4)) {
        SP.vel = null;
        if (ASK.lucky) { ASK.lucky = false; const s0 = askUnder(); if (s0) { askTurn(s0, 450); spinHold(12000); sayNow(`Випало: ${s0.name}`); } }
      }
    } else if (base && !SP.hover && !SP.focus && !ASK.hover && !ASK.focus && SP.seen && !document.hidden && t > SP.hold && !C.open && !V.open) {
      SP.phi += base * dt; spinApply();
    }
    if (base || SP.vel !== null || ASK.tween) SP.raf = requestAnimationFrame(spinFrame);
  }
  function spinHold(ms) { SP.hold = performance.now() + ms; }
  function spinPaint() { $$('#spinCtl [data-spin]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.spin === SP.speed))); }
  function setSpin(v) {
    if (!(v in SPEEDS)) return;
    SP.speed = v; SP.hold = 0;
    try { sessionStorage.setItem(SPIN_KEY, v); } catch (e) { /* приватний режим */ }
    spinPaint(); spinKick();
    track('wheel_speed', { speed: v });
  }
  // Перемикач «Стиль колеса» під колесом. Вибір пам'ятає браузер (localStorage); ?styl=obiem в адресі відкриває
  // сторінку з потрібним стилем — щоб надіслати посилання на варіант.
  function stylPaint() { $$('#stylCtl [data-styl]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.styl === STYL))); }
  function stylSetup() {
    let saved = null;
    try { saved = localStorage.getItem(STYL_KEY); } catch (e) { /* приватний режим */ }
    const q = new URLSearchParams(window.location.search).get('styl');
    STYL = STYLES[q] ? q : (STYLES[saved] ? saved : 'akvarel');
    $('#wheelBox').dataset.styl = STYL;
    stylPaint();
  }
  function setStyl(k) {
    if (!STYLES[k] || k === STYL) return;
    STYL = k;
    try { localStorage.setItem(STYL_KEY, k); } catch (e) { /* приватний режим */ }
    stylPaint();
    plShow();
    buildWheel();
  }
  function spinSetup() {
    let saved = null;
    // Вибір швидкості пам'ятаємо лише до кінця відвідування: кожен новий захід колесо знову крутиться повільно.
    // Старий збережений вибір (раніше лежав у localStorage) прибираємо, щоб «Стоп» не лишався назавжди.
    try { localStorage.removeItem(SPIN_KEY); saved = sessionStorage.getItem(SPIN_KEY); } catch (e) { /* приватний режим */ }
    SP.speed = saved in SPEEDS ? saved : (reduceMotion.matches ? 'stop' : 'slow');
    spinPaint();
    const box = $('#wheelBox');
    const ang = e => { const r = box.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
    const norm = d => ((d + 540) % 360) - 180;
    box.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') SP.hover = true; });
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') SP.hover = false; });
    box.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      SP.vel = null; ASK.lucky = false; ASK.tween = null; // дотик зупиняє розкручене колесо
      SP.drag = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, a: ang(e), phi0: SP.phi, moved: false, skip: false, samples: [[performance.now(), SP.phi]] };
    });
    box.addEventListener('pointermove', e => {
      const d = SP.drag;
      if (!d || d.id !== e.pointerId || d.skip) return;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
        // палець пішов здебільшого вгору чи вниз — це гортання сторінки, колесо не чіпаємо
        if (d.type !== 'mouse' && Math.abs(e.clientY - d.y) > Math.abs(e.clientX - d.x)) { d.skip = true; return; }
        d.moved = true; SP.vel = null; box.classList.add('drag'); hideTip();
        try { box.setPointerCapture(e.pointerId); } catch (err) { /* без захоплення теж працює */ }
        spinKick();
      }
      const a = ang(e);
      SP.phi += norm(a - d.a); d.a = a; spinApply();
      const now = performance.now();
      d.samples.push([now, SP.phi]);
      while (d.samples.length > 2 && now - d.samples[0][0] > 100) d.samples.shift();
    });
    const end = e => {
      const d = SP.drag;
      if (!d || d.id !== e.pointerId) return;
      SP.drag = null; box.classList.remove('drag');
      if (!d.moved) return;
      suppressClick = true; setTimeout(() => { suppressClick = false; }, 400); // це було крутіння, а не натискання на смак
      if (e.type === 'pointercancel') { SP.phi = d.phi0; spinApply(); spinKick(); return; } // браузер забрав жест на гортання
      const [t0, p0] = d.samples[0], [t1, p1] = d.samples[d.samples.length - 1];
      let v = t1 > t0 ? norm(p1 - p0) / ((t1 - t0) / 1000) : 0;
      if (performance.now() - t1 > 80) v = 0; // палець зупинився перед тим, як відпустити
      SP.vel = Math.max(-1440, Math.min(1440, v)); SP.hold = 0;
      spinKick();
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    box.addEventListener('dragstart', e => e.preventDefault());
    const wheel = $('#wheel');
    wheel.addEventListener('focusin', () => { SP.focus = true; });
    wheel.addEventListener('focusout', e => { if (!wheel.contains(e.relatedTarget)) { SP.focus = false; spinHold(1500); } });
    if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(es => { SP.seen = es[0].isIntersecting; }).observe(box);
    document.addEventListener('visibilitychange', () => { SP.last = performance.now(); });
    spinKick();
  }

  function paintWheel() {
    const svg = $('#wheel'), cm = S.counts;
    $$('.seg', svg).forEach(g => {
      const k = g.dataset.key;
      const n = M.loaded ? (cm.get(k) || 0) : null;
      const on = S.sel.includes(k);
      const off = M.loaded && n === 0 && !on;
      g.classList.toggle('on', on);
      g.classList.toggle('off', off);
      const cnt = g.querySelector('.cnt');
      if (cnt) cnt.textContent = n == null ? '' : String(n);
      if (g.classList.contains('sec') && S.mode === 'expert') {
        const s = M.sectorByKey.get(k);
        g.classList.toggle('part', !on && s.notes.some(id => S.sel.includes(id)));
        g.setAttribute('aria-expanded', String(S.panel === k));
      } else if (g.hasAttribute('aria-pressed')) {
        g.setAttribute('aria-pressed', String(on));
      }
      if (g.getAttribute('role') === 'button') {
        let label = nameOf(k);
        if (n != null) label += off ? ', поки немає чаю' : `, ${n} ${teasWord(n)}`;
        if (g.classList.contains('sec') && S.mode === 'expert') label += on ? ', вибрано весь сектор' : ', відкрити ноти';
        g.setAttribute('aria-label', label);
        if (off) g.setAttribute('aria-disabled', 'true'); else g.removeAttribute('aria-disabled');
      }
    });
    paintSel();
    const ovPanel = $('#ovPanel');
    if (ovPanel) {
      const pg = S.mode === 'expert' && S.panel ? $(`.seg.sec[data-key="${S.panel}"]`, svg) : null;
      ovPanel.setAttribute('d', pg ? segPath(pg) : '');
    }
    paintProfile();
  }

  // Вибраний смак лишається свого кольору (без заливки й без рамки — Олег 18.12: «підсвітити, але колір залишити»):
  // сектор стає опуклим (.glow: світліше в середині, темніше до країв), над ним по краю колеса — дуга (#selArcs).
  function arcPath(c, r, a0, a1) {
    if (a1 - a0 >= 359.9) return arcPath(c, r, a0, a0 + 180) + arcPath(c, r, a0 + 180, a0 + 359.9);
    const p = a => pt(c, r, a).map(f2).join(' ');
    return `M${p(a0)}A${f2(r)} ${f2(r)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${p(a1)}`;
  }
  function paintSel() {
    const box = $('#selArcs'), g = W.geo;
    if (!box || !g) return;
    const cut = 1.2 / g.sel.r * 180 / Math.PI; // проміжок між сусідніми дугами — 1,2 px з кожного боку
    box.innerHTML = S.sel.map(k => {
      if (!$(`#wheel .seg[data-key="${k}"]`)) return '';
      const geo = isSector(k) ? M.sectorByKey.get(k).geo : (S.mode === 'expert' && M.cards.has(k) ? M.cards.get(k).geo : null);
      if (!geo) return '';
      const a0 = geo.a0 + cut, a1 = geo.a1 - cut;
      return a1 > a0 ? `<path class="sel-arc" d="${arcPath(g.c, g.sel.r, a0, a1)}" stroke-width="${f2(g.sel.w)}"/>` : '';
    }).join('');
  }
  function paintProfile() {
    const box = $('#ovHl');
    if (!box) return;
    const t = S.open && M.teas.find(x => x.sku === S.open);
    if (!t) { box.innerHTML = ''; return; }
    const keys = S.mode === 'expert' ? Array.from(t.tastes).filter(id => M.cards.get(id).kind === 'aroma') : Array.from(t.sectors);
    box.innerHTML = keys.map(k => {
      const g = $(`#wheel .seg[data-key="${k}"]`);
      return g ? `<path class="ov-hl-u" d="${segPath(g)}"/><path class="ov-hl" d="${segPath(g)}"/>` : '';
    }).join('');
  }

  /* ================= Чипи, панель, «Смак і тіло», список ================= */
  function chipHTML(key, label, whole) {
    return `<button type="button" class="chip${whole ? ' chip-whole' : ''}" data-key="${key}" aria-pressed="false" aria-describedby="hint-${key}"><span class="t">${esc(label)}</span><span class="n"></span></button>`;
  }
  function paintChips() {
    const cm = S.counts;
    $$('button.chip[data-key]').forEach(b => {
      const k = b.dataset.key;
      const n = M.loaded ? (cm.get(k) || 0) : null;
      const on = S.sel.includes(k);
      const off = M.loaded && n === 0 && !on;
      b.setAttribute('aria-pressed', String(on));
      if (off) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      const nEl = b.querySelector('.n');
      if (nEl) nEl.textContent = n == null || off ? '' : String(n);
      const t = b.querySelector('.t').textContent;
      b.setAttribute('aria-label', n == null ? t : `${t}, ${off ? 'поки немає чаю' : n + ' ' + teasWord(n)}`);
    });
  }
  function buildPanel(v) {
    const p = $('#panel');
    const x = S.mode === 'expert' && S.panel && (v || visibleLayout()).sectors.find(y => y.s.key === S.panel);
    if (!x) { p.hidden = true; p.innerHTML = ''; return; }
    const s = x.s, notes = x.notes;
    p.hidden = false;
    p.setAttribute('role', 'region');
    p.setAttribute('aria-labelledby', 'panelTitle');
    p.innerHTML = `<div class="panel-head"><h3 id="panelTitle">${esc(s.name)}</h3><span class="cap">${notes.length} ${notesWord(notes.length)}</span><button type="button" class="x" data-act="close-panel" aria-label="Закрити ноти сектора «${esc(s.name)}»">×</button></div>` +
      `<div class="chips">${chipHTML(s.key, 'Увесь сектор', true)}${notes.map(id => chipHTML(id, M.cards.get(id).name)).join('')}</div>`;
  }
  function buildPalate(v) {
    const p = $('#palate');
    const groups = (v || visibleLayout()).palate;
    if (S.mode !== 'expert' || !groups.length) { p.hidden = true; p.innerHTML = ''; return; }
    p.hidden = false;
    p.innerHTML = '<h3>Смак і тіло</h3>' + groups.map(x =>
      `<div class="pgroup" role="group" aria-label="${esc(x.g.name)}"><span class="cap">${esc(x.g.name)}</span><div class="chips">${x.ids.map(id => chipHTML(id, M.cards.get(id).name)).join('')}</div></div>`).join('');
  }
  function buildTasteList(v) {
    const box = $('#tasteList'), btn = $('#listToggle');
    const vis = (v || visibleLayout()).sectors;
    btn.setAttribute('aria-expanded', String(S.listOpen));
    btn.textContent = S.listOpen ? 'Сховати список смаків' : 'Показати смаки списком';
    if (!S.listOpen) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    if (S.mode === 'simple') {
      box.innerHTML = `<div class="chips" role="group" aria-label="Смаки">${vis.map(x => chipHTML(x.s.key, x.s.name)).join('')}</div>`;
    } else {
      box.innerHTML = vis.map(x =>
        `<div class="tl-group" role="group" aria-label="${esc(x.s.name)}"><span class="tl-title">${esc(x.s.name)}</span><div class="chips">${chipHTML(x.s.key, 'Увесь сектор', true)}${x.notes.map(id => chipHTML(id, M.cards.get(id).name)).join('')}</div></div>`).join('');
    }
  }
  function buildChosen() {
    const box = $('#chosen');
    if (!S.stan && !S.sel.length && !S.types.length && !S.gaba) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    const st = S.stan && M.stateByKey.get(S.stan);
    const typeChips = S.types.map(k => `<button type="button" class="chip rm" data-remove="vyd:${esc(k)}" aria-label="Прибрати вид «${esc(typeName(k))}»">${esc(typeName(k))} <span class="xx" aria-hidden="true">×</span></button>`).join('') +
      (S.gaba ? '<button type="button" class="chip rm" data-remove="gaba" aria-label="Прибрати позначку GABA">GABA <span class="xx" aria-hidden="true">×</span></button>' : '');
    box.innerHTML = '<span class="cap">Вибрано</span>' +
      (st ? `<button type="button" class="chip rm" data-remove="stan" aria-label="Прибрати стан «${esc(st.name)}»"><span class="mark" aria-hidden="true">${esc(st.glyph)}</span>${esc(st.name)} <span class="xx" aria-hidden="true">×</span></button>` : '') + typeChips +
      S.sel.map(k => `<button type="button" class="chip rm" data-remove="${k}" aria-label="Прибрати «${esc(nameOf(k))}»">${esc(nameOf(k))} <span class="xx" aria-hidden="true">×</span></button>`).join('') +
      '<button type="button" class="linkbtn reset" data-act="reset">Скинути все</button>';
  }

  /* ================= Картки чаїв ================= */
  function packLabel(p) {
    if (!p.whole) return `${p.grams} г`;
    return p.grams === 357 ? `млинець ${p.grams} г` : `упаковка ${p.grams} г`;
  }
  function chosenPack(t) {
    const g = S.packs[t.sku];
    return t.packs.find(p => p.grams === g) || t.packs.find(p => p.grams === CONFIG.defaultGrams) || t.packs[0];
  }
  function tgLink(base, text) {
    const u = String(base).replace(/\/+$/, '');
    return u + (u.includes('?') ? '&' : '?') + 'text=' + encodeURIComponent(text);
  }
  function brewText(p) {
    const per = p.price / p.grams * CONFIG.brewGrams;
    let s = `≈ ${num1(per)} грн за заварку`;
    if (p.whole) { const n = Math.floor(p.grams / CONFIG.brewGrams); s += `, ${n} ${plural(n, 'заварка', 'заварки', 'заварок')} з ${p.grams === 357 ? 'млинця' : 'упаковки'}`; }
    return s;
  }
  function selHits(id) { return S.sel.some(k => k === id || (isSector(k) && M.sectorByKey.get(k).notes.includes(id))); }

  /* ================= Кошик ================= */
  // Позиція = артикул + фасування. Зберігається в браузері 30 днів; ціни й наявність звіряються з таблицею під час кожного відкриття сторінки.
  const CART_KEY = 'sensetea-koshyk-v1', CART_DAYS = 30, CART_MAX = 99;
  const C = { items: [], open: false, back: null, undo: null, undoT: 0, snackFn: null };
  const lineKey = it => `${it.sku}|${it.grams}`;
  const lineLabel = it => `${it.name}, ${packLabel(it)}`;
  const skuLine = (sku, p, qty) => `${sku} - ${packLabel(p)}, ${qty} шт`;
  const gaItem = (it, qty) => ({ item_id: `${it.sku}-${it.grams}`, item_name: it.name, price: it.price, quantity: qty == null ? it.qty : qty });
  const posWord = n => plural(n, 'позиція', 'позиції', 'позицій');
  const liveItems = () => C.items.filter(i => !i.gone);
  const cartTotal = () => liveItems().reduce((a, i) => a + i.price * i.qty, 0);
  function cartSave() {
    try {
      if (!C.items.length) { localStorage.removeItem(CART_KEY); return; }
      localStorage.setItem(CART_KEY, JSON.stringify({ v: 1, saved: Date.now(),
        items: C.items.map(i => ({ sku: i.sku, grams: i.grams, qty: i.qty, name: i.name, price: i.price, whole: i.whole })) }));
    } catch (e) { /* без сховища кошик живе до закриття вкладки */ }
  }
  function cartLoad() {
    try {
      const d = JSON.parse(localStorage.getItem(CART_KEY) || 'null');
      if (!d || !Array.isArray(d.items)) return;
      if (!(Date.now() - Number(d.saved) < CART_DAYS * 864e5)) { localStorage.removeItem(CART_KEY); return; }
      C.items = d.items.filter(i => i && i.sku && Number(i.grams) > 0 && Number(i.qty) > 0).slice(0, 50)
        .map(i => ({ sku: String(i.sku), grams: Number(i.grams), qty: Math.min(CART_MAX, Math.floor(Number(i.qty))), name: String(i.name || i.sku), price: Number(i.price) || 0, whole: !!i.whole }));
    } catch (e) { C.items = []; }
  }
  function cartLive(it) {
    const t = M.teas.find(x => x.sku === it.sku), p = t && t.packs.find(q => q.grams === it.grams);
    return t && p ? { t, p } : null;
  }
  // Скільки ще можна взяти цієї позиції: залишок артикула ділиться між усіма його фасуваннями в кошику
  function cartMax(it) {
    const L = M.loaded && cartLive(it);
    if (!L || !L.t.availableGrams) return CART_MAX;
    const others = C.items.filter(i => i !== it && i.sku === it.sku && !i.gone).reduce((a, i) => a + i.grams * i.qty, 0);
    return Math.max(0, Math.min(CART_MAX, Math.floor((L.t.availableGrams - others) / it.grams)));
  }
  function cartCheck() {
    C.items.forEach(it => {
      const L = cartLive(it);
      it.gone = !L;
      if (!L) return;
      if (L.p.price !== it.price) { it.oldPrice = it.price; it.price = L.p.price; }
      it.name = L.t.name; it.whole = L.p.whole;
    });
    C.items.forEach(it => {
      if (it.gone) return;
      const max = cartMax(it);
      if (max < 1) it.gone = true;
      else if (it.qty > max) it.qty = max;
    });
    cartSave();
    cartPaint();
  }
  function cartAddFrom(btn) {
    const sku = btn.closest('.tea').dataset.sku, t = M.teas.find(x => x.sku === sku);
    if (!t) return;
    const p = chosenPack(t);
    let it = C.items.find(i => i.sku === sku && i.grams === p.grams && !i.gone);
    if (!it) {
      C.items = C.items.filter(i => !(i.sku === sku && i.grams === p.grams));
      it = { sku, grams: p.grams, qty: 0, name: t.name, price: p.price, whole: p.whole };
      if (cartMax(it) < 1) { snack('Більше немає в наявності'); return; }
      C.items.push(it);
    } else if (it.qty >= cartMax(it)) { snack('Більше немає в наявності', 'Відкрити кошик', () => cartOpen($('#cartBtn'))); return; }
    it.qty += 1;
    cartSave();
    cartPaint();
    track('add_to_cart', { currency: 'UAH', value: it.price, items: [gaItem(it, 1)] });
    btn.textContent = 'Додано';
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { if (btn.isConnected) btn.textContent = 'У кошик'; }, 1500);
    snack(`Додано: ${lineLabel(it)}`, 'Відкрити кошик', () => cartOpen($('#cartBtn')));
  }
  function cartStep(key, d) {
    const it = C.items.find(i => lineKey(i) === key);
    if (!it || it.gone) return;
    const next = it.qty + d;
    if (next < 1) return;
    if (d > 0 && next > cartMax(it)) { sayNow('Більше немає в наявності'); return; }
    it.qty = next;
    cartSave();
    cartPaint();
    if (d < 0) track('remove_from_cart', { currency: 'UAH', value: it.price, items: [gaItem(it, 1)] });
    else track('add_to_cart', { currency: 'UAH', value: it.price, items: [gaItem(it, 1)] });
    const b = $(`#cart [data-key="${CSS.escape(key)}"] [data-act="${d > 0 ? 'cart-inc' : 'cart-dec'}"]`);
    if (b) b.focus({ preventScroll: true });
    sayNow(`${lineLabel(it)}: ${it.qty}`);
  }
  function cartRemove(key) {
    const k = C.items.findIndex(i => lineKey(i) === key);
    if (k < 0) return;
    const it = C.items[k];
    C.items.splice(k, 1);
    cartSave();
    cartPaint();
    if (!it.gone) track('remove_from_cart', { currency: 'UAH', value: it.price * it.qty, items: [gaItem(it)] });
    sayNow(`Прибрано: ${lineLabel(it)}`);
    const rest = $$('#cart .ci');
    const f = rest[Math.min(k, rest.length - 1)];
    (f ? $('[data-act="cart-rm"]', f) : $('#cartTitle')).focus({ preventScroll: true });
  }
  // «Очистити кошик»: 5 с можна повернути — кнопкою «Повернути» в самому кошику
  function cartClear() {
    if (!C.items.length) return;
    C.undo = C.items.slice();
    C.items = [];
    cartSave();
    cartPaint();
    sayNow('Кошик очищено');
    const u = $('#cart [data-act="cart-undo"]');
    if (u) u.focus({ preventScroll: true });
    clearTimeout(C.undoT);
    C.undoT = setTimeout(() => {
      const had = C.undo; C.undo = null;
      if (!had || !C.open) return;
      const back = document.activeElement && document.activeElement.dataset.act === 'cart-undo';
      cartPaint();
      if (back) $('#cartTitle').focus({ preventScroll: true });
    }, 5000);
  }
  function cartUndo() {
    if (!C.undo) return;
    C.items = C.undo; C.undo = null;
    clearTimeout(C.undoT);
    cartSave();
    cartPaint();
    sayNow(`Кошик повернуто: ${C.items.length} ${posWord(C.items.length)}`);
    $('#cartTitle').focus({ preventScroll: true });
  }
  function cartText() {
    const live = liveItems();
    return 'Вітаю. Хочу замовити:\n' + live.map((i, k) => `${k + 1}. ${i.name}, ${i.sku}, ${packLabel(i)} × ${i.qty} — ${i.price * i.qty} грн`).join('\n') +
      `\nРазом: ${cartTotal()} грн`;
  }
  // Знак Telegram на кнопці оформлення в кошику — виняток із правила «іконок бренд не має» (рішення Юрія 18.12)
  const TG_ICON = '<svg class="tg-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="12" fill="#2AABEE"/>' +
    '<path fill="#fff" d="M5.43 11.84l11.6-4.47c.54-.2 1.01.13.83.96l-1.97 9.3c-.15.66-.54.82-1.09.51l-3.02-2.22-1.46 1.4c-.16.16-.3.3-.6.3l.21-3.07 5.59-5.05c.24-.21-.05-.33-.38-.12l-6.91 4.35-2.98-.93c-.65-.2-.66-.65.14-.96z"/></svg>';
  const cartHref = () => (CONFIG.orderTelegram ? tgLink(CONFIG.orderTelegram, cartText()) : CONFIG.questionsTelegram);
  function cartCheckout() {
    const live = liveItems();
    if (!live.length) return;
    track('begin_checkout', { currency: 'UAH', value: cartTotal(), items: live.map(i => gaItem(i)) });
    if (!CONFIG.orderTelegram) {
      copyText(cartText()).then(ok => {
        if (ok) snack('Текст замовлення скопійовано. Встав його в чат');
        else manualCopy($('#cartFoot'), cartText());
      });
    }
  }
  function cartCopy(btn) {
    const live = liveItems();
    if (!live.length) return;
    const text = live.map(i => skuLine(i.sku, i, i.qty)).join('\n');
    copyText(text).then(ok => {
      track('copy_sku', { lines: live.length, place: 'cart' });
      if (!ok) { manualCopy($('#cartFoot'), text); return; }
      flash(btn, 'Скопійовано');
      snack(`Скопійовано: ${live.length} ${plural(live.length, 'артикул', 'артикули', 'артикулів')}`);
    });
  }
  function copySkuFrom(btn) {
    const card = btn.closest('.tea'), t = M.teas.find(x => x.sku === card.dataset.sku);
    if (!t) return;
    const text = skuLine(t.sku, chosenPack(t), 1);
    copyText(text).then(ok => {
      track('copy_sku', { lines: 1, place: 'card' });
      if (!ok) { manualCopy($('.tea-body', card), text); return; }
      flash(btn, 'Скопійовано');
      snack(`Скопійовано: ${text}`);
    });
  }
  function flash(btn, text) {
    if (!btn._label) btn._label = btn.textContent;
    btn.textContent = text;
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { if (btn.isConnected) btn.textContent = btn._label; }, 1500);
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* спробуємо інакше */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  }
  // Буфер обміну недоступний: показуємо текст уже виділеним
  function manualCopy(box, text) {
    let m = $('.manual', box);
    if (!m) {
      m = document.createElement('div');
      m.className = 'manual';
      m.innerHTML = '<label class="manual-label">Скопіюй текст</label><textarea class="manual-text" readonly></textarea>';
      box.appendChild(m);
      const id = 'manual-' + Math.random().toString(36).slice(2, 8);
      $('textarea', m).id = id; $('label', m).htmlFor = id;
    }
    const ta = $('textarea', m);
    ta.value = text;
    ta.rows = Math.min(8, text.split('\n').length + 1);
    ta.focus(); ta.select();
  }
  let snackTimer = 0;
  function snack(text, action, fn, ms) {
    const el = $('#snack'), b = $('#snackAct');
    clearTimeout(snackTimer);
    $('#snackText').textContent = text;
    b.hidden = !action;
    b.textContent = action || '';
    C.snackFn = fn || null;
    el.hidden = false;
    snackTimer = setTimeout(() => { el.hidden = true; C.snackFn = null; }, ms || 4000);
  }
  function snackAction() {
    const fn = C.snackFn;
    clearTimeout(snackTimer);
    $('#snack').hidden = true;
    C.snackFn = null;
    if (fn) fn();
  }
  function sayNow(text) {
    clearTimeout(announceTimer);
    const a = $('#announce');
    a.textContent = '';
    requestAnimationFrame(() => { a.textContent = text; });
  }
  function cartItemHTML(it) {
    const key = esc(lineKey(it)), label = esc(lineLabel(it)), max = it.gone ? 0 : cartMax(it);
    let h = `<li class="ci${it.gone ? ' gone' : ''}" data-key="${key}">` +
      `<p class="ci-name">${esc(it.name)}</p>` +
      `<p class="ci-meta">${esc(it.sku)} · ${esc(packLabel(it))} · ${it.price} грн</p>`;
    if (it.gone) h += '<p class="ci-flag">Немає в наявності</p>';
    else {
      if (it.oldPrice != null) h += `<p class="ci-flag">ціна оновилася: було ${it.oldPrice} грн</p>`;
      h += `<div class="ci-row"><div class="qty" role="group" aria-label="Кількість: ${label}">` +
        `<button type="button" class="qty-btn" data-act="cart-dec" aria-label="Менше: ${label}"${it.qty <= 1 ? ' aria-disabled="true"' : ''}>−</button>` +
        `<span class="qty-n">${it.qty}</span>` +
        `<button type="button" class="qty-btn" data-act="cart-inc" aria-label="Більше: ${label}"${it.qty >= max ? ' aria-disabled="true"' : ''}>+</button></div>` +
        `<span class="ci-sum">${it.price * it.qty} грн</span></div>`;
      if (it.qty >= max && max < CART_MAX) h += '<p class="ci-limit">Більше немає в наявності</p>';
    }
    return h + `<button type="button" class="linkbtn ci-rm" data-act="cart-rm" aria-label="Прибрати: ${label}">Прибрати</button></li>`;
  }
  function cartPaint() {
    const n = C.items.length, btn = $('#cartBtn');
    btn.hidden = !n;
    $('#cartN').textContent = n;
    btn.setAttribute('aria-label', `Кошик, ${n} ${posWord(n)}`);
    document.documentElement.classList.toggle('has-cart', n > 0);
    if (!C.open) return;
    const body = $('#cartBody'), foot = $('#cartFoot');
    if (!n) {
      body.innerHTML = C.undo
        ? '<div class="cart-empty"><p>Кошик очищено</p><div class="cart-empty-acts"><button type="button" class="btn btn-outline" data-act="cart-undo">Повернути</button><button type="button" class="btn btn-outline" data-act="cart-close">Закрити</button></div></div>'
        : '<div class="cart-empty"><p>Кошик порожній. Обери чай на колесі</p><button type="button" class="btn btn-outline" data-act="cart-close">Закрити</button></div>';
      foot.hidden = true; foot.innerHTML = '';
      return;
    }
    body.innerHTML = `<ul class="ci-list">${C.items.map(cartItemHTML).join('')}</ul>` +
      '<button type="button" class="linkbtn cart-clear" data-act="cart-clear">Очистити кошик</button>';
    const live = liveItems();
    foot.hidden = false;
    foot.innerHTML = live.length
      ? `<p class="cart-total">Разом: <b>${cartTotal()} грн</b></p>` +
        `<p class="cart-fine">Доставку й наявність підтверджуємо в Telegram.${CONFIG.orderTelegram ? '' : ' Текст замовлення скопіюється: встав його в чат.'}</p>` +
        `<div class="cart-acts"><a class="btn btn-primary" data-act="cart-checkout" href="${esc(cartHref())}" target="_blank" rel="noopener">${TG_ICON}Оформити в Telegram</a>` +
        '<button type="button" class="btn btn-outline" data-act="cart-copy">Скопіювати артикули</button></div>'
      : '<p class="cart-fine">Цих чаїв зараз немає в наявності</p>';
  }
  function cartOpen(from) {
    if (C.open) return;
    C.open = true;
    C.back = from && from.isConnected && !from.closest('#snack') ? from : $('#cartBtn');
    cartPaint();
    $('#cart').hidden = false;
    $('#cartScrim').hidden = false;
    document.documentElement.classList.add('locked');
    $('#cartTitle').focus({ preventScroll: true });
    track('view_cart', { currency: 'UAH', value: cartTotal(), items: liveItems().map(i => gaItem(i)) });
  }
  function cartClose() {
    if (!C.open) return;
    C.open = false;
    C.undo = null;
    $('#cart').hidden = true;
    $('#cartScrim').hidden = true;
    document.documentElement.classList.remove('locked');
    const back = C.back && C.back.isConnected && !C.back.hidden ? C.back : null;
    if (back) back.focus({ preventScroll: true });
    else $('#resultsTitle').focus({ preventScroll: true });
  }

  /* ================= Пошук чаю за назвою ================= */
  // Збіг — з початку будь-якого слова в назві, у піньїні або з початку артикула.
  // Регістр, апострофи, лапки, дужки й тире не важать; «ґ» = «г».
  const Q_DROP = /['’ʼ`´]/;
  const Q_SEP = /[\s\-\u2010-\u2015_.,;:!?/\\()[\]{}«»"„“”№+·]/;
  function normIdx(src) {
    let out = '';
    const map = [];
    const str = String(src || '');
    for (let i = 0; i < str.length; i++) {
      let c = str[i].toLowerCase();
      if (c === 'ґ') c = 'г';
      if (Q_DROP.test(c)) continue;
      if (Q_SEP.test(c)) { if (out && out[out.length - 1] !== ' ') { out += ' '; map.push(i); } continue; }
      out += c; map.push(i);
    }
    if (out.endsWith(' ')) { out = out.slice(0, -1); map.pop(); }
    return { s: out, map };
  }
  const skuKey = v => String(v || '').toLowerCase().replace(/[^0-9a-zа-яіїєґ]/g, '');
  function matchTea(t, q) {
    const k = t._q || (t._q = { n: normIdx(t.display), p: normIdx(t.pinyin), s: skuKey(t.sku) });
    let i = (' ' + k.n.s).indexOf(' ' + q);
    if (i >= 0) return { g: i === 0 ? 0 : 1, f: 'n', i };
    i = (' ' + k.p.s).indexOf(' ' + q);
    if (i >= 0 && t.pinyin !== t.display) return { g: 2, f: 'p', i };
    const qs = skuKey(q);
    if (qs.length >= 2 && k.s.startsWith(qs)) return { g: 3, f: 's' };
    if (t.gaba && q.length >= 2 && ('gaba'.startsWith(q) || 'габа'.startsWith(q))) return { g: 1, f: '' };
    return null;
  }
  function searchTeas(raw) {
    const q = normIdx(raw).s;
    if (!q) return [];
    const out = [];
    M.teas.forEach((t, idx) => { const m = matchTea(t, q); if (m) out.push({ t, m, idx, len: q.length }); });
    return out.sort((a, b) => a.m.g - b.m.g || a.idx - b.idx);
  }
  function underline(orig, nm, i, len) {
    const a = nm.map[i], b = nm.map[Math.min(i + len, nm.map.length) - 1] + 1;
    return esc(orig.slice(0, a)) + '<u>' + esc(orig.slice(a, b)) + '</u>' + esc(orig.slice(b));
  }
  const priceText = t => (t.packs.length > 1 ? `від ${t.minPrice} грн` : `${t.minPrice} грн`);
  function suggHTML(r, k) {
    const t = r.t, m = r.m;
    const name = m.f === 'n' ? underline(t.display, t._q.n, m.i, r.len) : esc(t.display);
    const meta = [t.category.toLowerCase(), t.year, priceText(t)].filter(Boolean).map(x => esc(String(x)));
    if (m.f === 'p') meta.unshift(underline(t.pinyin, t._q.p, m.i, r.len));
    if (m.f === 's') meta.unshift(esc(t.sku));
    const label = [t.display, t.category.toLowerCase(), t.year, priceText(t)].filter(Boolean).join(', ') + (t.gaba ? ', GABA' : '');
    return `<li class="sugg" role="option" id="qo-${k}" data-sku="${esc(t.sku)}" aria-selected="false" aria-label="${esc(label)}">` +
      `<span class="s-top"><span class="s-name">${name}</span>${t.gaba ? '<span class="gaba gaba-sm" aria-hidden="true">GABA</span>' : ''}</span>` +
      `<span class="s-meta">${meta.join(' · ')}</span></li>`;
  }
  const QS = { items: [], active: -1, sent: '' };
  let qStatusTimer = 0;
  function qStatus(text) {
    clearTimeout(qStatusTimer);
    qStatusTimer = setTimeout(() => { $('#qStatus').textContent = text; }, 450);
  }
  function qClose() {
    $('#qPop').hidden = true;
    const inp = $('#q');
    inp.setAttribute('aria-expanded', 'false');
    inp.removeAttribute('aria-activedescendant');
    QS.active = -1;
  }
  function qRender() {
    const inp = $('#q'), pop = $('#qPop'), list = $('#qList'), msg = $('#qMsg');
    const raw = inp.value;
    $('#qClear').hidden = !raw;
    QS.active = -1;
    inp.removeAttribute('aria-activedescendant');
    if (!normIdx(raw).s) { QS.items = []; list.innerHTML = ''; qClose(); return; }
    pop.hidden = false;
    if (!M.loaded) {
      QS.items = []; list.innerHTML = ''; list.hidden = true;
      msg.textContent = 'Завантажую чаї…'; msg.hidden = false;
      inp.setAttribute('aria-expanded', 'false');
      return;
    }
    const all = searchTeas(raw);
    QS.items = all.slice(0, 8);
    if (!QS.items.length) {
      list.innerHTML = ''; list.hidden = true;
      msg.innerHTML = `Такого чаю зараз немає. Спробуй іншу назву або <a href="${esc(CONFIG.questionsTelegram)}" target="_blank" rel="noopener">напиши нам у Telegram</a>`;
      msg.hidden = false;
      inp.setAttribute('aria-expanded', 'false');
      qStatus('Такого чаю зараз немає');
      return;
    }
    msg.hidden = true;
    list.innerHTML = QS.items.map(suggHTML).join('');
    list.hidden = false;
    list.scrollTop = 0;
    inp.setAttribute('aria-expanded', 'true');
    qStatus(`${all.length} ${teasWord(all.length)} знайдено`);
  }
  function qActivate(k) {
    const opts = $$('#qList .sugg');
    if (!opts.length) return;
    QS.active = (k + opts.length) % opts.length;
    opts.forEach((o, j) => { const on = j === QS.active; o.classList.toggle('active', on); o.setAttribute('aria-selected', String(on)); });
    const cur = opts[QS.active];
    $('#q').setAttribute('aria-activedescendant', cur.id);
    cur.scrollIntoView({ block: 'nearest' });
  }
  function qSendSearch() {
    const term = $('#q').value.trim();
    if (term && term !== QS.sent) { QS.sent = term; track('search', { search_term: term }); }
  }
  function showFound(sku, focus) {
    const el = $(`#results .tea[data-sku="${CSS.escape(sku)}"]`);
    if (!el) return;
    (el.closest('.found') || el).scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    if (focus) { const h = $('.tea-name', el); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function qSelect(sku) {
    const t = M.teas.find(x => x.sku === sku);
    if (!t) return;
    qSendSearch();
    S.found = sku; S.gone = null; S.open = sku;
    $('#q').value = t.display;
    QS.sent = t.display;
    $('#qClear').hidden = false;
    qClose();
    track('select_item', { item_list_name: 'search', items: [{ item_id: t.sku, item_name: t.name }] });
    update();
    showFound(sku, true);
  }
  function qClear() {
    $('#q').value = '';
    QS.items = [];
    $('#qList').innerHTML = '';
    $('#qClear').hidden = true;
    qClose();
    if (S.found || S.gone) {
      if (S.open === S.found && !S.rows.some(r => r.t.sku === S.found)) S.open = null;
      S.found = null; S.gone = null;
      update();
    }
  }
  function setupSearch() {
    const inp = $('#q');
    inp.addEventListener('input', () => { qRender(); });
    inp.addEventListener('focus', () => { if (inp.value && !(S.found && inp.value === (M.teas.find(t => t.sku === S.found) || {}).display)) qRender(); });
    inp.addEventListener('keydown', e => {
      const open = !$('#qPop').hidden && QS.items.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!open) { qRender(); if (!QS.items.length) return; }
        qActivate(QS.active < 0 ? (e.key === 'ArrowDown' ? 0 : -1) : QS.active + (e.key === 'ArrowDown' ? 1 : -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!$('#qPop').hidden && QS.items.length) qSelect(QS.items[Math.max(QS.active, 0)].t.sku);
        else qSendSearch();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        if (!$('#qPop').hidden) qClose();
        else if (inp.value) qClear();
      } else if (e.key === 'Tab') {
        qClose();
      }
    });
    $('#qList').addEventListener('mousedown', e => e.preventDefault());
    $('#qList').addEventListener('click', e => { const o = e.target.closest('.sugg'); if (o) qSelect(o.dataset.sku); });
    $('#qClear').addEventListener('click', () => { qClear(); inp.focus(); });
    $('.search-box').addEventListener('focusout', e => {
      if (e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return;
      if (inp.value) qSendSearch();
      qClose();
    });
  }

  /* ================= Фото чаю ================= */
  // Фото з foto/foto.json за артикулом, потім за кодом серії. Немає своїх — тестові зі списку demo:
  // частина чаїв отримує одне фото, частина — три. Порожній список demo вимикає тестові фото.
  function photosFor(t) {
    const own = M.foto.teas[t.sku] || M.foto.teas[t.series];
    if (Array.isArray(own) && own.length) return own;
    if (!M.foto.demo.length) return [];
    const odd = Array.from(t.sku).reduce((a, ch) => a + ch.charCodeAt(0), 0) % 2;
    return odd ? M.foto.demo : M.foto.demo.slice(0, 1);
  }
  const fotoMini = n => `foto/mini/${encodeURIComponent(n)}.webp`;
  const fotoFull = n => `foto/${encodeURIComponent(n)}.webp`;
  function galleryHTML(t, list) {
    const n = list.length, i = Math.min(S.foto[t.sku] || 0, n - 1), name = esc(t.display);
    let h = `<div class="gallery" data-gallery="${esc(t.sku)}">` +
      `<button type="button" class="g-main" data-act="foto-open" aria-label="Відкрити фото ${i + 1} з ${n} на весь екран">` +
      `<img src="${fotoMini(list[i])}" alt="${name}, фото ${i + 1} з ${n}" decoding="async"></button>`;
    if (n > 1) {
      h += '<div class="g-thumbs" role="group" aria-label="Фото чаю">' + list.map((f, k) =>
        `<button type="button" class="g-thumb" data-act="foto-pick" data-i="${k}" aria-pressed="${k === i}" aria-label="Фото ${k + 1} з ${n}">` +
        `<img src="${fotoMini(f)}" alt="" loading="lazy" decoding="async"></button>`).join('') + '</div>';
    }
    return h + '</div>';
  }
  function pickFoto(btn) {
    const g = btn.closest('[data-gallery]'), sku = g.dataset.gallery, t = M.teas.find(x => x.sku === sku);
    const list = photosFor(t), i = Number(btn.dataset.i), n = list.length;
    S.foto[sku] = i;
    const main = $('.g-main', g), img = $('img', main);
    img.src = fotoMini(list[i]);
    img.alt = `${t.display}, фото ${i + 1} з ${n}`;
    main.setAttribute('aria-label', `Відкрити фото ${i + 1} з ${n} на весь екран`);
    $$('.g-thumb', g).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  }

  // Перегляд на весь екран: спершу мініатюра, потім фото високої якості; свайп, стрілки, Esc
  const V = { open: false, sku: null, list: [], i: 0, back: null, tx: 0, ty: 0 };
  function viewerShow() {
    const t = M.teas.find(x => x.sku === V.sku), n = V.list.length, name = V.list[V.i];
    const img = $('#viewerImg');
    img.src = fotoMini(name);
    img.alt = `${t ? t.display : ''}, фото ${V.i + 1} з ${n}`;
    const hi = new Image();
    hi.onload = () => { if (V.open && V.list[V.i] === name) img.src = hi.src; };
    hi.src = fotoFull(name);
    $('#viewerTitle').textContent = t ? t.display : '';
    $('#viewerCount').textContent = n > 1 ? `${V.i + 1} з ${n}` : '';
    $('#viewerNav').hidden = n < 2;
  }
  function viewerOpen(sku, back) {
    const t = M.teas.find(x => x.sku === sku);
    V.list = photosFor(t); if (!V.list.length) return;
    V.open = true; V.sku = sku; V.i = Math.min(S.foto[sku] || 0, V.list.length - 1); V.back = back;
    viewerShow();
    $('#viewer').hidden = false;
    document.documentElement.classList.add('locked');
    $('#viewer [data-act="viewer-close"]').focus({ preventScroll: true });
    track('foto_open', { sku, index: V.i + 1 });
  }
  function viewerClose() {
    if (!V.open) return;
    V.open = false;
    $('#viewer').hidden = true;
    $('#viewerImg').removeAttribute('src');
    document.documentElement.classList.remove('locked');
    const g = $(`[data-gallery="${CSS.escape(V.sku)}"]`);
    if (g && (S.foto[V.sku] || 0) !== V.i) { const b = $(`.g-thumb[data-i="${V.i}"]`, g); if (b) pickFoto(b); }
    const back = g ? $('.g-main', g) : V.back;
    if (back && back.isConnected) back.focus({ preventScroll: true });
  }
  function viewerStep(d) {
    const n = V.list.length;
    if (n < 2) return;
    V.i = (V.i + d + n) % n;
    viewerShow();
  }

  // Опис чаю: з таблиці (description), інакше з opysy.json — за артикулом, потім за кодом серії. Згорнута картка показує
  // один рядок із трикрапкою, розгорнута — увесь текст (до 150 знаків, 4–5 рядків на телефоні).
  const descOf = t => t.description || M.opys[t.sku] || M.opys[t.series] || '';
  function cardHTML(r) {
    const t = r.t, open = S.open === t.sku, n = S.sel.length;
    const st = M.stateByKey.get(t.main), ex = t.extra && M.stateByKey.get(t.extra);
    const aroma = t.order.filter(id => M.cards.get(id).kind === 'aroma'), pal = t.order.filter(id => M.cards.get(id).kind !== 'aroma');
    const ordered = aroma.concat(pal);
    const shown = ordered.filter(selHits).concat(ordered.filter(id => !selHits(id))).slice(0, 6);
    const notes = shown.map(id => `<li class="note${selHits(id) ? ' hit' : ''}">${esc(M.cards.get(id).name)}</li>`).join('');
    const dot = TYPE_DOTS[t.type] || 'transparent';
    const fotos = photosFor(t);
    let html = `<article class="tea${open ? ' open' : ''}${fotos.length ? ' has-foto' : ''}" data-sku="${esc(t.sku)}">`;
    if (fotos.length && !open) html += `<img class="tea-thumb" src="${fotoMini(fotos[0])}" alt="" loading="lazy" decoding="async">`;
    if (t.gaba) html += '<span class="gaba">GABA</span>';
    html += `<h3 class="tea-name" id="name-${esc(t.sku)}">${esc(t.display)}</h3>`;
    html += `<p class="meta"><span class="dot" style="background:${dot}" aria-hidden="true"></span>${esc(t.category.toLowerCase())}${t.year ? ', ' + esc(t.year) : ''}</p>`;
    const opys = descOf(t);
    if (opys) html += `<p class="desc">${esc(opys)}</p>`;
    html += '<div class="tstate">';
    if (st) html += `<span class="seal seal-sm"><span class="mark" aria-hidden="true">${esc(st.glyph)}</span><span class="sr">стан: </span><span class="word">${esc(st.name)}</span></span>`;
    if (ex) html += `<span class="extra">і трохи ${esc(ex.more || ex.name)}</span>`;
    if (t.expert && S.mode === 'simple') html += '<span class="lvl">Для знавців</span>';
    html += '</div>';
    if (notes) html += `<ul class="notes" aria-label="Смаки">${notes}</ul>`;
    if (!t.tastes.size) html += '<p class="match">Опис смаку готується</p>';
    else if (n > 1) html += `<p class="match">${r.m} з ${n} ${plural(n, 'смаку', 'смаків', 'смаків')}</p>`;
    const price = t.packs.length > 1 ? `від ${t.minPrice} грн` : `${t.minPrice} грн`;
    html += `<div class="buy"><span class="price">${price}</span><button type="button" class="btn btn-outline" data-act="toggle" aria-expanded="${open}" aria-controls="body-${esc(t.sku)}" aria-describedby="name-${esc(t.sku)}">${open ? 'Згорнути' : 'Обрати'}</button></div>`;
    if (open) {
      const p = chosenPack(t);
      html += `<div class="tea-body" id="body-${esc(t.sku)}">${fotos.length ? galleryHTML(t, fotos) : ''}<fieldset class="packs"><legend>Фасування</legend>` +
        t.packs.map(q => `<label class="pack"><input type="radio" name="pack-${esc(t.sku)}" value="${q.grams}"${q === p ? ' checked' : ''}><span>${esc(packLabel(q))} · ${q.price} грн</span></label>`).join('') +
        `</fieldset><p class="brew" data-brew>${brewText(p)}</p>` +
        `<p class="sku-row">Артикул <span class="sku">${esc(t.sku)}</span><span aria-hidden="true"> · </span>` +
        `<button type="button" class="linkbtn sku-copy" data-act="copy-sku" aria-label="Скопіювати артикул ${esc(t.sku)} з вибраним фасуванням">Скопіювати</button></p>` +
        `<button type="button" class="btn btn-primary order" data-act="add" aria-describedby="name-${esc(t.sku)}">У кошик</button></div>`;
    }
    return html + '</article>';
  }

  function renderResults() {
    const box = $('#results'), title = $('#resultsTitle');
    if (M.failed) {
      title.textContent = 'Чаї в наявності';
      box.innerHTML = `<p class="error">Не вдалося завантажити чаї. Онови сторінку або <a href="${esc(CONFIG.questionsTelegram)}" target="_blank" rel="noopener">напиши нам у Telegram</a>.</p>`;
      return;
    }
    if (!M.loaded) return;
    const rows = S.rows, n = S.sel.length, fr = foundRow();
    title.textContent = `Чаї в наявності · ${rows.length}`;
    let pre = '';
    if (S.gone) pre += '<p class="found-gone">Цей чай зараз закінчився</p>';
    if (fr) {
      pre += '<div class="found"><div class="found-head"><h3 class="group-title">Знайдено пошуком</h3>' +
        '<button type="button" class="linkbtn found-hide" data-act="found-hide">Сховати</button></div>' +
        '<p class="found-note">Поза твоїм вибором на колесі</p>' + cardHTML(fr) + '</div>';
    }
    if (!rows.length) {
      box.innerHTML = pre + '<div class="empty"><span class="glyph" aria-hidden="true">静</span><p>Тут поки тихо. Прибери один із фільтрів</p><button type="button" class="btn btn-outline" data-act="reset">Скинути все</button></div>';
      return;
    }
    if (n > 1) {
      const full = rows.filter(r => r.m === n), part = rows.filter(r => r.m < n);
      box.innerHTML = pre + (full.length ? '<h3 class="group-title">Збіглися всі смаки</h3>' + full.map(cardHTML).join('') : '') +
        (part.length ? '<h3 class="group-title">Збіглися частково</h3>' + part.map(cardHTML).join('') : '');
    } else {
      box.innerHTML = pre + rows.map(cardHTML).join('');
    }
  }
  // Чай, вибраний пошуком, але схований фільтрами колеса: показуємо окремим блоком над списком
  function foundRow() {
    if (!S.found || S.rows.some(r => r.t.sku === S.found)) return null;
    const t = M.teas.find(x => x.sku === S.found);
    return t ? { t, m: 0 } : null;
  }

  function rerenderCard(sku) {
    const el = $(`#results .tea[data-sku="${CSS.escape(sku)}"]`);
    const r = S.rows.find(x => x.t.sku === sku) || (sku === S.found ? foundRow() : null);
    if (!el || !r) return null;
    el.insertAdjacentHTML('afterend', cardHTML(r));
    const fresh = el.nextElementSibling;
    el.remove();
    return fresh;
  }
  function toggleCard(sku) {
    const prev = S.open;
    S.open = prev === sku ? null : sku;
    if (prev && prev !== sku) rerenderCard(prev);
    const el = rerenderCard(sku);
    if (el) {
      const b = $('[data-act="toggle"]', el);
      if (b) b.focus({ preventScroll: true });
      if (S.open) {
        const r = el.getBoundingClientRect();
        if (r.bottom > window.innerHeight - 70 || r.top < 0) el.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        const t = M.teas.find(x => x.sku === sku);
        track('tea_open', { sku, name: t ? t.name : '' });
      } else if (el.getBoundingClientRect().top < 0) {
        el.scrollIntoView({ block: 'start' }); // згорнута картка не лишається вище краю екрана
      }
    }
    paintProfile();
  }

  /* ================= Оновлення сторінки ================= */
  function captureFocus() {
    const a = document.activeElement;
    if (!a || !a.closest) return null;
    const k = a.closest('[data-key]');
    const zoneEl = a.closest('#wheel') || a.closest('[data-zone]');
    if (!k || !zoneEl) return null;
    return { key: k.dataset.key, zone: zoneEl.id === 'wheel' ? 'wheel' : zoneEl.dataset.zone };
  }
  function restoreFocus(f) {
    if (!f) return;
    const scope = f.zone === 'wheel' ? $('#wheel') : $(`[data-zone="${f.zone}"]`);
    const el = scope && $(f.zone === 'wheel' ? `.seg[role="button"][data-key="${f.key}"]` : `[data-key="${f.key}"]`, scope);
    if (!el) return;
    if (f.zone === 'wheel') {
      $$(`.seg[data-ring="${el.dataset.ring}"]`, scope).forEach(x => x.setAttribute('tabindex', '-1'));
      el.setAttribute('tabindex', '0');
    }
    el.focus({ preventScroll: true });
  }
  function paintModes(v) {
    const nSimple = v.sectors.length;
    const nExpert = M.sectors.reduce((a, s) => a + s.notes.filter(shownKey).length, 0) + v.palate.reduce((a, x) => a + x.ids.length, 0);
    [['simple', nSimple], ['expert', nExpert]].forEach(([mode, n]) => {
      const b = $(`.mode[data-mode="${mode}"]`);
      const nEl = b && $('.m-n', b);
      if (!nEl) return;
      nEl.firstChild.nodeValue = String(n);
      $('.m-unit', nEl).textContent = ' ' + plural(n, 'смак', 'смаки', 'смаків');
    });
  }

  function buildTypes() {
    const sec = $('#typesSec'), box = $('#types');
    if (!M.loaded) { sec.hidden = true; return; }
    const a = document.activeElement, had = a && a.closest && a.closest('#types');
    const hadKey = had ? (a.dataset.vyd != null ? 'vyd:' + a.dataset.vyd : 'gaba') : null;
    const cnt = new Map();
    M.teas.forEach(t => { if (byStan(t) && byGaba(t)) cnt.set(t.type, (cnt.get(t.type) || 0) + 1); });
    const keys = Array.from(new Set(M.teas.map(t => t.type).concat(S.types)))
      .filter(k => (cnt.get(k) || 0) > 0 || S.types.includes(k))
      .sort((x, y) => {
        const i = TYPE_ORDER.indexOf(x), j = TYPE_ORDER.indexOf(y);
        return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || typeName(x).localeCompare(typeName(y), 'uk');
      });
    const nGaba = M.teas.filter(t => byStan(t) && byType(t) && t.gaba).length;
    let html = keys.map(k => {
      const n = cnt.get(k) || 0, on = S.types.includes(k);
      return `<button type="button" class="chip tchip" data-vyd="${esc(k)}" aria-pressed="${on}" aria-label="вид: ${esc(typeName(k))}, ${n} ${teasWord(n)}"><span class="dot" style="background:${TYPE_DOTS[k] || 'transparent'}" aria-hidden="true"></span><span class="t">${esc(typeName(k))}</span><span class="n">${n}</span></button>`;
    }).join('');
    if (nGaba > 0 || S.gaba) html += `${keys.length ? '<span class="gsep" aria-hidden="true"></span>' : ''}<button type="button" class="chip tchip gchip" data-gaba aria-pressed="${S.gaba}" aria-label="лише GABA, ${nGaba} ${teasWord(nGaba)}"><span class="t">GABA</span><span class="n">${nGaba}</span></button>`;
    box.innerHTML = html;
    sec.hidden = !html;
    if (hadKey) {
      const el = hadKey === 'gaba' ? $('[data-gaba]', box) : $$('[data-vyd]', box).find(b => 'vyd:' + b.dataset.vyd === hadKey);
      (el || $('button', box) || $('#resultsTitle')).focus({ preventScroll: true });
    }
  }
  function toggleType(k) {
    const i = S.types.indexOf(k);
    if (i >= 0) S.types.splice(i, 1); else S.types.push(k);
    track('type_select', { type: k, name: typeName(k), selected: i < 0 });
    update();
  }
  function toggleGaba() {
    S.gaba = !S.gaba;
    track('gaba_select', { selected: S.gaba });
    update();
  }

  function update(opts) {
    const o = opts || {};
    const p = pool();
    S.counts = countMap(p);
    S.rows = M.loaded ? computeRows(p) : [];
    if (S.found && !M.teas.some(t => t.sku === S.found)) S.found = null;
    if (S.open && S.open !== S.found && !S.rows.some(r => r.t.sku === S.open)) S.open = null;
    $$('.state').forEach(b => {
      const k = b.dataset.stan;
      b.setAttribute('aria-pressed', String(k === S.stan));
      b.hidden = M.loaded && k !== S.stan && !M.teas.some(t => t.main === k || t.extra === k); // стану без чаю в наявності не видно
    });
    $$('.mode').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
    buildTypes();
    const v = visibleLayout();
    if (S.panel && !v.sectors.some(x => x.s.key === S.panel)) S.panel = null;
    if (o.rebuild || layoutSig(v) !== W.sig) {
      const f = captureFocus(), svg = $('#wheel');
      const fade = !!W.sig && M.loaded && !reduceMotion.matches;
      if (fade) svg.classList.add('swap');
      buildWheel(v); buildPanel(v); buildPalate(v); buildTasteList(v);
      if (fade) requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove('swap')));
      restoreFocus(f);
    } else {
      paintWheel();
      if (o.panel) buildPanel(v);
    }
    paintModes(v);
    paintChips();
    if (o.list !== false) renderResults();
    const focusChosen = document.activeElement && document.activeElement.closest('#chosen');
    buildChosen();
    if (focusChosen) { const f = $('#chosen button'); (f || $('#resultsTitle')).focus({ preventScroll: true }); }
    $('#wheelHint').textContent = M.loaded && !v.sectors.length ? 'Для цього стану ще немає описів смаку. Чаї — у списку нижче.'
      : S.mode === 'simple'
      ? 'Торкнися смаку, щоб звузити список. Можна кілька.'
      : (W.geo && W.geo.wide ? 'Торкнися ноти на колі або сектора, щоб відкрити його ноти.' : 'Торкнися сектора, щоб відкрити його ноти.');
    askShow(true);
    askSize();
    syncURL();
    stickyCheck();
    if (M.loaded) announce(`Знайдено ${S.rows.length} ${teasWord(S.rows.length)}`);
  }

  let announceTimer = 0;
  function announce(text) {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => { $('#announce').textContent = text; }, 700);
  }

  /* ================= Дії ================= */
  function toggleKey(key) {
    const i = S.sel.indexOf(key);
    let on;
    if (i >= 0) { S.sel.splice(i, 1); on = false; }
    else {
      if (isSector(key)) S.sel = S.sel.filter(k => !M.sectorByKey.get(key).notes.includes(k));
      else {
        const c = M.cards.get(key);
        if (c && c.kind === 'aroma') S.sel = S.sel.filter(k => k !== c.sector);
      }
      S.sel.push(key); on = true;
    }
    track('taste_select', { taste: key, name: nameOf(key), selected: on, mode: S.mode === 'expert' ? 'znavtsi' : 'znaiomstvo' });
    update();
  }
  function isOff(key) { return M.loaded && !(S.counts.get(key) > 0) && !S.sel.includes(key); }
  function onKey(key, el) {
    if (isOff(key)) { showTip(el, nameOf(key), isSector(key) ? 'Поки немає чаю з цими смаками' : 'Поки немає чаю з цією нотою'); return; }
    hideTip();
    toggleKey(key);
  }
  function setStan(key) {
    S.stan = S.stan === key ? null : key;
    track('state_select', { state: S.stan || 'none' });
    update();
  }
  function setMode(mode) {
    if (S.mode === mode) return;
    S.mode = mode;
    if (mode === 'simple') { // ноти стають своїми секторами
      const next = [];
      S.sel.forEach(k => {
        const c = M.cards.get(k);
        const v = c && c.kind === 'aroma' ? c.sector : k;
        if (!next.includes(v)) next.push(v);
      });
      S.sel = next;
      S.panel = null;
    }
    track('mode_switch', { mode: mode === 'expert' ? 'znavtsi' : 'znaiomstvo' });
    update({ rebuild: true });
  }
  function openPanel(key) {
    S.panel = S.panel === key ? null : key;
    update({ list: false, panel: true });
    if (S.panel) {
      const p = $('#panel');
      const r = p.getBoundingClientRect();
      if (r.bottom > window.innerHeight) p.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
  }
  function resetAll() {
    S.sel = []; S.stan = null; S.types = []; S.gaba = false; S.open = null;
    track('state_select', { state: 'none' });
    update();
  }

  /* ================= Підказка нот ================= */
  let tipTimer = 0;
  function hintText(key) {
    if (isSector(key)) return M.sectorByKey.get(key).notes.map(id => M.cards.get(id).name).join(', ');
    return (M.cards.get(key) || {}).hint || '';
  }
  function showTip(el, title, text) {
    const tip = $('#tip');
    clearTimeout(tipTimer);
    tip.innerHTML = `<b>${esc(title)}</b>${esc(text)}`;
    tip.dataset.kind = 'hint';
    tip.hidden = false;
    const r = el.getBoundingClientRect(), tr = tip.getBoundingClientRect();
    let x = r.left + r.width / 2 - tr.width / 2, y = r.top - tr.height - 8;
    if (y < 8) y = r.bottom + 8;
    x = Math.max(8, Math.min(x, window.innerWidth - tr.width - 8));
    y = Math.max(8, Math.min(y, window.innerHeight - tr.height - 8));
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    tipTimer = setTimeout(hideTip, 3500);
  }
  function hideTip() { clearTimeout(tipTimer); const tip = $('#tip'); if (tip) tip.hidden = true; }
  function toast(text) {
    const tip = $('#tip');
    clearTimeout(tipTimer);
    tip.innerHTML = esc(text);
    tip.dataset.kind = 'toast';
    tip.hidden = false;
    const tr = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, (window.innerWidth - tr.width) / 2) + 'px';
    tip.style.top = (window.innerHeight - tr.height - 76) + 'px';
    tipTimer = setTimeout(hideTip, 3500);
  }

  let press = null, suppressClick = false, hoverTimer = 0;
  function keyTarget(e) {
    const el = e.target.closest('[data-key]');
    if (!el || el.classList.contains('tick')) return null;
    return el;
  }
  document.addEventListener('pointerdown', e => {
    suppressClick = false;
    const el = keyTarget(e);
    if (!el) { hideTip(); return; }
    press = { el, x: e.clientX, y: e.clientY, timer: setTimeout(() => {
      suppressClick = true;
      showTip(el, nameOf(el.dataset.key), isOff(el.dataset.key) ? (isSector(el.dataset.key) ? 'Поки немає чаю з цими смаками' : 'Поки немає чаю з цією нотою') : hintText(el.dataset.key));
    }, 500) };
  });
  const cancelPress = () => { if (press) { clearTimeout(press.timer); press = null; } };
  document.addEventListener('pointerup', cancelPress);
  document.addEventListener('pointercancel', cancelPress);
  document.addEventListener('pointermove', e => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) cancelPress();
  });
  document.addEventListener('contextmenu', e => { if (keyTarget(e)) e.preventDefault(); });
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = keyTarget(e);
    clearTimeout(hoverTimer);
    if (!el) return;
    hoverTimer = setTimeout(() => showTip(el, nameOf(el.dataset.key), hintText(el.dataset.key)), 450);
  });
  document.addEventListener('pointerout', e => {
    if (e.pointerType !== 'mouse') return;
    const el = keyTarget(e);
    if (el && !el.contains(e.relatedTarget)) { clearTimeout(hoverTimer); hideTip(); }
  });
  window.addEventListener('scroll', () => { const tip = $('#tip'); if (!tip.hidden && tip.dataset.kind === 'hint') hideTip(); }, { passive: true });

  /* ================= Події ================= */
  document.addEventListener('click', e => {
    if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
    const t = e.target;
    if (V.open && t.closest('#viewer') && !t.closest('button, img')) { viewerClose(); return; }
    if (C.open && t.closest('#cartScrim')) { cartClose(); return; }
    const seg = t.closest('#wheel .seg[role="button"]');
    if (seg) { onSeg(seg); return; }
    const tick = t.closest('#wheel .tick');
    if (tick) { const c = M.cards.get(tick.dataset.key); const g = c && $(`#wheel .seg.sec[data-key="${c.sector}"]`); if (g) onSeg(g); return; }
    const st = t.closest('.state');
    if (st) { setStan(st.dataset.stan); return; }
    const ty = t.closest('#types [data-vyd]');
    if (ty) { toggleType(ty.dataset.vyd); return; }
    if (t.closest('#types [data-gaba]')) { toggleGaba(); return; }
    const md = t.closest('.mode');
    if (md) { setMode(md.dataset.mode); return; }
    const sp = t.closest('#spinCtl [data-spin]');
    if (sp) { setSpin(sp.dataset.spin); return; }
    const sy = t.closest('#stylCtl [data-styl]');
    if (sy) { setStyl(sy.dataset.styl); return; }
    const ab = t.closest('#askIn [data-ask]');
    if (ab) { askClick(ab); return; }
    const chip = t.closest('button.chip[data-key]');
    if (chip) { onKey(chip.dataset.key, chip); return; }
    const rm = t.closest('[data-remove]');
    if (rm) {
      const k = rm.dataset.remove;
      if (k === 'stan') { S.stan = null; track('state_select', { state: 'none' }); update(); }
      else if (k === 'gaba') toggleGaba();
      else if (k.startsWith('vyd:')) toggleType(k.slice(4));
      else toggleKey(k);
      return;
    }
    const act = t.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'reset') { resetAll(); return; }
      if (a === 'close-panel') { const k = S.panel; openPanel(k); const g = $(`#wheel .seg.sec[data-key="${k}"]`); if (g) g.focus({ preventScroll: true }); return; }
      if (a === 'toggle') { toggleCard(act.closest('.tea').dataset.sku); return; }
      if (a === 'add') { cartAddFrom(act); return; }
      if (a === 'copy-sku') { copySkuFrom(act); return; }
      if (a === 'cart-open') { cartOpen(act); return; }
      if (a === 'cart-close') { cartClose(); return; }
      if (a === 'cart-inc' || a === 'cart-dec') { cartStep(act.closest('[data-key]').dataset.key, a === 'cart-inc' ? 1 : -1, a); return; }
      if (a === 'cart-rm') { cartRemove(act.closest('[data-key]').dataset.key); return; }
      if (a === 'cart-checkout') { cartCheckout(); return; }
      if (a === 'cart-copy') { cartCopy(act); return; }
      if (a === 'cart-clear') { cartClear(); return; }
      if (a === 'cart-undo') { cartUndo(); return; }
      if (a === 'snack') { snackAction(); return; }
      if (a === 'found-hide') { qClear(); $('#resultsTitle').focus({ preventScroll: true }); return; }
      if (a === 'foto-open') { viewerOpen(act.closest('[data-gallery]').dataset.gallery, act); return; }
      if (a === 'foto-pick') { pickFoto(act); return; }
      if (a === 'viewer-close') { viewerClose(); return; }
      if (a === 'viewer-prev') { viewerStep(-1); return; }
      if (a === 'viewer-next') { viewerStep(1); return; }
    }
    if (t.closest('#listToggle')) { S.listOpen = !S.listOpen; buildTasteList(); paintChips(); return; }
    if (t.closest('#stickyShow')) { const h = $('#resultsTitle'); h.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' }); h.focus({ preventScroll: true }); return; }
    const card = t.closest('#results .tea');
    // Згорнуту картку розгортає натискання будь-де, розгорнуту згортає натискання на назву (і кнопка «Згорнути»)
    if (card && !t.closest('a, button, input, label') && (!card.classList.contains('open') || t.closest('.tea-name'))) toggleCard(card.dataset.sku);
  });

  function onSeg(g) {
    const k = g.dataset.key;
    spinHold(6000);
    if (isOff(k)) { showTip(g, nameOf(k), isSector(k) ? 'Поки немає чаю з цими смаками' : 'Поки немає чаю з цією нотою'); return; }
    hideTip();
    if (g.dataset.ring === 'sec' && S.mode === 'expert') openPanel(k);
    else toggleKey(k);
  }

  document.addEventListener('change', e => {
    const inp = e.target.closest('.pack input');
    if (!inp) return;
    const card = inp.closest('.tea'), sku = card.dataset.sku;
    const t = M.teas.find(x => x.sku === sku);
    S.packs[sku] = Number(inp.value);
    const p = chosenPack(t);
    $('[data-brew]', card).textContent = brewText(p);
  });

  document.addEventListener('keydown', e => {
    if (C.open) {
      if (e.key === 'Escape') { e.preventDefault(); cartClose(); }
      else if (e.key === 'Tab') {
        const f = $$('#cart button, #cart a[href], #cart textarea, #cart [tabindex="0"]').filter(b => !b.closest('[hidden]') && !b.disabled);
        const k = f.indexOf(document.activeElement);
        if (k === -1 || (e.shiftKey && k === 0) || (!e.shiftKey && k === f.length - 1)) {
          e.preventDefault();
          f[e.shiftKey ? f.length - 1 : 0].focus();
        }
      }
      return;
    }
    if (V.open) {
      if (e.key === 'Escape') { e.preventDefault(); viewerClose(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); viewerStep(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); viewerStep(1); }
      else if (e.key === 'Tab') {
        const f = $$('#viewer button').filter(b => !b.closest('[hidden]'));
        const k = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
      return;
    }
    if (e.key === 'Escape') { hideTip(); if (S.panel && document.activeElement && document.activeElement.closest('#panel')) { const k = S.panel; openPanel(k); const g = $(`#wheel .seg.sec[data-key="${k}"]`); if (g) g.focus(); } return; }
    const g = e.target.closest && e.target.closest('#wheel .seg[role="button"]');
    if (!g) return;
    const list = $$(`#wheel .seg[data-ring="${g.dataset.ring}"]`);
    const i = list.indexOf(g);
    let j = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % list.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + list.length) % list.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = list.length - 1;
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSeg(g); return; }
    if (j == null) return;
    e.preventDefault();
    list.forEach(x => x.setAttribute('tabindex', '-1'));
    list[j].setAttribute('tabindex', '0');
    list[j].focus();
  });
  document.addEventListener('focusin', e => {
    const g = e.target.closest && e.target.closest('#wheel .seg[role="button"]');
    const f = $('#ovFocus'), fi = $('#ovFocusIn');
    if (!f) return;
    let visible = false;
    try { visible = g && g.matches(':focus-visible'); } catch (err) { visible = !!g; }
    const d = visible ? segPath(g) : '';
    f.setAttribute('d', d); fi.setAttribute('d', d);
  });
  document.addEventListener('focusout', e => {
    if (e.target.closest && e.target.closest('#wheel')) { const f = $('#ovFocus'), fi = $('#ovFocusIn'); if (f) { f.setAttribute('d', ''); fi.setAttribute('d', ''); } }
  });

  document.addEventListener('touchstart', e => {
    if (!V.open || e.touches.length !== 1) return;
    V.tx = e.touches[0].clientX; V.ty = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!V.open || !e.changedTouches.length) return;
    if (window.visualViewport && window.visualViewport.scale > 1.01) return; // збільшене фото гортає палець, а не перемикає
    const dx = e.changedTouches[0].clientX - V.tx, dy = e.changedTouches[0].clientY - V.ty;
    if (Math.abs(dx) > 50 && Math.abs(dy) < 60) viewerStep(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ================= Закріплена кнопка «Показати N чаїв» ================= */
  let stickyRaf = 0;
  function stickyCheck() {
    cancelAnimationFrame(stickyRaf);
    stickyRaf = requestAnimationFrame(() => {
      const b = $('#stickyShow'), h = $('#resultsTitle');
      const active = M.loaded && (S.stan || S.sel.length || S.types.length || S.gaba) && window.innerWidth < 960;
      const below = h.getBoundingClientRect().top > window.innerHeight - 64;
      b.hidden = !(active && below);
      if (!b.hidden) b.textContent = `Показати ${S.rows.length} ${teasWord(S.rows.length)}`;
    });
  }
  window.addEventListener('scroll', stickyCheck, { passive: true });
  window.addEventListener('resize', stickyCheck);

  /* ================= Адреса сторінки ================= */
  function readURL() {
    let q;
    try { q = new URLSearchParams(window.location.search); } catch (e) { return; }
    const st = (q.get('stan') || '').toLowerCase();
    if (M.stateByKey.has(st)) S.stan = st;
    if ((q.get('rezhym') || '').toLowerCase() === 'znavtsi') S.mode = 'expert';
    S.types = Array.from(new Set(toList(q.get('vyd'))));
    S.gaba = q.get('gaba') === '1';
    S.chaiURL = (q.get('chai') || '').trim() || null;
    const keys = toList(q.get('smaky')).filter(k => isSector(k) || M.cards.has(k));
    keys.forEach(k => {
      let v = k;
      const c = M.cards.get(k);
      if (S.mode === 'simple' && c && c.kind === 'aroma') v = c.sector;
      if (!S.sel.includes(v)) S.sel.push(v);
    });
    if (S.mode === 'expert') S.sel = S.sel.filter(k => !(M.cards.has(k) && S.sel.includes(M.cards.get(k).sector)));
  }
  function syncURL() {
    const parts = [];
    if (S.stan) parts.push('stan=' + S.stan);
    if (S.types.length) parts.push('vyd=' + S.types.map(encodeURIComponent).join(','));
    if (S.gaba) parts.push('gaba=1');
    if (S.mode === 'expert') parts.push('rezhym=znavtsi');
    if (S.sel.length) parts.push('smaky=' + S.sel.join(','));
    if (S.found) parts.push('chai=' + encodeURIComponent(S.found));
    const qs = parts.length ? '?' + parts.join('&') : '';
    try {
      if (window.location.search !== qs) window.history.replaceState(null, '', window.location.pathname + qs + window.location.hash);
    } catch (e) { /* у вбудованих переглядачах адресу можна не змінювати */ }
  }

  /* ================= Аналітика ================= */
  function track(event, params) {
    try { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event }, params || {})); } catch (e) { /* без аналітики */ }
    if (event === 'begin_checkout' && typeof window.fbq === 'function') {
      try { window.fbq('track', 'Lead', { content_ids: params.items.map(i => i.item_id), value: params.value, currency: 'UAH' }); } catch (e) { /* без пікселя */ }
    }
  }

  /* ================= Завантаження ================= */
  async function getJSON(url) {
    // без особливих налаштувань: для своїх файлів браузер іде з тими самими правами, що й сторінка,
    // а на чужий домен (Apps Script) кукі й так не надсилає
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  // Дані, вкладені в сторінку (<script type="application/json" id="…">), — для перегляду без запитів
  function inlineJSON(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }
  async function loadTeas() {
    const inline = inlineJSON('wheel-teas');
    if (inline) return inline;
    const key = 'sensetea-wheel:' + CONFIG.dataUrl;
    try {
      const c = JSON.parse(window.sessionStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < CONFIG.cacheMinutes * 60000) return c.d;
    } catch (e) { /* без кешу */ }
    const d = await getJSON(CONFIG.dataUrl);
    try { window.sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) { /* без кешу */ }
    return d;
  }

  function buildHints() {
    const box = $('#hints');
    box.innerHTML = M.sectors.map(s => `<span id="hint-${s.key}">${esc(hintText(s.key))}</span>`).join('') +
      Array.from(M.cards.values()).map(c => `<span id="hint-${c.key}">${esc(c.hint || '')}</span>`).join('');
  }

  function frameHeight() {
    if (window.parent === window || typeof ResizeObserver === 'undefined') return;
    let last = 0;
    new ResizeObserver(() => {
      const h = document.documentElement.scrollHeight;
      if (Math.abs(h - last) < 2) return;
      last = h;
      try { window.parent.postMessage({ type: 'sensetea-wheel:height', height: h }, '*'); } catch (e) { /* без батьківської сторінки */ }
    }).observe(document.body);
  }

  async function init() {
    $('#askLink').href = CONFIG.questionsTelegram;
    if (CONFIG.demoNote) { const n = $('#demoNote'); n.textContent = CONFIG.demoNote; n.hidden = false; }
    frameHeight();
    try {
      setupModel(inlineJSON('wheel-cards') || await getJSON(CONFIG.cardsUrl));
    } catch (e) {
      M.failed = true;
      $('#q').disabled = true;
      renderResults();
      return;
    }
    setupSearch();
    stylSetup();
    plSetup();
    spinSetup();
    askSetup();
    cartLoad();
    cartPaint();
    readURL();
    buildHints();
    update({ list: false, rebuild: true });
    if (typeof ResizeObserver !== 'undefined') {
      let lastW = $('#wheelBox').clientWidth, raf = 0;
      new ResizeObserver(() => {
        const w = $('#wheelBox').clientWidth;
        if (Math.abs(w - lastW) < 2) return;
        lastW = w;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { buildWheel(); });
      }).observe($('#wheelBox'));
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => buildWheel());
    const fotoP = getJSON(CONFIG.fotoUrl).catch(() => null);
    const opysP = getJSON(CONFIG.opysyUrl).catch(() => null);
    try {
      const d = await loadTeas();
      const list = Array.isArray(d) ? d : (d.teas || d.items || d.data || []);
      M.teas = list.map(normTea).filter(t => t.sku && t.packs.length);
      const f = await fotoP;
      if (f && typeof f === 'object') M.foto = { teas: f.teas && typeof f.teas === 'object' ? f.teas : {}, demo: Array.isArray(f.demo) ? f.demo : [] };
      const o = await opysP;
      if (o && o.teas && typeof o.teas === 'object') M.opys = o.teas;
      M.loaded = true;
    } catch (e) {
      M.failed = true;
      $('#q').disabled = true;
      qClose();
    }
    if (M.loaded) cartCheck();
    if (M.loaded && S.chaiURL) {
      const t = M.teas.find(x => x.sku.toLowerCase() === S.chaiURL.toLowerCase());
      if (t) { S.found = t.sku; S.open = t.sku; $('#q').value = t.display; $('#qClear').hidden = false; }
      else S.gone = S.chaiURL;
    }
    update();
    if (S.found) showFound(S.found, false);
    else if (S.gone) { const g = $('#results .found-gone'); if (g) g.scrollIntoView({ block: 'center' }); }
    if (M.loaded && !$('#qPop').hidden) qRender();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
