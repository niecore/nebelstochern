import '@fontsource/vollkorn/400.css';
import '@fontsource/vollkorn/600.css';
import '@fontsource/vollkorn/700.css';
import qrcode from 'qrcode-generator';
import { decodeSong, songUrl, QR_COMFORT, QR_MAX } from './link.js';
import { barRange, draw, inspect } from './song.js';
import { Player } from './player.js';

const $ = (id) => document.getElementById(id);
const FARBEN = ['#B3125A', '#A34A00', '#00706B', '#2B45B8', '#7A1FA2', '#5D6300', '#8A3B2E', '#3D5566'];
// Die Farbstärke der Noten zeigt die Lautstärke
const STUFEN = [
  { gain: 0, opacity: 0.18 },
  { gain: 0.35, opacity: 0.45 },
  { gain: 0.8, opacity: 1 },
];
const [AUS, LEISE, LAUT] = [0, 1, 2];
const ICON = { play: 'M9 4l19 12L9 28z', pause: 'M8 5h6v22H8zM18 5h6v22h-6z' };

const player = new Player();
let abc = '';
let song = null;
let voices = []; // { name, stufe }
let mine = -1; // die eigene Stimme, -1: noch keine gewählt
let mode = 'mitsingen';
let drawnFor = '';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let current = null;

/* ---------- Lied öffnen ---------- */

function open(text) {
  const info = inspect(text); // wirft, wenn keine Noten drin sind
  closePlayer();
  abc = text;
  voices = info.names.map((name) => ({ name, stufe: LAUT }));
  mine = -1;
  showPanel(false);
  $('titel').textContent = info.title;
  $('komponist').textContent = info.composer;
  document.title = `${info.title} – nebelstochern.app`;
  $('eingabe').hidden = true;
  $('spieler').hidden = false;
  buildVoices();
  render();
  setLoopUi(false);
  $('von').value = song.firstBar;
  $('bis').value = song.lastBar;
  $('blatt').scrollTo(0, 0);
}

function closePlayer() {
  player.reset();
  setTempo(100);
  showPlaying();
}

function showInput(text = '', error = '') {
  document.title = 'nebelstochern.app – Chorstimmen üben';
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
  document.title = `${$('titel').textContent} – nebelstochern.app`;
  render();
});
$('aendern').addEventListener('click', () => showInput(abc));
addEventListener('hashchange', openFromHash);

/* ---------- Noten ---------- */

function render() {
  const view = { width: $('blatt').clientWidth, height: $('blatt').clientHeight };
  if (!view.width) return;
  drawnFor = `${view.width}x${view.height}`;
  song = draw(abc, $('noten'), view, shownVoice(), (pos) => { player.seek(pos); follow(true); });
  const svg = $('noten').querySelector('svg');
  svg.setAttribute('viewBox', `0 0 ${song.width} ${song.height}`);
  for (const el of [svg, $('noten')]) {
    el.style.width = `${song.width * song.scale}px`;
    el.style.height = `${song.height * song.scale}px`;
  }
  player.load(song);
  current = null;
  paintVoices();
  follow(true);
}

let resizing = 0;
new ResizeObserver(() => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    if (!$('spieler').hidden && song && drawnFor !== `${$('blatt').clientWidth}x${$('blatt').clientHeight}`) render();
  }, 120);
}).observe($('blatt'));

// Kommt eine neue Zeile dran, rückt sie nach oben. Dazwischen steht das Blatt still.
function follow(force = false) {
  if (!song) return;
  const pos = player.position + 1e-6;
  const c = song.cursor.findLast((x) => x.pos <= pos) ?? song.cursor[0];
  if (c === current && !force) return;
  const newLine = c.top !== current?.top;
  current = c;
  const s = song.scale;
  const m = $('marke');
  m.hidden = false;
  m.style.width = `${c.width * s + 12}px`;
  m.style.height = `${c.height * s + 12}px`;
  m.style.transform = `translate(${c.left * s - 6}px, ${c.top * s - 6}px)`;
  if (newLine || force) $('blatt').scrollTo({ top: c.top === song.cursor[0].top ? 0 : c.top * s - 8, behavior: calm.matches ? 'instant' : 'smooth' });
}

/* ---------- Stimmen ---------- */

// Die Modi bestimmen Lautstärken und Notenbild
const MODI = {
  lernen: { ich: LAUT, andere: AUS },
  mitsingen: { ich: LAUT, andere: LEISE },
  auswendig: { ich: AUS, andere: LAUT },
};

function choose(voice, next = 'mitsingen') {
  const before = shownVoice();
  mine = voice;
  mode = next;
  voices.forEach((v, i) => {
    v.stufe = mine < 0 ? LAUT : MODI[mode][i === mine ? 'ich' : 'andere'];
  });
  paintPractice();
  if (shownVoice() !== before) render();
  else paintVoices();
}
const shownVoice = () => (mine >= 0 && mode === 'lernen' ? mine : -1);

function paintPractice() {
  $('uebung').hidden = voices.length < 2;
  $('wahl').hidden = mine >= 0;
  $('modi').hidden = mine < 0;
  if (mine < 0) return;
  $('modi').style.setProperty('--ton', FARBEN[mine % FARBEN.length]);
  $('meine').textContent = voices[mine].name;
  $('meine').setAttribute('aria-label', `Meine Stimme: ${voices[mine].name}. Ändern`);
  for (const b of $('modi').querySelectorAll('[data-modus]')) b.setAttribute('aria-pressed', b.dataset.modus === mode);
}
$('meine').addEventListener('click', () => { choose(-1); $('knoepfe').firstChild.focus(); });
for (const b of $('modi').querySelectorAll('[data-modus]')) b.addEventListener('click', () => choose(mine, b.dataset.modus));

function buildVoices() {
  $('knoepfe').replaceChildren(...voices.map((v, i) => {
    const chip = Object.assign(document.createElement('button'), { className: 'chip', textContent: v.name, title: v.name });
    chip.style.setProperty('--ton', FARBEN[i % FARBEN.length]);
    chip.onclick = () => { choose(i); $('meine').focus(); };
    return chip;
  }));
  paintPractice();
}

function paintVoices() {
  const only = shownVoice();
  const ownText = mine >= 0 && $('noten').querySelector(`.abcjs-v${mine} .abcjs-lyric, .abcjs-lyric.abcjs-v${mine}`);
  voices.forEach((v, i) => {
    const stufe = STUFEN[v.stufe];
    if (only >= 0 && only !== i) return;
    for (const el of $('noten').querySelectorAll(`.abcjs-v${only >= 0 ? 0 : i}:is(.abcjs-note, .abcjs-rest, .abcjs-beam-elem)`)) {
      el.style.color = FARBEN[i % FARBEN.length];
      el.style.fill = 'currentColor';
      // Steht der Text nur bei einer anderen Stimme, bleibt er lesbar
      for (const part of el.children.length ? el.children : [el]) {
        const keep = mine >= 0 && !ownText && part.matches('.abcjs-lyric');
        part.style.opacity = keep ? '' : stufe.opacity;
      }
    }
  });
  player.setLevels(voices.map((v) => STUFEN[v.stufe].gain));
}

// Am Handy liegen die Regler zugeklappt unter der Leiste
function showPanel(on) {
  $('regler').classList.toggle('offen', on);
  $('mehr').setAttribute('aria-expanded', on);
}
$('mehr').addEventListener('click', () => showPanel(!$('regler').classList.contains('offen')));
$('blatt').addEventListener('click', () => showPanel(false));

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
      : '';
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
