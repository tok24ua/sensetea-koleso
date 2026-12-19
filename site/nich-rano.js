/* SenseTea — нічний режим, рання частина (Юрій 19.12). Стоїть у <head> без defer: ще до першого малювання вирішує, день чи ніч,
   щоб сторінка не блимала денними кольорами. Решту (перемикач, шапка, монета) робить nich.js.
   Ніч — від кінця вечірніх сутінків до початку ранкових (сонце на 6° під обрієм), за небом місця відвідувача: для часового поясу
   Києва — координати Києва, для інших — довгота з поясу (15° на годину) і широта 50°. Вибір перемикачем діє до наступного
   світанку чи смеркання (localStorage, ключ sensetea-nich), далі сторінка знову перемикається сама.
   ?rezhym=nich чи ?rezhym=den в адресі — одразу потрібний вигляд (так само до наступної зміни), ?rezhym=sam — знову сам. */
(() => {
  'use strict';
  const H = document.documentElement, RAD = Math.PI / 180, KEY = 'sensetea-nich';
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    set(v) { try { if (v == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* приватний режим */ } }
  };
  function place() {
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* старий браузер */ }
    if (/Kiev|Kyiv|Zaporozhye|Uzhgorod|Simferopol/.test(tz)) return { lat: 50.45, lon: 30.52, kyiv: true };
    const y = new Date().getFullYear(), std = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
    return { lat: 50, lon: -std / 4, kyiv: false };
  }
  // Світанок і смеркання календарного дня day (рівняння сходу Сонця; −6° — громадянські сутінки)
  function dawnDusk(day, lat, lon) {
    const n = Math.round((Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12) - Date.UTC(2000, 0, 1, 12)) / 864e5);
    const Js = n - lon / 360, M = (357.5291 + 0.98560028 * Js) % 360;
    const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
    const L = (M + C + 180 + 102.9372) % 360;
    const Jt = 2451545 + Js + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * L * RAD);
    const sd = Math.sin(L * RAD) * Math.sin(23.4397 * RAD), cd = Math.cos(Math.asin(sd));
    const cw = (Math.sin(-6 * RAD) - Math.sin(lat * RAD) * sd) / (Math.cos(lat * RAD) * cd);
    if (cw > 1) return { allNight: true };
    if (cw < -1) return { allDay: true };
    const w = Math.acos(cw) / RAD, ms = j => (j - 2440587.5) * 864e5;
    return { dawn: ms(Jt - w / 360), dusk: ms(Jt + w / 360) };
  }
  // Що зараз за вікном і коли наступна зміна
  function sky(now = Date.now()) {
    const p = place(), d = new Date(now), t = dawnDusk(d, p.lat, p.lon);
    if (t.allNight) return { night: true, next: now + 864e5 };
    if (t.allDay) return { night: false, next: now + 864e5 };
    if (now < t.dawn) return { night: true, next: t.dawn };
    if (now < t.dusk) return { night: false, next: t.dusk };
    const tm = dawnDusk(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), p.lat, p.lon);
    return { night: true, next: tm.dawn || now + 864e5 };
  }
  function decide(now = Date.now()) {
    const s = sky(now), o = store.get();
    if (o && o.until > now && (o.mode === 'nich' || o.mode === 'den')) return { night: o.mode === 'nich', until: o.until };
    if (o) store.set(null);
    return { night: s.night, until: s.next };
  }
  // Вибір людини: діє до наступної зміни дня й ночі; збігся з небом — сторінка знову сама
  function choose(night) { const s = sky(); store.set(night === s.night ? null : { mode: night ? 'nich' : 'den', until: s.next }); }
  const rz = new URLSearchParams(location.search).get('rezhym');
  if (rz === 'nich' || rz === 'den') store.set({ mode: rz, until: sky().next });
  if (rz === 'sam') store.set(null);
  if (decide().night) H.classList.add('nich', 'nich-wait');
  window.__nichSky = { sky, decide, choose };
})();
