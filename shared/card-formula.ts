/** The arithmetic a chat card's live results use: numbers, names, + - * / ^ %, brackets and a fixed list of functions.
 * Security: a closed grammar walked by hand; model text never reaches eval or Function. */

export interface FormulaName {
  /** The name as the card shows it, e.g. "Loan amount". */
  label: string;
  /** Shown as a percentage, so 18 stands for 18%. */
  percent?: boolean;
  degrees?: boolean;
  money?: boolean;
}

export interface Formula {
  run(values: ReadonlyMap<string, number>): number;
  uses: ReadonlySet<string>;
  /** The words after the arithmetic, e.g. "m" in `20 / 4 m`. */
  unit: string;
  /** A currency sign written in the arithmetic itself. */
  currency: string;
  /** The parts say the result is an amount of money. */
  money: boolean;
}

type Values = ReadonlyMap<string, number>;
interface Node {
  run(values: Values): number;
  /** Power of money in the value: price * count is 1, price / price is 0. */
  money: number;
  percent?: boolean;
  names: string[];
  pi?: boolean;
  largest: number;
}

const MAX_SOURCE = 320;
const MAX_DEPTH = 24;
const RAD = Math.PI / 180;
const CURRENCY = /[$€£¥₹₩₺₽₴₫฿₱₦]/gu;
const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, ceiling: Math.ceil, exp: Math.exp,
  ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2, pow: Math.pow,
  round: (x, places = 0) => { const by = 10 ** Math.max(0, Math.min(8, Math.trunc(places))); return Math.round(x * by) / by; },
  min: (...all) => Math.min(...all), max: (...all) => Math.max(...all),
  sum: (...all) => all.reduce((a, b) => a + b, 0), avg: (...all) => all.reduce((a, b) => a + b, 0) / all.length,
};
const TURNS: Record<string, (x: number) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
const UNTURNS: Record<string, (x: number) => number> = { asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan };

const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const wordsOf = (name: string): string[] => name.replace(/\([^)]*\)/g, " ").normalize("NFKC").toLowerCase().match(WORD) ?? [];
/** Two spellings of one name share a key: "Loan amount ($)", "loan_amount" and "LoanAmount". */
export const nameKey = (name: string): string => wordsOf(name).join("") || name.trim().toLowerCase();

