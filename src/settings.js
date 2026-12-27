// #/settings: look, board, sound, language, and the dangerous stuff (reset) kept out of everyday pages.
import { store, save, resetAll } from './store.js';
import { L, setLang } from './i18n.js';
import { icon } from './icons.js';
import { confirmBox } from './ui.js';
import { sfx } from './fx.js';
import { miniBoard } from './mini.js';

const dark = matchMedia('(prefers-color-scheme: dark)');
/** Push settings onto <html> so CSS can react: data-theme, data-board, data-motion, plus the language. */
export function applyPrefs() {
  const d = document.documentElement;
  d.dataset.theme = store.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : store.theme;
  d.dataset.board = store.boardTheme || 'koran';
  d.dataset.motion = store.motion || 'full';
  setLang(store.lang);
}
dark.addEventListener('change', () => store.theme === 'auto' && applyPrefs());

export const BOARDS = [['koran', { id: 'Klub', en: 'Club' }], ['kayu', { id: 'Kayu', en: 'Wood' }], ['hijau', { id: 'Hijau', en: 'Green' }], ['biru', { id: 'Biru', en: 'Blue' }], ['abu', { id: 'Abu-abu', en: 'Grey' }]];
const SAMPLE = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';

// Chrome and Android hand us an install prompt to fire from a button; iPhone only has Share > Add to Home Screen
let installPrompt = null;
addEventListener('beforeinstallprompt', (e) => { installPrompt = e; });
const installed = () => matchMedia('(display-mode: standalone)').matches;

