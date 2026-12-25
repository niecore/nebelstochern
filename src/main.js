import '@fontsource/vollkorn/400.css';
import '@fontsource/vollkorn/600.css';
import '@fontsource/vollkorn/700.css';
import qrcode from 'qrcode-generator';
import { decodeSong, songUrl, QR_COMFORT, QR_MAX } from './link.js';
import { barRange, draw, inspect } from './song.js';
import { Player } from './player.js';

const $ = (id) => document.getElementById(id);
const FARBEN = [
  ['#B3125A', '#F6D9E5'], ['#A34A00', '#FBE3CF'], ['#00706B', '#CFEBE8'], ['#2B45B8', '#DCE2FA'],
  ['#7A1FA2', '#EEDCF5'], ['#5D6300', '#E9EBC8'], ['#8A3B2E', '#F3DDD8'], ['#3D5566', '#DBE4EA'],
];
const ICON = { play: 'M9 4l19 12L9 28z', pause: 'M8 5h6v22H8zM18 5h6v22h-6z' };

const player = new Player();
let abc = '';
let song = null;
let voices = []; // { name, on, vol }
let solo = -1;
let drawnWidth = 0;
let current = null;

/* ---------- Lied öffnen ---------- */

function open(text) {
  const info = inspect(text); // wirft, wenn keine Noten drin sind
  closePlayer();
  abc = text;
  voices = info.names.map((name) => ({ name, on: true, vol: 70 }));
  solo = -1;
  $('titel').textContent = info.title;
  $('komponist').textContent = info.composer;
  document.title = `${info.title} – nebelstochern.de`;
  $('eingabe').hidden = true;
  $('spieler').hidden = false;
  buildVoices();
  render();
  setLoopUi(false);
  $('von').value = song.firstBar;
  $('bis').value = song.lastBar;
  $('blatt').scrollTop = 0;
}

function closePlayer() {
  player.reset();
  setTempo(100);
  showPlaying();
}

function showInput(text = '', error = '') {
  document.title = 'nebelstochern.de – Chorstimmen üben';
  player.pause();
  showPlaying();
  $('spieler').hidden = true;
  $('eingabe').hidden = false;
  $('abbrechen').hidden = !song;
  $('abc').value = text;
  showError(error);
}

function showError(text) {
  $('fehler').textContent = text;
  $('fehler').hidden = !text;
}

async function openFromHash() {
  if (location.hash.length < 2) return showInput();
  try {
    open(await decodeSong(location.hash));
  } catch (e) {
    console.error(e);
    song = null;
    showInput('', 'Dieser Link ist unvollständig oder beschädigt. Lass ihn dir noch einmal schicken und kopiere ihn ganz.');
  }
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('abc').value.trim();
  try {
    open(text);
    history.replaceState(null, '', await songUrl(text, location.href));
  } catch (err) {
    console.error(err);
    showError('Darin wurden keine Noten gefunden. ABC-Text beginnt meist mit X:1 und enthält eine Zeile K: mit der Tonart.');
  }
});
$('abbrechen').addEventListener('click', () => {
  $('eingabe').hidden = true;
  $('spieler').hidden = false;
  document.title = `${$('titel').textContent} – nebelstochern.de`;
  render();
});
$('aendern').addEventListener('click', () => showInput(abc));
addEventListener('hashchange', openFromHash);

/* ---------- Noten ---------- */

function render() {
  const width = Math.min($('blatt').clientWidth - 16, 1200);
  if (width <= 0) return;
  drawnWidth = width;
  song = draw(abc, $('noten'), width, (pos) => { player.seek(pos); follow(true); });
  player.load(song);
  current = null;
  paintVoices();
  follow(true);
}

new ResizeObserver(() => {
  if ($('spieler').hidden || !song) return;
  if (Math.min($('blatt').clientWidth - 16, 1200) !== drawnWidth) render();
}).observe($('blatt'));

function follow(force = false) {
  if (!song) return;
  const pos = player.position + 1e-6;
  const c = song.cursor.findLast((x) => x.pos <= pos) ?? song.cursor[0];
  if (c === current && !force) return;
  const newLine = !current || c.top !== current.top;
  current = c;
  const m = $('marke');
  m.hidden = false;
  m.style.width = `${c.width + 12}px`;
  m.style.height = `${c.height + 12}px`;
  m.style.transform = `translate(${c.left - 6}px, ${c.top - 6}px)`;
  if (newLine) $('blatt').scrollTop = Math.max(0, c.top - 16);
}

/* ---------- Stimmen ---------- */

const audible = (i) => (solo >= 0 ? solo === i : voices[i].on);

function buildVoices() {
  $('stimmen').replaceChildren(...voices.map((v, i) => {
    const [ton, hell] = FARBEN[i % FARBEN.length];
    const row = document.createElement('div');
    row.className = 'stimme';
    row.style.setProperty('--ton', ton);
    row.style.setProperty('--ton-hell', hell);
    const fill = Object.assign(document.createElement('div'), { className: 'fuellung' });
    const name = Object.assign(document.createElement('button'), { className: 'name', textContent: v.name, title: v.name });
    const vol = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: v.vol });
    vol.setAttribute('aria-label', `Lautstärke ${v.name}`);
    const s = Object.assign(document.createElement('button'), { className: 'solo', textContent: 'Solo' });
    s.setAttribute('aria-label', `Solo ${v.name}`);
    name.onclick = () => {
      if (solo >= 0) { solo = -1; v.on = true; } else v.on = !v.on;
      paintVoices();
    };
    vol.oninput = () => { v.vol = +vol.value; paintVoices(); };
    s.onclick = () => { solo = solo === i ? -1 : i; paintVoices(); };
    row.append(fill, name, vol, s);
    return row;
  }));
}

