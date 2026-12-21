/* SenseTea — нічний режим, рання частина. Стоїть у <head> без defer: ще до першого малювання вирішує, день чи ніч, щоб сторінка
   не блимала денними кольорами. Решту (перемикач, шапка, монета) робить nich.js.
   Ніч — лише за кліком на перемикач (Юрій 21.12, 22:28: «Перемикач день-ніч все-таки зроби тільки при кліку. Не прив'язуйся
   до налаштувань телефону»): без кліку — день, хоч би яка пора доби й тема пристрою. Вибір запам'ятовується на цьому пристрої
   (localStorage, ключ sensetea-nich-v2: 'nich' — ніч; немає — день). ?rezhym=nich чи ?rezhym=den в адресі — потрібний вигляд
   лише для цього відкриття, вибору покупця не змінює. Раніше (19.12) ніч вмикалась сама — за небом і темою пристрою; скасовано. */
(() => {
  'use strict';
  const H = document.documentElement, KEY = 'sensetea-nich-v2';
  try { localStorage.removeItem('sensetea-nich'); } catch (e) { /* старий самостійний режим 19.12 — прибираємо */ }
  const store = {
    get() { try { return localStorage.getItem(KEY) === 'nich'; } catch (e) { return false; } },
    set(n) { try { if (n) localStorage.setItem(KEY, 'nich'); else localStorage.removeItem(KEY); } catch (e) { /* приватний режим */ } }
  };
  const rz = new URLSearchParams(location.search).get('rezhym');
  const night = rz === 'nich' ? true : rz === 'den' ? false : store.get();
  // Уночі картинки шапки — одразу: нічне небо й кремова монета починають вантажитись ще до розбору сторінки, а рядок
  // у index.html просто після шапки підставляє їх (early). Без цього на повільному телефоні нічна шапка з'являлась лише після
  // wheel.js, на кілька секунд пізніше за денну (перевірка 19.12: найбільший малюнок уночі 4,7 с проти 1,8 с удень).
  // Монету не перемальовуємо — це готовий файл, той самий, що ставить nich.js.
  const N = { scene: 'hero-nich.svg', still: 'hero-nich-bez-rukhu.svg', coin: 'moneta/sensetea-coin-svitlyi-nastii.svg' };
  function preload() {
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const href of [still ? N.still : N.scene, N.coin]) { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'image'; l.href = href; document.head.appendChild(l); }
  }
  function early() {
    if (!H.classList.contains('nich')) return;
    const src = document.querySelector('.hero picture source'), img = document.querySelector('.hero .scene'), coin = document.querySelector('.hero .coin'), tc = document.querySelector('meta[name="theme-color"]');
    if (src) src.setAttribute('srcset', N.still);
    if (coin) coin.setAttribute('src', N.coin);
    if (tc) tc.setAttribute('content', '#2B1D16');
    if (img) { img.addEventListener('load', () => H.classList.remove('nich-wait'), { once: true }); img.setAttribute('src', N.scene); }
  }
  if (night) { H.classList.add('nich', 'nich-wait'); preload(); }
  window.__nichSky = { night, choose: store.set, early };
})();
