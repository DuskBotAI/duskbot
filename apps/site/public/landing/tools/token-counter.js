// the token counter (/tools/token-counter): an estimate from the text's length and shape. nothing is sent anywhere.
// estimate() has no page in it, so the tests can hold it against a real tokenizer
{
const WIDE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff]/g, LETTERS = /\p{L}/gu, OTHER = /[^\p{Script=Latin}\P{L}]/gu;
const estimate = (text) => {
  const chars = [...text].length, words = (text.match(/\S+/g) || []).length;
  if (!chars) return { chars, words, families: {}, wide: 0, code: false };
  const wide = (text.match(WIDE) || []).length, other = Math.max(0, (text.match(OTHER) || []).length - wide), letters = (text.match(LETTERS) || []).length, rest = chars - wide;
  // code and data are heavy in marks and digits, light in letters
  const marks = (text.match(/[^\p{L}\p{M}\s]/gu) || []).length / chars, code = marks > 0.14 && wide / chars < 0.3;
  // characters a gpt token covers, by what the text is made of: plain words 4 to 5, code and data 2.7 to 4
  const latinWords = Math.max(1, (text.replace(WIDE, ' ').match(/\S+/g) || []).length), length = rest / latinWords;
  const per = code ? Math.max(2.8, 4.3 - marks * 5) : Math.min(5, Math.max(3.6, length * 0.86 - marks * 14));
  const base = (rest - other) / per + other / 4 + wide * 0.75;
  const spread = code || marks > 0.11 ? 0.25 : wide || other > letters * 0.1 ? 0.35 : 0.15;
  const family = (k, s = spread) => ({ about: Math.max(1, Math.round(base * k)), low: Math.max(1, Math.round(base * k * (1 - s))), high: Math.max(1, Math.round(base * k * (1 + s))) });
  // the companies' rules against openai's 4 characters: gemini the same, older claude 3.5, newer claude 30 percent more again
  return { chars, words, wide, other, letters, code, families: { gpt: family(1), gemini: family(1, spread + 0.05), older: family(4 / 3.5, spread + 0.05), claude: family((4 / 3.5) * 1.3, spread + 0.05) } };
};
globalThis.duskTokens = estimate;
const form = globalThis.document?.querySelector('[data-tokens]');
if (form) {
  const box = form.elements.text, n = (v) => v.toLocaleString('en-US'), warn = form.querySelector('[data-warn]');
  // to three figures at most: more would claim to know more than it does
  const round = (v) => (v < 100 ? v : Number(v.toPrecision(3)));
  let wait = 0;
  const run = () => {
    const e = estimate(box.value);
    form.querySelector('[data-about]').textContent = `${n(e.words)} ${e.words === 1 ? 'word' : 'words'}, ${n(e.chars)} characters. it stays in this browser.`;
    for (const id of ['gpt', 'claude', 'older', 'gemini']) {
      const f = e.families[id];
      form.querySelector(`[data-n="${id}"]`).textContent = f ? n(round(f.about)) : '0';
      form.querySelector(`[data-r="${id}"]`).textContent = f ? `${n(round(f.low))} to ${n(round(f.high))}` : 'tokens';
    }
    const far = e.chars > 0 && e.wide + e.other > e.letters * 0.15;
    warn.hidden = !far && !e.code;
    warn.textContent = far ? "the companies' rules are for english. for this script the range is wide, so use their own counter if the number matters." : 'this looks like code or data, which makes more tokens than prose. the number allows for that.';
  };
  box.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(run, box.value.length > 200000 ? 300 : 40); });
  form.addEventListener('submit', (e) => e.preventDefault());
  run();
}
}
