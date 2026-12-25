// Liest ABC mit abcjs ein, zeichnet die Noten und liefert die Töne je Stimme.
// Zeiteinheit überall: ganze Noten ab Liedanfang, Wiederholungen ausgeschrieben.
import abcjs from 'abcjs';
import { umbruch } from './umbruch.js';

const SATB = ['Sopran', 'Alt', 'Tenor', 'Bass'];
const MIN_SCALE = 0.65; // kleiner sind Noten nicht mehr lesbar
const RAND = 6;
const LUFT = 1.05; // Notenabstand gegenüber dem engsten Satz
const DEFAULT_QPM = 90; // falls das Lied kein Q: enthält

// Titel, Komponist und Stimmnamen stehen schon in der Oberfläche; am Handy kosten sie Platz.
const forScore = (abc) =>
  abc.replace(/^[TC]:.*\n?/gm, '').replace(/\s(?:name|nm|subname|snm|sname)=(?:"[^"]*"|\S+)/g, '')
    // abcjs lässt zwischen Wörtern keinen Mindestabstand: ~ hängt ein Leerzeichen an
    .replace(/^w:.*$/gm, (line) => line.replace(/([^\s\-_*|~:])(?=\s|$)/g, '$1~'));

const barOf = (el) => {
  const m = /abcjs-mm(\d+)/.exec(el.getAttribute('class') || '');
  return m ? +m[1] : null;
};

export function inspect(abc) {
  // Ohne K: liest abcjs jeden Buchstaben eines beliebigen Textes als Note
  if (!/^K:/m.test(abc)) throw new Error('Zeile K: fehlt');
  const tune = abcjs.renderAbc('*', abc)[0];
  const seq = tune?.lines?.length ? tune.setUpAudio({ chordsOff: true, qpm: DEFAULT_QPM }) : null;
  const tracks = (seq?.tracks || []).map((t) => ({
    name: t.find((e) => e.cmd === 'text')?.text,
    count: t.filter((e) => e.cmd === 'note').length,
  }));
  if (!tracks.some((t) => t.count)) throw new Error('Keine Noten gefunden');
  return {
    title: tune.metaText.title || 'Ohne Titel',
    composer: tune.metaText.composer || '',
    names: tracks.map((t, i) => t.name || (tracks.length === 4 ? SATB[i] : tracks.length === 1 ? 'Melodie' : `Stimme ${i + 1}`)),
    warnings: (tune.warnings || []).map((w) => w.replace(/<[^>]*>/g, '')),
  };
}

const parts = (tune) => tune.lines.filter((l) => l.staff);
const isNote = (el) => el.el_type === 'note' && !el.rest;

// Lässt nur eine Stimme stehen. Hat sie keinen eigenen Text, bekommt sie den der ersten Stimme mit Text.
function keepVoice(tune, voice) {
  const voicesOf = (line) => line.staff.flatMap((s) => s.voices);
  const hasText = (v) => parts(tune).some((l) => voicesOf(l)[v]?.some((el) => el.lyric));
  const count = Math.max(...parts(tune).map((l) => voicesOf(l).length));
  const donor = hasText(voice) ? -1 : [...Array(count).keys()].findIndex(hasText);
  for (const line of parts(tune)) {
    const voices = voicesOf(line);
    const staff = line.staff.find((s) => s.voices.includes(voices[voice]));
    if (!staff) continue;
    if (donor >= 0 && voices[donor]) lendLyrics(voices[donor], voices[voice]);
    staff.voices = [voices[voice]];
    for (const k of ['brace', 'bracket', 'connectBarLines']) delete staff[k];
    line.staff = [staff];
  }
}

// Überträgt Silben nach Einsatzzeit im Takt. Hält die Zielstimme aus, rutscht die Silbe an ihre letzte Note.
function lendLyrics(from, to) {
  const onsets = (voice) => {
    let bar = 0, time = 0, factor = 1;
    const out = [];
    for (const el of voice) {
      if (el.el_type === 'bar') { if (time > 0) { bar++; time = 0; } continue; }
      if (el.el_type !== 'note') continue;
      if (el.startTriplet) factor = el.tripletMultiplier ?? 1;
      if (isNote(el) && el.duration > 0) out.push({ el, at: bar * 1000 + time });
      time += (el.duration || 0) * factor;
      if (el.endTriplet) factor = 1;
    }
    return out;
  };
  const goal = onsets(to);
  for (const { el, at } of onsets(from)) {
    if (!el.lyric) continue;
    const hit = goal.findLast((g) => g.at <= at + 1e-4)?.el;
    if (!hit) continue;
    if (!hit.lyric) { hit.lyric = el.lyric.map((l) => ({ ...l })); continue; }
    el.lyric.forEach((l, verse) => {
      const old = hit.lyric[verse];
      if (!old) hit.lyric[verse] = { ...l };
      else if (l.syllable.trim()) { old.syllable = old.syllable.trimEnd() + (old.divider === '-' ? '' : ' ') + l.syllable; old.divider = l.divider; }
    });
  }
}

// Taktbreiten und Platz vor der ersten Note, gemessen am eng gezeichneten Lied
function measure(line) {
  const widths = [];
  const bars = []; // Nummer des Taktstrichs, an dem der Takt endet
  let start = null, prefix = 0, bar = 0, filled = false;
  for (const el of line.staff[0].voices[0]) {
    const x = el.abselem?.x;
    if (el.el_type === 'note' && start == null) { start = x; prefix = x - RAND; }
    if (el.el_type === 'note') filled = true;
    if (el.el_type !== 'bar') continue;
    if (filled) { widths.push(x - start); bars.push(bar); start = x; filled = false; }
    bar++;
  }
  return { widths, bars, prefix };
}

// Zeichnet die Noten so, dass Zeilen und Größe zu view = { width, height } passen.
// voice: nur diese Stimme zeichnen, -1 zeichnet alle. Die Töne enthalten immer alle.
export function draw(abc, target, view, voice, onNote) {
  const src = forScore(abc);
  const byChar = new Map();
  const render = (where, staffwidth, lineBreaks, only) => abcjs.renderAbc(where, src, {
    add_classes: true,
    staffwidth,
    paddingleft: RAND,
    paddingright: RAND,
    paddingtop: 6,
    paddingbottom: 6,
    selectTypes: ['note'],
    selectionColor: 'currentColor',
    format: { vocalfont: 'Vollkorn 15', tempofont: 'Vollkorn 14', measurefont: 'Vollkorn 12' },
    lineBreaks, // je Abschnitt eine Liste von Taktstrichen
    afterParsing: (tune) => { if (only >= 0) keepVoice(tune, only); },
    clickListener: (el) => byChar.has(el.startChar) && onNote(byChar.get(el.startChar)),
  })[0];
  const size = () => ['width', 'height'].map((k) => parseFloat(target.querySelector('svg').getAttribute(k)));
  const none = Array(src.length).fill([]);

  // Erst eng in einer Zeile zeichnen und messen, dann passend umbrechen
  const tight = render(target, 1, none, voice);
  const system = size()[1] / parts(tight).length;
  const ideal = view.width >= 760 && view.height >= 400 ? 1.25 : voice < 0 ? 0.85 : 1; // am Handy sollen zwei Takte nebeneinander passen
  let scale = Math.max(MIN_SCALE, Math.min(ideal, view.height / system));
  const avail = view.width / scale;
  const staffwidth = avail - 2 * RAND;
  const breaks = parts(tight).map((line) => {
    const { widths, bars, prefix } = measure(line);
    return umbruch(widths.map((w) => w * LUFT), prefix, staffwidth).map((i) => bars[i]);
  });
  const shown = render(target, staffwidth, breaks.concat(none), voice);
  const [width, height] = size();
  scale *= Math.min(1, avail / width); // ein einzelner Takt kann breiter sein als der Bildschirm

  // Töne immer aus dem vollständigen Lied
  const full = voice < 0 ? shown : render('*', 1, none, -1);
  const hasTempo = Boolean(full.metaText.tempo);
  const timing = (tune) => {
    const seq = tune.setUpAudio({ chordsOff: true, ...(hasTempo ? {} : { qpm: DEFAULT_QPM }) });
    tune.setTiming(hasTempo ? 0 : DEFAULT_QPM, 0);
    return seq;
  };
  const seq = timing(full);
  const total = seq.totalDuration;
  const last = full.noteTimings.at(-1).milliseconds;
  if (shown !== full) timing(shown);

  const notes = seq.tracks
    .flatMap((t, v) =>
      t.filter((e) => e.cmd === 'note' && e.duration > 0)
        .map((e) => ({ voice: v, pitch: e.pitch, start: e.start, end: e.start + e.duration, loud: e.volume / 105, char: e.startChar })))
    .sort((a, b) => a.start - b.start);
  for (const n of notes) if (!byChar.has(n.char)) byChar.set(n.char, n.start);

  const cursor = shown.noteTimings
    .filter((e) => e.type === 'event' && e.left != null)
    .map((e) => ({
      pos: (e.milliseconds / last) * total,
      bar: e.elements.flat().map(barOf).find((b) => b != null) ?? 0,
      left: e.left, top: e.top, width: e.width, height: e.height,
    }));

  const firstBar = full.getPickupLength() > 0 ? 0 : 1; // Auftakt zählt als Takt 0
  return {
    notes, cursor, total, width, height, scale,
    secPerWhole: last / 1000 / total,
    beat: full.getBeatLength(),
    beatsPerBar: Math.max(1, Math.round(full.getBeatsPerMeasure())),
    firstBar,
    lastBar: Math.max(...cursor.map((c) => c.bar)) + firstBar,
  };
}

// Abschnitt für „Takte wiederholen“; bei Wiederholungszeichen gilt der erste Durchgang.
export function barRange(song, from, to) {
  const a = song.cursor.findIndex((c) => c.bar + song.firstBar >= from);
  if (a < 0) return null;
  let b = a;
  while (b < song.cursor.length && song.cursor[b].bar + song.firstBar <= to && song.cursor[b].pos >= song.cursor[a].pos
    && (b === a || song.cursor[b].bar >= song.cursor[b - 1].bar)) b++;
  return { start: song.cursor[a].pos, end: song.cursor[b]?.pos ?? song.total };
}
