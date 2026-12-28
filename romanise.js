// Turns non-Latin lyrics into Latin letters. Indian scripts share one layout in Unicode.
const C = 'k kh g gh n ch chh j jh n t th d dh n t th d dh n n p ph b bh m y r r l l l v sh sh s h'.split(' ');
const V = 'a aa i ee u oo ri li e e e ai o o o au'.split(' ');
const M = 'aa i ee u oo ri ri e e e ai o o o au'.split(' ');

function indic(word) {
  let out = '';
  let sounds = 0;
  const north = /[\u0900-\u0AFF]/.test(word);
  const chars = [...word.normalize('NFD')];
  chars.forEach((ch, i) => {
    const code = ch.codePointAt(0);
    if (code < 0x0900 || code > 0x0D7F) { out += ch; return; }
    if (code === 0x0A70) { out += 'n'; return; }
    const o = code % 0x80;
    if (o >= 0x15 && o <= 0x39) {
      const nukta = chars[i + 1] && chars[i + 1].codePointAt(0) % 0x80 === 0x3C;
      let c = C[o - 0x15];
      if (nukta) c = { j: 'z', ph: 'f' }[c] || c;
      out += c;
      sounds += 1;
      const next = chars[i + (nukta ? 2 : 1)];
      const n = next ? next.codePointAt(0) % 0x80 : -1;
      const vowelFollows = next && next.codePointAt(0) >= 0x0900 && n >= 0x3E && n <= 0x4D;
      // Northern languages drop the last "a" of a longer word
      if (!vowelFollows && !(north && !next && sounds > 1)) out += 'a';
    } else if (o >= 0x05 && o <= 0x14) { out += V[o - 0x05]; sounds += 1; }
    else if (o >= 0x3E && o <= 0x4C) out += M[o - 0x3E];
    else if (o === 0x01 || o === 0x02) out += 'n';
    else if (o === 0x03) out += 'h';
  });
  return out;
}

export default function romanise(text, fallback) {
  if (!/[^\u0000-\u024F\u2000-\u206F♪♫]/.test(text)) return text;
  return text.split(/(\s+)/).map((w) => (/[\u0900-\u0D7F]/.test(w) ? indic(w) : fallback(w))).join('');
}