export function settingsScreen(app, onChange) {
  const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, label, ic]) => `<button data-v="${v}" class="${String(store[key]) === String(v) ? 'on' : ''}">${ic ? icon(ic) : ''}${label}</button>`).join('')}</div>`;
  const row = (title, desc, control) => `<div class="set-row"><div><b>${title}</b><p class="muted small">${desc}</p></div>${control}</div>`;
  const draw = () => {
    app.innerHTML = `<section class="page settings">
      <div class="page-head"><div class="grow"><p class="kicker">${L('Atur sesukamu', 'Make it yours')}</p><h1>${L('Pengaturan', 'Settings')}</h1></div></div>
      <div class="set-cols scroll fill">
        <div class="set-col">
          <section class="set-block"><h2>${L('Tampilan', 'Look')}</h2>
            ${row(L('Tema', 'Theme'), L('Mode gelap enak buat main malam-malam.', 'Dark mode is easier on the eyes at night.'),
              seg('theme', [['light', L('Terang', 'Light'), 'sun'], ['dark', L('Gelap', 'Dark'), 'moon'], ['auto', L('Ikut HP', 'System'), 'gear']]))}
            ${row(L('Animasi', 'Animation'), L('Hemat: halaman langsung muncul tanpa efek. Cocok buat HP yang lemot.', 'Calm: pages appear without effects. Good for slower phones.'),
              seg('motion', [['full', L('Penuh', 'Full')], ['calm', L('Hemat', 'Calm')]]))}
          </section>
          <section class="set-block"><h2>${L('Papan', 'Board')}</h2>
            <div class="board-pick">${BOARDS.map(([v, name]) => `<button data-board="${v}" class="${store.boardTheme === v ? 'on' : ''}"><span class="swatch" data-board="${v}">${miniBoard(SAMPLE)}</span><small>${L(name)}</small></button>`).join('')}</div>
            ${row(L('Koordinat', 'Coordinates'), L('Huruf a–h dan angka 1–8 di pinggir papan. Bantu hafal nama petak.', 'Letters a–h and numbers 1–8 on the edge. Helps you learn square names.'),
              seg('coords', [[true, L('Tampil', 'Show')], [false, L('Sembunyi', 'Hide')]]))}
            ${row(L('Titik langkah', 'Move dots'), L('Pas bidak dipegang, petak tujuannya ditandai titik.', 'When you pick up a piece, its legal squares get a dot.'),
              seg('dests', [[true, L('Tampil', 'Show')], [false, L('Sembunyi', 'Hide')]]))}
          </section>
        </div>
        <div class="set-col">
          <section class="set-block"><h2>${L('Suara & bahasa', 'Sound & language')}</h2>
            ${row(L('Suara', 'Sound'), L('Bunyi langkah, skak, dan stempel.', 'Move, check and stamp sounds.'),
              seg('muted', [[false, L('Nyala', 'On'), 'sound'], [true, L('Mati', 'Off'), 'mute']]))}
            ${row(L('Bahasa', 'Language'), L('Istilah catur yang umum (blunder, opening, rating) tetap pakai bahasa Inggris.', 'Common chess terms stay in English either way.'),
              seg('lang', [['id', 'Indonesia'], ['en', 'English']]))}
          </section>
          <section class="set-block"><h2>${L('Data', 'Data')}</h2>
            <p class="small">${L('Progresmu tersimpan di browser ini. Kalau masuk akun, progresnya ikut tersimpan di server dan bisa dibuka di HP lain.', 'Your progress lives in this browser. Sign in and it is also kept on the server, so it follows you to other devices.')}</p>
            ${row(L('Pasang di HP / laptop', 'Install the app'), installed() ? L('Udah kepasang. Main lawan bot tetap jalan tanpa internet.', 'Installed. Bot games work without internet.')
              : L('Jadi ikon di layar utama, dan main lawan bot tetap jalan tanpa internet. iPhone: tombol Share, lalu "Add to Home Screen".', 'Get a home-screen icon, and bot games keep working offline. iPhone: Share, then "Add to Home Screen".'),
              installPrompt && !installed() ? `<button class="btn primary" data-install>${icon('check')} ${L('Pasang', 'Install')}</button>` : '')}
            <div class="row"><a class="btn" href="#/account">${icon('user')} ${L('Akun', 'Account')}</a><button class="btn" data-tour>${icon('play')} ${L('Ulangi tur perkenalan', 'Replay the intro tour')}</button></div>
            <div class="danger-zone"><div><b>${L('Hapus semua progres', 'Erase all progress')}</b><p class="muted small">${L('Rating puzzle, mahkota, unit yang lulus, dan run Climb hilang. Pengaturan di halaman ini tetap.', 'Puzzle rating, crowns, passed units and Climb runs are gone. Settings on this page stay.')}</p></div>
              <button class="btn danger" data-reset>${icon('reset')} ${L('Hapus progres', 'Erase progress')}</button></div>
          </section>
        </div>
      </div></section>`;
  };
  draw();
  app.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.board) { store.boardTheme = b.dataset.board; save(); applyPrefs(); sfx('move'); app.querySelectorAll('.board-pick button').forEach((x) => x.classList.toggle('on', x === b)); return; }
    if (b.hasAttribute('data-install')) { await installPrompt.prompt(); installPrompt = null; draw(); return; }
    if (b.hasAttribute('data-tour')) { store.onboarded = false; save(); location.hash = '#/'; return; }
    if (b.hasAttribute('data-reset')) {
      if (await confirmBox({ title: L('Hapus semua progres?', 'Erase all progress?'), text: L('Semua mahkota, rating puzzle, unit yang lulus, dan run Climb bakal hilang. Ini nggak bisa dibatalkan.', 'All crowns, puzzle rating, passed units and Climb runs will be gone. This cannot be undone.'),
        ok: L('Hapus semua', 'Erase all'), cancel: L('Batal', 'Cancel'), danger: true, icon: 'reset', mood: 'sad' })) resetAll();
      return;
    }
    const s = b.closest('.seg');
    if (!s) return;
    const k = s.dataset.k, raw = b.dataset.v;
    store[k] = raw === 'true' ? true : raw === 'false' ? false : raw;
    save(); applyPrefs();
    if (k !== 'muted') sfx('pop');
    onChange?.(k);
    if (k === 'lang') return; // the caller redraws everything
    s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  };
  return () => { app.onclick = null; };
}
