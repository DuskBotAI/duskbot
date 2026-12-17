// Inputs built to make a backtracking pattern slow: each pattern's own prefixes repeated, long lines, deep nesting.
const SEEDS = [
  "sk-", "sk-proj-", "sk-ant-api03-", "ghp_", "github_pat_", "xoxb-", "sk_live_", "AKIA", "dusk_ar_", "omc_", "-----BEGIN ", "0x", "bc1", "1A", "T9",
  "<script ", "<script>", "</script", "{/* ", "<a-", "<a ", "<a href=\"https://x.test\">", "<input ", "<input type=\"password\" ", "<form action=\"https://", "<iframe ",
  "<meta http-equiv=\"refresh\" content=\"0;url=https://", "<div style=\"display:none\">", "<title>", "<h1>", "alt=\"", "<textarea>", "<style>",
  "eval(", "eval(atob(", "eval(function(p,a,c,k,e,d)", "_0x1a2b ", "\\x41", "new Image().src=", "fetch(\"https://", ".open(\"POST\",\"https://", "location.href=\"https://",
  "top.location=", "navigator.userAgent ", "new CoinHive.Anonymous(", "<script src=\"https://x/coinhive.min.js", "WebAssembly.instantiate ",
  "http://", "https://", "https://a.", "xn--", "@", "a@b.", "4111 ", "4111 1111 ", "123-45-", "+1 (555) ", "(555) 555-", "+91 ",
  "i will ", "i'm going to ", "kill ", "kill all ", "death to ", "dox ", "lives at ", "42 elm street ", "passport number: ", "aadhaar ",
  "child ", "porn ", "pics ", "13 year old ", "cocaine ", "stealth shipping ", "fullz ", "$1 ", "glock switch ", "fake passports ",
  "giveaway ", "double your money ", "send 1 btc ", "guaranteed returns ", "virus detected ", "microsoft ", "support ", "call now ",
  "seed phrase ", "sign in ", "paypal ", "card number ", "cvv ", "update your billing ", "casino ", "a", " ", "\n", "-", "<", ">", "\"",
];
export function adversarialInputs(size: number): Array<{ name: string; text: string }> {
  const fill = (unit: string) => unit.repeat(Math.ceil(size / unit.length)).slice(0, size);
  return [
    ...SEEDS.map(seed => ({ name: `repeat ${JSON.stringify(seed)}`, text: fill(seed) })),
    ...SEEDS.map(seed => ({ name: `repeat ${JSON.stringify(seed)} + word`, text: fill(`${seed}x7 `) })),
    { name: "one long line", text: fill("abcdefghij0123456789") },
    { name: "deep nesting", text: fill("<div>") + fill("</div>").slice(0, 1000) },
    { name: "deep jsx", text: fill("<A b={<C d={") },
    { name: "long base64", text: `<script>eval(atob("${fill("QUJD")}"))</script>` },
    { name: "digits", text: fill("1234 ") },
    { name: "unclosed quotes", text: fill("\"a ") },
  ];
}
