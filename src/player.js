// Spielt die Töne live über Web Audio. Kein Vorab-Rendern: Lautstärke, Tempo und
// Stimmen ändern sich sofort. Der Klang wird erzeugt, es werden keine Samples geladen.
const AHEAD = 0.15;
const AHEAD_HIDDEN = 1.6; // im Hintergrund laufen Timer nur etwa einmal pro Sekunde
const RELEASE = 0.09;
const HARMONICS = [0, 1, 0.55, 0.38, 0.2, 0.14, 0.08, 0.05]; // obertonreich, damit der Bass am Handy hörbar bleibt

export class Player {
  song = null;
  playing = false;
  tempo = 1;
  loop = null;
  countIn = true;
  onstop = () => {};
  #ctx = null;
  #gains = [];
  #levels = [];
  #live = new Set();
  #anchors = [];
  #rest = 0;
  #next = 0;
  #timer = 0;
  #run = 0;

  load(song) {
    const pos = this.song ? Math.min(this.position, song.total) : 0;
    this.song = song;
    if (this.playing) this.#restart(pos);
    else this.#rest = pos;
  }

  reset() {
    this.pause();
    this.song = null;
    this.loop = null;
    this.#rest = 0;
  }

  setLevels(levels) {
    this.#levels = levels;
    if (!this.#ctx) return;
    levels.forEach((v, i) => this.#voice(i).gain.setTargetAtTime(v * v, this.#ctx.currentTime, 0.02));
  }

  get #rate() { return this.tempo / this.song.secPerWhole; } // ganze Noten pro Sekunde

  get position() {
    if (!this.playing || !this.#anchors.length) return this.#rest; // auch während der Ton erst startet
    const now = this.#ctx.currentTime;
    const a = this.#anchors.findLast((x) => x.time <= now) ?? this.#anchors[0];
    return a.pos + Math.max(0, now - a.time) * this.#rate;
  }

  async play() {
    if (this.playing || !this.song) return;
    this.#open();
    this.playing = true;
    const run = ++this.#run;
    await this.#ctx.resume();
    if (!this.playing || run !== this.#run) return; // inzwischen pausiert
    let pos = this.#rest >= this.song.total - 1e-6 ? 0 : this.#rest;
    if (this.loop && (pos < this.loop.start || pos >= this.loop.end)) pos = this.loop.start;
    let start = this.#ctx.currentTime + 0.06;
    if (this.countIn) {
      const beat = this.song.beat / this.#rate;
      for (let i = 0; i < this.song.beatsPerBar; i++) this.#click(start + i * beat, i === 0);
      start += this.song.beatsPerBar * beat;
    }
    this.#begin(start, pos);
    this.#timer = setInterval(() => this.#tick(), 40);
    this.#tick();
  }

  pause() {
    if (!this.playing) return;
    this.#rest = this.#anchors.length ? this.position : this.#rest;
    this.playing = false;
    clearInterval(this.#timer);
    this.#silence();
    this.#anchors = [];
  }

  seek(pos) {
    if (this.playing && this.#anchors.length) this.#restart(pos);
    else this.#rest = pos;
  }

  setLoop(range) {
    this.loop = range;
    if (range && (this.position < range.start || this.position >= range.end)) this.seek(range.start);
    else if (this.playing && this.#anchors.length) this.#retime(() => {});
  }

  setTempo(factor) {
    if (this.playing && this.#anchors.length) this.#retime(() => { this.tempo = factor; });
    else this.tempo = factor;
  }

  #open() {
    if (this.#ctx) return;
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: auch bei Stummschalter
    this.#ctx = new AudioContext({ latencyHint: 'interactive' });
    this.wave = this.#ctx.createPeriodicWave(new Float32Array(HARMONICS.length), Float32Array.from(HARMONICS));
    this.out = this.#ctx.createDynamicsCompressor();
    this.out.connect(this.#ctx.destination);
    this.#levels.forEach((_, i) => this.#voice(i));
  }

  #voice(i) {
    if (!this.#gains[i]) {
      const g = this.#ctx.createGain();
      const v = this.#levels[i] ?? 1;
      g.gain.value = v * v;
      g.connect(this.out);
      this.#gains[i] = g;
    }
    return this.#gains[i];
  }

  #index(pos) {
    const i = this.song.notes.findIndex((n) => n.start >= pos - 1e-6);
    return i < 0 ? this.song.notes.length : i;
  }

  #begin(time, pos) {
    this.#anchors = [{ time, pos }];
    this.#next = this.#index(pos);
  }

  #restart(pos) {
    this.#silence();
    this.#begin(this.#ctx.currentTime + 0.05, pos);
    this.#tick();
  }

  // Tempo oder Schleife geändert: Klingendes klingt weiter, noch nicht Begonnenes wird neu geplant.
  #retime(change) {
    const now = this.#ctx.currentTime;
    const first = this.#anchors[0];
    const waiting = first.time > now; // Einzähler läuft noch
    const pos = waiting ? first.pos : this.position;
    change();
    if (waiting) return;
    for (const n of this.#live) {
      if (n.time > now) this.#kill(n, now);
      else if (n.end != null) this.#release(n, now + Math.max(0.02, (n.end - pos) / this.#rate));
    }
    this.#begin(now, pos);
    this.#tick();
  }

  #tick() {
    const now = this.#ctx.currentTime;
    const horizon = now + (document.hidden ? AHEAD_HIDDEN : AHEAD);
    const { notes, total } = this.song;
    for (;;) {
      const a = this.#anchors.at(-1);
      const end = this.loop && a.pos < this.loop.end ? this.loop.end : total;
      const at = (pos) => a.time + (pos - a.pos) / this.#rate;
      while (this.#next < notes.length && notes[this.#next].start < end - 1e-6 && at(notes[this.#next].start) < horizon) {
        const n = notes[this.#next++];
        this.#note(n, Math.max(now, at(n.start)), at(Math.min(n.end, end)), Math.min(n.end, end));
      }
      if (this.loop && end === this.loop.end && at(end) < horizon) {
        this.#anchors.push({ time: at(end), pos: this.loop.start });
        this.#next = this.#index(this.loop.start);
        continue;
      }
      if (end === total && now > at(total) + RELEASE) {
        this.pause();
        this.#rest = 0;
        this.onstop();
      }
      return;
    }
  }

  #note(n, time, stop, end) {
    const ctx = this.#ctx;
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(this.wave);
    osc.frequency.value = 440 * 2 ** ((n.pitch - 69) / 12);
    const env = ctx.createGain();
    const level = 0.2 * n.loud;
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(level, time + 0.02);
    env.gain.setTargetAtTime(level * 0.7, time + 0.02, 0.25);
    osc.connect(env).connect(this.#voice(n.voice));
    osc.start(time);
    const live = { osc, env, time, end };
    // Kurz absetzen, damit wiederholte Töne getrennt klingen
    this.#release(live, Math.max(time + 0.04, stop - 0.05));
    this.#track(live);
  }

  #release(n, at) {
    if (n.releaseAt != null) {
      // Alte Ausklang-Planung entfernen, aktuellen Pegel halten
      const now = this.#ctx.currentTime;
      const v = n.env.gain.value;
      n.env.gain.cancelScheduledValues(now);
      n.env.gain.setValueAtTime(v, now);
    }
    n.releaseAt = at;
    n.env.gain.setTargetAtTime(0, at, RELEASE / 4);
    n.osc.stop(at + RELEASE * 2);
  }

  #click(time, strong) {
    const osc = this.#ctx.createOscillator();
    const env = this.#ctx.createGain();
    osc.frequency.value = strong ? 1500 : 1000;
    env.gain.setValueAtTime(0.35, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
    osc.connect(env).connect(this.out);
    osc.start(time);
    osc.stop(time + 0.08);
    this.#track({ osc, env, time, end: null });
  }

  #track(n) {
    this.#live.add(n);
    n.osc.onended = () => { this.#live.delete(n); n.env.disconnect(); };
  }

  #kill(n, now) {
    n.env.gain.cancelScheduledValues(now);
    n.env.gain.setTargetAtTime(0, now, 0.012);
    n.osc.stop(now + 0.08);
    if (n.time > now) n.env.disconnect();
  }

  #silence() {
    for (const n of this.#live) this.#kill(n, this.#ctx.currentTime);
  }
}
