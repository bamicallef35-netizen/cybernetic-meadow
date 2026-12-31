// Cybernetic Meadow: poem analysis for the composer. Plain heuristics, explained to the player in plain words.
import { WORD_SRC } from './data.js';

export function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  let s = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = s.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

const ending = (w) => w.toLowerCase().replace(/[^a-z]/g, '').slice(-2);

// lines: array of arrays of words (strings). Returns syllable counts, devices found and the Signal it pays.
export function analyse(lines) {
  const L = lines.filter((l) => l.length);
  const syl = L.map((l) => l.reduce((a, w) => a + syllables(w), 0));
  const devices = [];
  // alliteration: two content words side by side starting with the same letter
  const allit = L.some((l) => l.some((w, k) => k > 0 && WORD_SRC[w] && WORD_SRC[l[k - 1]] && w[0] === l[k - 1][0] && w !== l[k - 1]));
  if (allit) devices.push({ id: 'alliteration', name: 'Alliteration', how: 'two neighbouring words start with the same sound' });
  // anaphora: two lines start with the same word
  const firsts = L.map((l) => l[0]);
  if (firsts.some((w, k) => firsts.indexOf(w) !== k)) devices.push({ id: 'anaphora', name: 'Anaphora', how: 'two lines open with the same word' });
  // rhyme: two line endings share their last two letters
  const ends = L.map((l) => l[l.length - 1]);
  if (ends.some((w, k) => ends.some((v, j) => j !== k && v !== w && ending(v) === ending(w)))) devices.push({ id: 'rhyme', name: 'Rhyme', how: 'two lines end on the same sound' });
  // parallelism: two lines with the same number of syllables (at least 3)
  if (syl.some((n, k) => n >= 3 && syl.indexOf(n) !== k)) devices.push({ id: 'parallel', name: 'Parallel lines', how: 'two lines have the same number of syllables' });
  // repetition with variation: a content word used in two different lines
  const seen = new Map();
  let rep = false;
  L.forEach((l, k) => l.forEach((w) => { if (!WORD_SRC[w]) return; if (seen.has(w) && seen.get(w) !== k) rep = true; seen.set(w, k); }));
  if (rep) devices.push({ id: 'repetition', name: 'Repetition', how: 'a word returns in a later line' });
  // haiku: three lines of 5, 7, 5 syllables
  if (L.length === 3 && syl[0] === 5 && syl[1] === 7 && syl[2] === 5) devices.push({ id: 'haiku', name: 'Haiku form', how: 'three lines of 5, 7 and 5 syllables', big: true });
  // mixed sources: words from life, machines and the ground's politics together
  const srcs = new Set();
  for (const l of L) for (const w of l) if (WORD_SRC[w]) srcs.add(groupOf(WORD_SRC[w]));
  if (srcs.size >= 3) devices.push({ id: 'mixed', name: 'Mixed voices', how: 'words from three kinds of thing: plants, animals, weather, machines, the grid' });
  const content = L.flat().filter((w) => WORD_SRC[w]).length;
  const ok = L.length >= 2 && content >= 3;
  const reward = ok ? 4 + devices.reduce((a, d) => a + (d.big ? 10 : 3), 0) + Math.min(6, content) : 0;
  return { syl, devices, reward, ok, content, lines: L.length };
}

function groupOf(src) {
  if (['moss', 'clover', 'grass', 'fern', 'flower', 'reed', 'lichen', 'birch'].includes(src)) return 'plants';
  if (['bee', 'moth', 'hare', 'frog', 'bird', 'fox', 'deer'].includes(src)) return 'animals';
  if (['rain', 'fog', 'frost', 'snow', 'heat', 'storm', 'clear', 'overcast'].includes(src)) return 'weather';
  if (src === 'royal' || src === 'nomad') return 'grid';
  return 'machines';
}