function plainMaths(source: string): string {
  return source
    .replace(/\\([*_^%$])/g, "$1").replace(/`/g, "")
    .replace(/\*\*(?=\s*[\d(-])/g, "^").replace(/[×·∙⋅]/g, "*").replace(/÷/g, "/").replace(/[−–—]/g, "-")
    .replace(/²/g, "^2").replace(/³/g, "^3").replace(/√/g, " sqrt ").replace(/π/g, " pi ")
    .replace(/[[{]/g, "(").replace(/[\]}]/g, ")");
}

class Unreadable extends Error {}

class Reader {
  private at = 0;
  private depth = 0;
  private calls = 0;
  readonly uses = new Set<string>();
  private readonly known: { key: string; words: string[] }[];

  private readonly text: string;
  private readonly names: ReadonlyMap<string, FormulaName>;
  private readonly scalePercent: boolean;

  constructor(text: string, names: ReadonlyMap<string, FormulaName>, scalePercent: boolean) {
    this.text = text;
    this.names = names;
    this.scalePercent = scalePercent;
    this.known = [...names].map(([key, name]) => ({ key, words: wordsOf(name.label) })).filter((name) => name.words.length)
      .sort((a, b) => b.words.join("").length - a.words.join("").length);
  }

  rest(): string { return this.text.slice(this.at).trim(); }

  private space() { while (/\s/.test(this.text[this.at] ?? "")) this.at++; }
  private peek(): string { this.space(); return this.text[this.at] ?? ""; }

  sum(): Node {
    if (++this.depth > MAX_DEPTH) throw new Unreadable();
    let left = this.product();
    for (;;) {
      const op = this.peek();
      if (op !== "+" && op !== "-") break;
      this.at++;
      const a = left, b = this.product(), sign = op === "+" ? 1 : -1;
      // "Bill + 18%" adds 18% of the bill, as a calculator does
      const share = b.percent && !a.percent;
      left = {
        ...join(a, b), money: Math.max(a.money, b.money), percent: a.percent && b.percent,
        run: share ? (v) => a.run(v) * (1 + sign * b.run(v)) : (v) => a.run(v) + sign * b.run(v),
      };
    }
    this.depth--;
    return left;
  }

  private product(): Node {
    let left = this.signed();
    for (;;) {
      const start = this.at;
      const op = this.peek();
      if (op === "*" || op === "/") {
        this.at++;
        const a = left, b = this.signed();
        left = op === "*"
          ? { ...join(a, b), money: a.money + b.money, run: (v) => a.run(v) * b.run(v) }
          : { ...join(a, b), money: a.money - b.money, run: (v) => a.run(v) / b.run(v) };
        continue;
      }
      if (op === "%") {
        this.at++;
        const a = left, b = this.signed();
        left = { ...join(a, b), money: a.money, run: (v) => a.run(v) % b.run(v) };
        continue;
      }
      if (/^of\s/i.test(this.text.slice(this.at))) this.at += 2;
      else if (!op || /[-+^,)=;:]/.test(op) || !(op === "(" || this.nameHere() || this.functionHere())) { this.at = start; break; }
      const a = left, b = this.powered();
      left = { ...join(a, b), money: a.money + b.money, run: (v) => a.run(v) * b.run(v) };
    }
    return left;
  }

  private signed(): Node {
    if (++this.depth > MAX_DEPTH) throw new Unreadable();
    const op = this.peek();
    let node: Node;
    if (op === "-" || op === "+") {
      this.at++;
      const a = this.signed();
      node = op === "-" ? { ...a, run: (v) => -a.run(v) } : a;
    } else node = this.powered();
    this.depth--;
    return node;
  }

  private powered(): Node {
    const base = this.percented();
    if (this.peek() !== "^") return base;
    this.at++;
    const power = this.signed();
    return { ...join(base, power), money: base.money, run: (v) => base.run(v) ** power.run(v) };
  }

  private percented(): Node {
    const a = this.atom();
    if (this.peek() === "°" && !/^°\s?[CFK]\b/.test(this.text.slice(this.at))) { this.at++; return { ...a, largest: Math.max(a.largest, 7) }; }
    if (this.peek() !== "%") return a;
    const after = this.text.slice(this.at + 1).trimStart();
    if (after && !/^[-+*/^),]|^of\s/i.test(after)) return a;
    this.at++;
    // a name that already counts as a percentage is not divided twice
    return a.percent ? a : { ...a, percent: true, run: (v) => a.run(v) / 100 };
  }

  private atom(): Node {
    const next = this.peek();
    if (next === "(") {
      this.at++;
      const inner = this.sum();
      if (this.peek() !== ")") throw new Unreadable();
      this.at++;
      return { ...inner, percent: false };
    }
    const name = this.nameHere();
    if (name) {
      this.at += name.length;
      this.uses.add(name.key);
      const { percent, money } = this.names.get(name.key)!;
      const by = percent && this.scalePercent ? 100 : 1;
      return { run: (v) => (v.get(name.key) ?? NaN) / by, money: money ? 1 : 0, percent: by === 100, names: [name.key], largest: 0 };
    }
    const number = /^(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?(?:e[-+]?\d{1,3})?|^\.\d+/i.exec(this.calls ? this.text.slice(this.at).replace(/,/g, ";") : this.text.slice(this.at));
    if (number) {
      this.at += number[0].length;
      const value = Number(number[0].replace(/,/g, ""));
      return { run: () => value, money: 0, names: [], largest: value };
    }
    const fn = this.functionHere();
    if (fn) { this.at += fn.length; return this.call(fn); }
    const constant = /^(?:pi|e)(?![\p{L}\p{N}])/iu.exec(this.text.slice(this.at))?.[0].toLowerCase();
    if (constant) {
      this.at += constant.length;
      return { run: () => (constant === "pi" ? Math.PI : Math.E), money: 0, names: [], largest: 0, pi: constant === "pi" };
    }
    throw new Unreadable();
  }

  private call(fn: string): Node {
    const args: Node[] = [];
    if (this.peek() === "(") {
      this.at++;
      this.calls++;
      while (this.peek() !== ")") {
        args.push(this.sum());
        if (this.peek() === "," || this.peek() === ";") this.at++;
        else if (this.peek() !== ")") throw new Unreadable();
        if (args.length > 12) throw new Unreadable();
      }
      this.at++;
      this.calls--;
    } else args.push(this.atom());
    if (!args.length) throw new Unreadable();
    const all = args.reduce(join);
    const [a] = args as [Node, ...Node[]];
    if (TURNS[fn]) {
      const degrees = !all.pi && (all.largest > 6.3 && !all.names.length || all.names.some((key) => this.names.get(key)?.degrees));
      return { ...all, money: 0, run: (v) => clean(TURNS[fn]!(a.run(v) * (degrees ? RAD : 1))) };
    }
    if (UNTURNS[fn]) return { ...all, money: 0, run: (v) => UNTURNS[fn]!(a.run(v)) / RAD };
    if (fn === "rad" || fn === "radians") return { ...all, pi: true, run: (v) => a.run(v) * RAD };
    if (fn === "deg" || fn === "degrees") return a;
    const run = FUNCTIONS[fn]!;
    return { ...all, percent: false, money: fn === "pow" || fn === "sqrt" ? 0 : Math.max(...args.map((arg) => arg.money)), run: (v) => run(...args.map((arg) => arg.run(v))) };
  }

  private functionHere(): string {
    const word = /^[a-z]+(?:10|2)?/i.exec(this.text.slice(this.at))?.[0].toLowerCase() ?? "";
    return Object.hasOwn(FUNCTIONS, word) || Object.hasOwn(TURNS, word) || Object.hasOwn(UNTURNS, word) || ["rad", "radians", "deg", "degrees"].includes(word) ? word : "";
  }

  /** The longest known name that starts here; failing that, the one name this whole word belongs to ("people" for "Number of people"). */
  private nameHere(): { key: string; length: number } | null {
    this.space();
    const rest = this.text.slice(this.at);
    if (!/^[\p{L}\p{N}]/u.test(rest)) return null;
    const lower = rest.toLowerCase();
    for (const { key, words } of this.known) {
      let length = 0;
      const fits = words.every((word, index) => {
        if (index) length += /^[\s_.-]*/.exec(lower.slice(length))![0].length;
        if (!lower.startsWith(word, length)) return false;
        length += word.length;
        return true;
      });
      if (fits && !/^[\p{L}\p{N}_]/u.test(lower.slice(length))) return { key, length };
    }
    const word = /^[\p{L}\p{M}][\p{L}\p{M}\p{N}]*/u.exec(rest)?.[0];
    if (!word || word.length < 3 || this.functionHere() === word.toLowerCase()) return null;
    const owners = this.known.filter((name) => name.words.includes(word.toLowerCase()));
    return owners.length === 1 ? { key: owners[0]!.key, length: word.length } : null;
  }
}

function join(a: Node, b: Node): Node {
  return { run: a.run, money: 0, names: [...a.names, ...b.names].slice(0, 64), pi: a.pi || b.pi, largest: Math.max(a.largest, b.largest) };
}

const clean = (value: number): number => (Math.abs(value) < 1e-12 ? 0 : value);
/** What may follow the arithmetic: a unit or a short remark, never another operator. */
const UNIT = /^\(?(?=[^\d\s])[\p{L}\p{M}°%/²³.\s'’]{1,28}(?:\^?[23])?\)?$/u;
/** A formula that turns a percentage into a share itself. */
const SHARES = /(?<![\d.])(?:100|1200|5200|36500)(?![\d.])|(?<!\d)0?\.01(?!\d)/;

export function compileFormula(source: string, names: ReadonlyMap<string, FormulaName>): Formula | null {
  const read = compileWhole(source, names);
  if (read) return read;
  const remark = /^(.*\S)\s*\(([\p{L}][\p{L}\s.%]{0,27})\)$/u.exec(source);
  const inner = remark && compileWhole(remark[1]!, names);
  return inner && !inner.unit ? { ...inner, unit: remark[2]! } : null;
}

function compileWhole(source: string, names: ReadonlyMap<string, FormulaName>): Formula | null {
  if (!source.trim() || source.length > MAX_SOURCE) return null;
  const currency = source.match(CURRENCY)?.[0] ?? "";
  const written = plainMaths(source.replace(CURRENCY, " ")).trim();
  // "part / whole * 100 %" already is the percentage: that sign is its unit
  const asPercent = /(?<![\d.])100\s*\)*\s*%$/.test(written);
  const text = asPercent ? written.slice(0, -1) : written;
  try {
    const reader = new Reader(text, names, !SHARES.test(text));
    const node = reader.sum();
    const unit = asPercent ? "%" : reader.rest();
    // "monthly savings growth formula" is a phrase that happens to start with a name
    const sum = unit ? text.slice(0, text.length - unit.length) : text;
    if (unit && (!UNIT.test(unit) || unit.split(/\s+/).length > 3 || !/[\d+*/^()-]/.test(sum))) return null;
    return { run: node.run, uses: reader.uses, unit: unit.replace(/^\((.*)\)$/, "$1").trim(), currency, money: Boolean(currency) || node.money === 1 };
  } catch (error) {
    if (error instanceof Unreadable) return null;
    throw error;
  }
}
