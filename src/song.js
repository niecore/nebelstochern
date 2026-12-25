// Liest ABC mit abcjs ein, zeichnet die Noten und liefert die Töne je Stimme.
// Zeiteinheit überall: ganze Noten ab Liedanfang, Wiederholungen ausgeschrieben.
import abcjs from 'abcjs';

const SATB = ['Sopran', 'Alt', 'Tenor', 'Bass'];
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

export function draw(abc, target, width, onNote) {
  const src = forScore(abc);
  let byChar = new Map();
  const tune = abcjs.renderAbc(target, src, {
    add_classes: true,
    staffwidth: width - 12,
    paddingleft: 6,
    paddingright: 6,
    paddingtop: 6,
    paddingbottom: 6,
    selectTypes: ['note'],
    selectionColor: 'currentColor',
    format: { vocalfont: 'Vollkorn 15', tempofont: 'Vollkorn 14', measurefont: 'Vollkorn 12' },
    wrap: { minSpacing: 1.2, maxSpacing: 3, preferredMeasuresPerLine: width < 560 ? 2 : 4 },
    clickListener: (el) => byChar.has(el.startChar) && onNote(byChar.get(el.startChar)),
  })[0];

  const hasTempo = Boolean(tune.metaText.tempo);
  const seq = tune.setUpAudio({ chordsOff: true, ...(hasTempo ? {} : { qpm: DEFAULT_QPM }) });
  tune.setTiming(hasTempo ? 0 : DEFAULT_QPM, 0);
  const last = tune.noteTimings.at(-1).milliseconds;
  const total = seq.totalDuration;

  const notes = seq.tracks
    .flatMap((t, voice) =>
      t.filter((e) => e.cmd === 'note' && e.duration > 0)
        .map((e) => ({ voice, pitch: e.pitch, start: e.start, end: e.start + e.duration, loud: e.volume / 105, char: e.startChar })))
    .sort((a, b) => a.start - b.start);
  for (const n of notes) if (!byChar.has(n.char)) byChar.set(n.char, n.start);

  const cursor = tune.noteTimings
    .filter((e) => e.type === 'event' && e.left != null)
    .map((e) => ({
      pos: (e.milliseconds / last) * total,
      bar: e.elements.flat().map(barOf).find((b) => b != null) ?? 0,
      left: e.left, top: e.top, width: e.width, height: e.height,
    }));

  return {
    notes, cursor, total,
    secPerWhole: last / 1000 / total,
    beat: tune.getBeatLength(),
    beatsPerBar: Math.max(1, Math.round(tune.getBeatsPerMeasure())),
    firstBar: tune.getPickupLength() > 0 ? 0 : 1, // Auftakt zählt als Takt 0
    lastBar: Math.max(...cursor.map((c) => c.bar)) + (tune.getPickupLength() > 0 ? 0 : 1),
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
