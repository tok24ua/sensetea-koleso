/**
 * Відгуки про чай для сайту SenseTea (колесо смаків, згодом інтернет-магазин).
 *
 * Додається до скрипта Головної таблиці окремим файлом поруч із Vitryna.gs і читає аркуш «Відгуки».
 * На сайт ідуть лише рядки зі статусом «показувати» і позначкою «Згода автора».
 * ID нових відгуків (V-0004, V-0005, …) ставиться сам під час першого читання. За ID відгук впізнають
 * і колесо, і майбутній магазин, тому той самий відгук ніде не задвоїться.
 *
 * Як підключити: у Vitryna.gs, у функції doGet, рядок
 *     json = JSON.stringify(buildVitryna_());
 * замінити трьома рядками:
 *     const data = buildVitryna_();
 *     data.reviews = vidhukyForSite_();
 *     json = JSON.stringify(data);
 * і розгорнути нову версію (Розгорнути → Керувати розгортаннями → олівець → Нова версія).
 * Адреса веб-застосунку не змінюється.
 */
const VIDHUKY_SHEET = 'Відгуки';
// Колонки аркуша «Відгуки» (з нуля): A ID, B Дата, C Код серії або артикул, D Чай (авто), E Ім'я на сайті,
// F Відгук, G Оцінка 1–5, H Джерело, I Статус, J Згода автора, K Відповідь SenseTea, L Примітка (на сайт не йде).
const VID = { id: 0, date: 1, key: 2, name: 4, text: 5, rating: 6, source: 7, status: 8, consent: 9, reply: 10 };

function vidhukyForSite_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(VIDHUKY_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getValues();
  vidhukyIds_(sheet, rows);
  const tz = Session.getScriptTimeZone();
  const out = [];
  rows.forEach(function (r) {
    if (String(r[VID.status]).trim().toLowerCase() !== 'показувати') return;
    if (r[VID.consent] !== true) return;
    const text = String(r[VID.text] || '').trim();
    const key = String(r[VID.key] || '').trim().toUpperCase();
    if (!text || !key) return;
    const rating = Number(r[VID.rating]);
    out.push({
      id: String(r[VID.id]),
      key: key,
      date: r[VID.date] instanceof Date ? Utilities.formatDate(r[VID.date], tz, 'yyyy-MM-dd') : String(r[VID.date] || ''),
      name: String(r[VID.name] || '').trim(),
      text: text,
      rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null,
      source: String(r[VID.source] || '').trim(),
      reply: String(r[VID.reply] || '').trim()
    });
  });
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return out;
}

// Ставить ID рядкам, де вже є текст відгуку, а ID ще немає. Наявні ID не змінює.
function vidhukyIds_(sheet, rows) {
  const missing = rows.some(function (r) { return !r[VID.id] && String(r[VID.text]).trim(); });
  if (!missing) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    let n = 0;
    rows.forEach(function (r) {
      const m = /^V-(\d+)$/.exec(String(r[VID.id]));
      if (m) n = Math.max(n, Number(m[1]));
    });
    rows.forEach(function (r) {
      if (!r[VID.id] && String(r[VID.text]).trim()) { n++; r[VID.id] = 'V-' + ('000' + n).slice(-4); }
    });
    sheet.getRange(2, 1, rows.length, 1).setValues(rows.map(function (r) { return [r[VID.id]]; }));
  } finally {
    lock.releaseLock();
  }
}

// Перевірка в редакторі скрипта: вибрати testVidhuky → «Виконати» → «Журнал виконання».
function testVidhuky() {
  Logger.log(JSON.stringify(vidhukyForSite_(), null, 2));
}