function paintVoices() {
  [...$('stimmen').children].forEach((row, i) => {
    const on = audible(i);
    row.classList.toggle('aus', !on);
    row.querySelector('.fuellung').style.width = `calc(116px + (100% - 200px) * ${voices[i].vol / 100})`;
    row.querySelector('.name').setAttribute('aria-pressed', on);
    row.querySelector('.solo').setAttribute('aria-pressed', solo === i);
    for (const el of $('noten').querySelectorAll(`.abcjs-v${i}:is(.abcjs-note, .abcjs-rest, .abcjs-beam-elem)`)) {
      el.style.color = FARBEN[i % FARBEN.length][0];
      el.style.fill = 'currentColor';
      el.style.opacity = on ? '' : '0.28';
    }
  });
  player.setLevels(voices.map((v, i) => (audible(i) ? v.vol / 100 : 0)));
}

/* ---------- Abspielen ---------- */

let wakeLock = null;
function showPlaying() {
  const on = player.playing;
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Abspielen');
  $('play').querySelector('path').setAttribute('d', on ? ICON.pause : ICON.play);
  if (on) navigator.wakeLock?.request('screen').then((w) => { if (player.playing) wakeLock = w; else w.release(); }, () => {});
  else { wakeLock?.release(); wakeLock = null; }
}
function frame() {
  if (!player.playing) return;
  follow();
  requestAnimationFrame(frame);
}
function toggle() {
  if (player.playing) player.pause();
  else player.play();
  showPlaying();
  frame();
}
player.onstop = () => { showPlaying(); follow(true); };
$('play').addEventListener('click', toggle);
$('anfang').addEventListener('click', () => { player.seek(player.loop?.start ?? 0); follow(true); });
addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || $('spieler').hidden || $('teilen-dialog').open || e.target.closest('button, input')) return;
  e.preventDefault();
  toggle();
});

function setTempo(p) {
  $('tempo').value = p;
  $('tempo-wert').textContent = `${p} %`;
  player.setTempo(p / 100);
}
$('tempo').addEventListener('input', () => setTempo(+$('tempo').value));
$('einzaehlen').addEventListener('change', () => { player.countIn = $('einzaehlen').checked; });

function setLoopUi(on) {
  $('wiederholen').setAttribute('aria-pressed', on);
  $('schleife').hidden = !on;
  applyLoop();
}
function applyLoop() {
  if ($('schleife').hidden) return player.setLoop(null);
  const clamp = (v, d) => Math.min(song.lastBar, Math.max(song.firstBar, Number.isFinite(v) ? v : d));
  const from = clamp(parseInt($('von').value, 10), song.firstBar);
  const to = Math.max(from, clamp(parseInt($('bis').value, 10), song.lastBar));
  $('von').value = from;
  $('bis').value = to;
  player.setLoop(barRange(song, from, to));
  follow(true);
}
$('wiederholen').addEventListener('click', () => setLoopUi($('schleife').hidden));
$('von').addEventListener('change', applyLoop);
$('bis').addEventListener('change', applyLoop);

/* ---------- Teilen ---------- */

let shareLink = '';
function drawQr(url) {
  const canvas = $('qr');
  const fits = url.length <= QR_MAX;
  canvas.hidden = $('qr-speichern').hidden = !fits;
  if (!fits) return;
  const qr = qrcode(0, 'L');
  qr.addData(url, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const px = Math.ceil(1400 / (n + 8));
  canvas.width = canvas.height = (n + 8) * px;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + 4) * px, (y + 4) * px, px, px);
}
$('teilen').addEventListener('click', async () => {
  shareLink = await songUrl(abc, location.href);
  drawQr(shareLink);
  const n = shareLink.length.toLocaleString('de-DE');
  $('qr-info').textContent = shareLink.length > QR_MAX
    ? `Das Lied ist zu lang für einen QR-Code (${n} Zeichen). Der Link funktioniert.`
    : shareLink.length > QR_COMFORT
      ? `Der QR-Code ist sehr fein (${n} Zeichen). Drucke ihn groß oder verschicke den Link.`
      : 'Mit der Handykamera scannen oder den Link verschicken.';
  $('kopieren').textContent = 'Link kopieren';
  $('senden').hidden = !navigator.share;
  $('teilen-dialog').showModal();
});
$('kopieren').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareLink);
    $('kopieren').textContent = 'Link kopiert';
  } catch {
    prompt('Link kopieren:', shareLink); // ohne https gibt es keinen Zugriff auf die Zwischenablage
  }
});
$('senden').addEventListener('click', () => navigator.share({ title: $('titel').textContent, url: shareLink }).catch(() => {}));
$('qr-speichern').addEventListener('click', () => {
  const a = document.createElement('a');
  a.download = `QR ${$('titel').textContent.replace(/[^\p{L}\p{N} _-]/gu, '')}.png`;
  a.href = $('qr').toDataURL('image/png');
  a.click();
});
$('schliessen').addEventListener('click', () => $('teilen-dialog').close());

// Erst die Schrift laden, damit abcjs den Liedtext richtig ausmisst
Promise.race([
  Promise.all([document.fonts.load('600 16px Vollkorn'), document.fonts.load('400 16px Vollkorn')]),
  new Promise((r) => setTimeout(r, 1500)),
]).catch(() => {}).then(openFromHash);
