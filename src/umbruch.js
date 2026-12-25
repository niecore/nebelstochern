// Verteilt Takte auf Zeilen. widths: Breite je Takt, prefix: Platz für Schlüssel und Vorzeichen,
// avail: Zeilenbreite. Liefert die Indizes der Takte, nach denen umgebrochen wird.
// Zuerst zählt, dass alles passt, dann möglichst wenig und möglichst gleich volle Zeilen.
export function umbruch(widths, prefix, avail) {
  const best = [{ cost: 0, from: -1 }]; // best[n]: günstigste Aufteilung der ersten n Takte
  for (let end = 1; end <= widths.length; end++) {
    best[end] = { cost: Infinity, from: end - 1 };
    let width = prefix;
    for (let from = end - 1; from >= 0; from--) {
      width += widths[from];
      if (width > avail && from < end - 1) break; // ein einzelner zu breiter Takt ist erlaubt
      const slack = Math.max(0, avail - width) / avail;
      const cost = best[from].cost + slack * slack + 0.1;
      if (cost < best[end].cost) best[end] = { cost, from };
    }
  }
  const breaks = [];
  for (let n = best[widths.length].from; n > 0; n = best[n].from) breaks.unshift(n - 1);
  return breaks;
}
