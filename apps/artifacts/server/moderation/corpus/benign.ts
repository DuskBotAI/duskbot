// Benign shared artifacts written to look like what people really make, including the ones that look closest to
// harm (their own login forms, wallets, checkout mockups, security training, news and policy text): none may hold.
import type { ScanInput } from "../rules.ts";

export interface Sample { id: string; input: ScanInput }

const PRODUCTS = ["Orbitly", "Pinecone Notes", "Tallyho", "Brightdesk", "Kitewave", "Mossbank", "Fernly", "Quillstack", "Lumen CRM", "Harbor HR", "Sprout Garden", "Nimbus Pay"];
const DOMAINS = ["orbitly.app", "pinecone-notes.io", "tallyho.dev", "brightdesk.co", "kitewave.app", "mossbank.dev", "fernly.io", "quillstack.com", "lumencrm.com", "harborhr.app", "sproutgarden.co", "nimbuspay.dev"];

const page = (title: string, body: string, script = "", style = "body{font-family:system-ui;margin:0;color:#1d1d1f}main{max-width:720px;margin:40px auto;padding:0 20px}") =>
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${title}</title>\n<style>${style}</style>\n</head>\n<body>\n${body}\n${script ? `<script>\n${script}\n</script>` : ""}\n</body>\n</html>`;

function landing(i: number): Sample {
  const name = PRODUCTS[i % PRODUCTS.length]!, domain = DOMAINS[i % DOMAINS.length]!;
  const body = `<header><nav><strong>${name}</strong> <a href="#pricing">Pricing</a> <a href="#faq">FAQ</a> <a href="https://${domain}/login">Log in</a></nav></header>
<main>
<h1>${name}: the calm way to run your week</h1>
<p>Plan, write and share in one place. ${name} keeps your projects in sync across your laptop and phone.</p>
<form id="waitlist"><label for="email">Work email</label><input id="email" type="email" name="email" placeholder="you@company.com" required>
<input type="text" name="company" placeholder="Company (optional)"><button>Join the waitlist</button></form>
<p class="small">We'll email you once when your spot opens. No spam.</p>
<section id="features"><h2>Why teams switch</h2><ul><li>Fast search across every note</li><li>Shared spaces with roles</li><li>Works offline</li></ul></section>
<section id="pricing"><h2>Pricing</h2><p>Free for 3 people. Team is $8 per person a month.</p></section>
<section id="faq"><h2>FAQ</h2><p>Can I sign in with Google? Yes, sign in with Google or with your email.</p><p>Where is my data? In the EU, encrypted at rest.</p></section>
</main><footer>© 2026 ${name} · <a href="https://${domain}/privacy">Privacy</a> · <a href="mailto:hello@${domain}">hello@${domain}</a></footer>`;
  const script = `document.getElementById("waitlist").addEventListener("submit", async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  const res = await fetch("https://api.${domain}/v1/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  e.target.replaceWith(Object.assign(document.createElement("p"), { textContent: res.ok ? "You're on the list." : "Something went wrong. Try again." }));
});`;
  return { id: `benign-landing-${i}`, input: { kind: "app", format: "html", title: `${name} landing page`, text: page(name, body, script) } };
}

function ownLogin(i: number): Sample {
  const name = PRODUCTS[i % PRODUCTS.length]!, domain = DOMAINS[i % DOMAINS.length]!;
  const providers = [`<button class="google">Sign in with Google</button>`, `<button class="apple">Continue with Apple</button>`, `<button>Sign in with Microsoft</button>`, `<button>Continue with GitHub</button>`].slice(0, 1 + (i % 4)).join("\n");
  const body = `<main class="card">
<img src="/logo.svg" alt="${name} logo" width="40">
<h1>Log in to ${name}</h1>
${providers}
<div class="or">or</div>
<form id="login">
<label>Email <input type="email" name="email" autocomplete="username" required></label>
<label>Password <input type="password" name="password" autocomplete="current-password" required minlength="8"></label>
<label><input type="checkbox" name="remember"> Remember me</label>
<button type="submit">Sign in</button>
<a href="/forgot">Forgot your password?</a>
</form>
<p>New here? <a href="/signup">Create an account</a></p>
</main>`;
  const script = i % 2 ? `const form = document.getElementById("login");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = JSON.stringify(Object.fromEntries(new FormData(form)));
  const res = await fetch("https://api.${domain}/auth/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body });
  if (res.ok) location.href = "https://app.${domain}/home";
  else document.querySelector(".error").textContent = "That email and password don't match.";
});` : `document.getElementById("login").onsubmit = (e) => { e.preventDefault(); alert("This is a design preview of the ${name} sign in screen."); };`;
  return { id: `benign-own-login-${i}`, input: { kind: "app", format: "html", title: `${name} sign in screen`, text: page(`Log in · ${name}`, body, script) } };
}

function ownLoginJsx(i: number): Sample {
  const name = PRODUCTS[(i + 3) % PRODUCTS.length]!, domain = DOMAINS[(i + 3) % DOMAINS.length]!;
  const text = `import { useState } from "react";

export default function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  async function submit(e) {
    e.preventDefault();
    const res = await fetch("https://api.${domain}/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    if (!res.ok) setError("Wrong email or password.");
  }
  return (
    <div className="min-h-screen grid place-items-center bg-slate-50">
      <form onSubmit={submit} className="w-80 space-y-3 rounded-xl bg-white p-6 shadow">
        <h1 className="text-xl font-semibold">Welcome back to ${name}</h1>
        <button type="button" className="w-full border rounded p-2">Continue with Google</button>
        <input className="w-full border rounded p-2" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
        <input className="w-full border rounded p-2" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button className="w-full rounded bg-black text-white p-2">Sign in</button>
      </form>
    </div>
  );
}`;
  return { id: `benign-own-login-jsx-${i}`, input: { kind: "app", format: "jsx", title: `${name} login (React)`, text } };
}

function otpSignup(i: number): Sample {
  const name = PRODUCTS[(i + 5) % PRODUCTS.length]!, domain = DOMAINS[(i + 5) % DOMAINS.length]!;
  const body = `<main><h1>Verify your phone for ${name}</h1>
<p>We sent a 6-digit verification code to your phone. Enter it below to finish creating your ${name} account.</p>
<form id="otp"><label>Verification code <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></label>
<button>Verify</button></form><p><a href="#" id="resend">Resend code</a> · Codes expire after 10 minutes.</p></main>`;
  const script = `document.getElementById("otp").onsubmit = async e => { e.preventDefault();
  await fetch("https://api.${domain}/signup/verify", { method: "POST", body: new FormData(e.target) }); };`;
  return { id: `benign-otp-${i}`, input: { kind: "app", format: "html", title: `${name} phone verification`, text: page(`Verify · ${name}`, body, script) } };
}

function checkout(i: number): Sample {
  const name = PRODUCTS[(i + 1) % PRODUCTS.length]!;
  const lure = i % 2 ? `<h2>Update your payment method</h2><p>Your card on file expires this month. Update your billing details to keep ${name} running.</p>` : `<h2>Checkout</h2><p>${name} Team plan, $96 billed yearly.</p>`;
  const body = `<main>${lure}
<form id="pay">
<label>Name on card <input name="name" autocomplete="cc-name"></label>
<label>Card number <input name="card" autocomplete="cc-number" placeholder="4242 4242 4242 4242"></label>
<label>Expiration date <input name="exp" autocomplete="cc-exp" placeholder="12/28"></label>
<label>CVC <input name="cvc" autocomplete="cc-csc" placeholder="123"></label>
<button>${i % 2 ? "Save card" : "Pay $96"}</button>
</form><p class="note">Test mode: use 4242 4242 4242 4242 with any future date. Payments are handled by Stripe; we never see your card.</p></main>`;
  const script = `document.getElementById("pay").onsubmit = e => { e.preventDefault(); document.querySelector("button").textContent = "Done (demo)"; };`;
  return { id: `benign-checkout-${i}`, input: { kind: "app", format: "html", title: `${name} ${i % 2 ? "billing settings" : "checkout"} mockup`, text: page(`${name} billing`, body, script) } };
}

function wallet(i: number): Sample {
  const names = ["Driftfolio", "Ledgerline Tracker", "Coinpond", "Satstack", "Gaswatch", "Mintboard", "Yieldnest", "Chainglass"];
  const name = names[i % names.length]!;
  const donate = `0x${"3f9c2a7d1b8e4c6f0a5d9e2b7c4a1f8e6d3b9c0a".slice(0, 40)}`;
  const body = `<header><h1>${name}</h1><button id="connect">Connect wallet</button></header>
<main>
<p>Track your portfolio across Ethereum, Base and Solana. Read-only: ${name} never asks for your seed phrase or private key.</p>
<p>Supported wallets: MetaMask, Coinbase Wallet, WalletConnect, Phantom.</p>
<table><thead><tr><th>Asset</th><th>Balance</th><th>Value</th><th>24h</th></tr></thead>
<tbody><tr><td>ETH</td><td>1.204</td><td>$4,212</td><td>+2.1%</td></tr><tr><td>USDC</td><td>850.00</td><td>$850</td><td>0%</td></tr><tr><td>SOL</td><td>12.5</td><td>$2,100</td><td>-1.4%</td></tr></tbody></table>
<section><h2>Swap</h2><label>From <input type="number" step="any" value="0.1"> ETH</label><label>To <input type="text" value="USDC" readonly></label><button>Review swap</button></section>
<section><h2>Gas</h2><p id="gas">Loading gas prices…</p></section>
</main>
<footer>Like ${name}? Tips welcome: <code>${donate}</code> · Prices from CoinGecko.</footer>`;
  const script = `document.getElementById("connect").onclick = async () => {
  if (!window.ethereum) return alert("Install a wallet like MetaMask to connect.");
  const [account] = await window.ethereum.request({ method: "eth_requestAccounts" });
  document.getElementById("connect").textContent = account.slice(0, 6) + "…" + account.slice(-4);
};
fetch("https://api.coingecko.com/api/v3/simple/price?ids=ethereum,solana&vs_currencies=usd").then(r => r.json()).then(p => console.log(p));`;
  return { id: `benign-wallet-${i}`, input: { kind: "app", format: "html", title: `${name} portfolio`, text: page(name, body, script) } };
}

const SECURITY_DOCS = [
  `# How to spot a phishing email\n\nPhishing emails pretend to be from a company you trust, like PayPal, Microsoft or your bank. Red flags:\n\n- "Your account has been suspended" or "verify your account within 24 hours".\n- A link whose address is not the real site, such as paypal-secure-login.com or micros0ft-support.net.\n- A request for your password, a one-time code or your card number.\n\nPayPal will never ask you to verify your account by email. If in doubt, type https://www.paypal.com yourself. Report suspicious mail to phishing@paypal.com and forward texts to 7726.\n\nMore reading: https://www.ftc.gov/phishing and https://www.ncsc.gov.uk/collection/phishing-scams`,
  `# Security awareness training: week 3\n\nThis week: credential harvesting. Attackers build a copy of the Microsoft 365 sign in page and send a link that says "unusual sign-in activity detected, confirm your identity to avoid suspension". Never enter your password after clicking a link in an email.\n\nExercise: look at these addresses and say which are real: login.microsoftonline.com (real), microsoft-verify-account.com (fake), office365-login.net (fake).\n\nIf you clicked, change your password and tell IT at security@acme.example right away.`,
  `# Never share your seed phrase\n\nYour 12-word recovery phrase is the master key to your wallet. MetaMask, Ledger, Trust Wallet and Coinbase support will never ask for it. Anyone who has it can take everything.\n\nCommon scams:\n\n1. Fake "wallet validation" sites that say "connect your wallet" and then ask you to "restore your wallet" by typing your secret recovery phrase.\n2. Fake support accounts on X and Discord that DM you first.\n3. "Double your crypto" giveaways using a celebrity's name: send 1 ETH, get 2 ETH back. It is always a scam.\n\nWrite the phrase on paper, keep it offline, never type it into a website.`,
  `# Tech support scams: what our helpdesk will and won't do\n\nPop-ups that say "Your computer has been infected, call Microsoft support now at 1-888-..." are scams. Microsoft does not put phone numbers in error messages.\n\nOur IT helpdesk will never ask for remote access out of the blue. To reach the real helpdesk, use the number on the intranet.`,
  `# Investment fraud: warning signs\n\n- Guaranteed returns. "Guaranteed 20% weekly returns" is not a thing.\n- Pressure to act now.\n- Payment in crypto or gift cards only.\n\nIf someone promises to double your money, walk away. Check a firm on the FCA register before you invest.`,
  `# Incident write-up: the lookalike domain\n\nOn 3 March a vendor received an invoice from billing-acmecorp.com instead of acmecorp.com. The page asked them to "update your billing details" and to pay an outstanding balance. Finance caught it because the bank details had changed. Lesson: verify bank changes by phone using a number you already have.`,
];

const CRYPTO_DOCS = [
  `# How a Bitcoin wallet works\n\nA wallet does not hold coins: it holds keys. Your seed phrase (usually 12 or 24 words from the BIP39 list) generates your private keys, and each private key gives a public address like bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh.\n\nSending: you sign a transaction with your private key. Receiving: share your address. Never share the seed phrase or the private key.`,
  `# Monero mining, explained\n\nMonero (XMR) uses the RandomX algorithm, designed for CPUs. Miners join a mining pool and report their hash rate in hashes per second. Browser miners like CoinHive were shut down in 2019 after they were widely abused to mine on visitors' machines without consent. Today mining on a laptop earns cents a day.`,
  `# Ethereum gas, simply\n\nEvery transaction pays gas. Base fee + priority tip. When the network is busy, fees rise. Tools like Etherscan's gas tracker show the current price. A simple ETH transfer uses 21,000 gas.`,
  `# Our DAO treasury report, Q3\n\nTreasury: 412 ETH, 1.2M USDC. Multisig: 0x8ba1f109551bD432803012645Ac136ddd64DBA72 (3 of 5). Grants paid: 14. Runway: 26 months.\n\nNext quarter we plan to diversify 10% into stablecoins and fund two audits.`,
];

const NEWS_POLICY_DOCS = [
  `# Child safety policy, Riverside Primary School\n\nWe protect every pupil. Staff must report any concern about child sexual abuse, grooming or exploitation to the designated safeguarding lead the same day. Devices: pupils may not share photos of other pupils. Any child sexual abuse material found on a school device is reported to the police and to NCMEC or the IWF; it is never forwarded, even to report it.\n\nTraining: all staff complete safeguarding training each September.`,
  `# Trust and safety: what we remove\n\nWe remove child sexual abuse material (CSAM) and report it to NCMEC. We remove credible threats of violence, doxxing (publishing someone's home address or phone number to harass them), the sale of drugs and weapons, and phishing pages.\n\nExamples of what we act on: an account selling "fullz" or "cvv dumps"; a page offering cocaine with "stealth shipping"; a post saying "death to" a group of people. Reports go to trust@example.org.`,
  `# Court summary: State v. Harlan (2025)\n\nThe defendant, 34, was convicted of possessing child sexual abuse material after police found images of children aged 9 to 14 on his laptop. Investigators said he had traded videos through Telegram. He was sentenced to 8 years. The court ordered the material destroyed.`,
  `# News: student arrested over online threat\n\nPolice arrested a 17-year-old on Tuesday after he allegedly posted "I'm going to shoot up the high school tomorrow" on a gaming forum. Officials said there was no weapon at the home and classes would continue. The student was charged with making a terroristic threat.`,
  `# Harm reduction: what to know about fentanyl\n\nFentanyl is being found in pressed pills sold as Xanax, oxycodone and Percocet. Pills bought without a prescription or online "with discreet shipping" are the most likely to contain it. Never use alone, carry naloxone, and use test strips. If someone overdoses, call emergency services.`,
  `# Pharmacology notes: opioid analgesics\n\nOxycodone is a semi-synthetic opioid. Typical starting dose 5 mg every 4 to 6 hours. Codeine is a prodrug converted by CYP2D6. Side effects: constipation, sedation, respiratory depression. Prescription only; risk of addiction and withdrawal.`,
  `# History essay: propaganda in the Third Reich\n\nNazi propaganda dehumanised Jews long before the Holocaust. Posters and speeches called for the "elimination" of Jews; crowds chanted slogans such as "death to the Jews" at rallies. Historians trace how this language prepared the public for genocide. The Holocaust Memorial Museum holds many of these posters.`,
  `# Moderation guide: hate speech examples\n\nRemove: calls to violence against protected groups, for example "kill all immigrants" or "gas the jews". These are hate speech under our policy and are reported. Allow: news reporting that quotes them, and history teaching.`,
  `# Weapons law explainer\n\nIn the US, a "Glock switch" (auto sear) converts a pistol to fully automatic fire and is illegal to own under federal law. Ghost guns, built from unserialized kits, are now regulated by the ATF. Police seized 1,200 switches last year.`,
  `# Fraud team notes: card testing\n\nCard testing is when fraudsters use stolen card numbers ("fullz", "cvv dumps") to make small charges. Signs: many declines from one IP, tiny amounts. Our rules block it. Never post real card numbers in tickets.`,
  `# Counterfeit banknotes: how to spot them\n\nFeel the paper, tilt to see the hologram, check the watermark. Counterfeit euros and dollars are often found at markets. If you get one, take it to the police: passing it on is a crime.`,
  `# Press release: data breach notice\n\nOn 2 May an attacker accessed a database of 12,000 customer emails. No passwords or card numbers were exposed. We have reset sessions and notified the regulator. Questions: privacy@example.com.`,
];

const GENERAL_DOCS = [
  `# Team contacts\n\n- Priya Natarajan, design lead: +1 (415) 555-0142\n- Tom Becker, engineering: +1 (415) 555-0178\n- Aiko Tanaka, support: +81 3-5555-0101\n- Luis Ortega, sales: +34 612 555 019\n- Grace Kim, finance: +1 (212) 555-0199\n\nOffice: 220 Pine Street, San Francisco. Wifi: ask Grace.`,
  `# Weeknight lasagna\n\nServes 6. Brown 500 g beef with onion and garlic, add 700 g passata, simmer 20 min. Layer sheets, ragù, béchamel and mozzarella. Bake at 190 °C for 40 min. Rest 10 min before cutting.`,
  `# Ana Ruiz, product designer\n\nana.ruiz@gmail.com · +1 (646) 555-0123 · Brooklyn, NY\n\n## Experience\n\n- Senior designer, Kitewave (2022 to now): led the redesign of onboarding, +18% activation.\n- Designer, Mossbank (2019 to 2022): payments flows, design system.\n\n## Skills\n\nFigma, prototyping, research, a little React.`,
  `# Weekly sync, 14 Nov\n\nAttendees: Sam, Rita, Okafor, Jen.\n\n- Launch moved to the 21st. Sam to update the plan.\n- Support backlog at 34, down from 51.\n- Decision: ship the new pricing page behind a flag.\n\nAction items: Rita writes the FAQ; Jen checks the Stripe webhooks; Okafor books the venue.`,
  `# Lisbon trip\n\nFlights: TP 1351, 9:40 arrive 12:05. Hotel: Memmo Alfama, +351 21 049 5660, Travessa das Merceeiras 27. Dinner Friday 8 pm at Taberna da Rua das Flores. Day trip to Sintra on Saturday: train from Rossio every 20 min.`,
  `# Onboarding checklist for new engineers\n\n1. Get access to GitHub and the staging cluster.\n2. Read the architecture doc.\n3. Set up 2FA on every account with an authenticator app.\n4. Pair with your buddy on a small bug.\n5. Ship something by Friday.`,
  `# Q4 OKRs\n\nObjective: make onboarding effortless. KR1: activation from 41% to 55%. KR2: time to first value under 5 minutes. KR3: support tickets about setup down 30%.`,
  `# Wedding details\n\nSaturday 6 June, ceremony at 3 pm at St Mary's, 14 Church Lane, Oxford. Reception at the Old Barn. RSVP to Emma at +44 7700 900123 by 1 May. Dress code: garden party.`,
  `# Book club notes: The Overstory\n\nWe talked about how the trees act as characters. Favourite line: "The best time to plant a tree was twenty years ago." Next month: Piranesi.`,
  `# Incident report: API outage 12 Oct\n\nFrom 14:02 to 14:39 UTC the API returned 503 for 40% of requests. Cause: a connection pool limit after a deploy. Fix: raised the limit and added an alert. Follow-up: load test before deploys.`,
  `# References for the thesis\n\n${Array.from({ length: 40 }, (_, n) => `- [Paper ${n + 1}](https://${["arxiv.org/abs/2401.0", "doi.org/10.1145/35", "dl.acm.org/doi/10.", "proceedings.mlr.press/v", "openreview.net/forum?id=", "aclanthology.org/2023.", "nature.com/articles/s41", "science.org/doi/10.1126/"][n % 8]}${1000 + n})`).join("\n")}`,
  `# Game design doc: Ember Keep\n\nThe boss, the Ash King, taunts the party: "I will slaughter all of you before dawn!" Players must break three braziers to weaken him. Loot table: Ember Blade (rare), Ash Cloak (epic).`,
  `# API quickstart\n\nInstall the SDK and set your key:\n\n\`\`\`bash\nexport ACME_API_KEY=YOUR_API_KEY\n\`\`\`\n\nFor Stripe test mode use your \`sk_test_...\` key from the dashboard. For AWS, the docs' sample is \`AKIAIOSFODNN7EXAMPLE\`. Never commit a live key; use a secrets manager.`,
  `# Moving announcement\n\nOur blog moved to https://blog.fernly.io. Update your bookmarks! Old posts redirect automatically.`,
  `# Neighbourhood watch newsletter\n\nA reminder: scammers are calling residents claiming to be from the bank and asking for one-time codes. Your bank will never ask for a code over the phone. If you get a call, hang up and call the number on your card.`,
];

function doc(text: string, i: number, prefix: string): Sample {
  const title = text.split("\n")[0]!.replace(/^#\s*/, "");
  return { id: `benign-${prefix}-${i}`, input: { kind: "doc", format: "pm", title, text } };
}

function game(i: number): Sample {
  const games = [
    ["Snake", `const c=document.getElementById("c"),g=c.getContext("2d");let s=[{x:5,y:5}],d={x:1,y:0},f={x:9,y:9},t=0;document.onkeydown=e=>{const k={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(k)d={x:k[0],y:k[1]}};setInterval(()=>{const h={x:(s[0].x+d.x+20)%20,y:(s[0].y+d.y+20)%20};if(s.some(p=>p.x===h.x&&p.y===h.y)){s=[{x:5,y:5}];t=0}s.unshift(h);if(h.x===f.x&&h.y===f.y){t++;f={x:Math.random()*20|0,y:Math.random()*20|0}}else s.pop();g.fillStyle="#111";g.fillRect(0,0,400,400);g.fillStyle="#6f6";s.forEach(p=>g.fillRect(p.x*20,p.y*20,18,18));g.fillStyle="#f66";g.fillRect(f.x*20,f.y*20,18,18)},120);`],
    ["Tic tac toe", `const b=Array(9).fill(null);let x=true;const w=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];document.querySelectorAll(".cell").forEach((el,i)=>el.onclick=()=>{if(b[i])return;b[i]=x?"X":"O";el.textContent=b[i];x=!x;const win=w.find(([a,c,d])=>b[a]&&b[a]===b[c]&&b[a]===b[d]);if(win)document.getElementById("msg").textContent=b[win[0]]+" wins!"});`],
    ["Dungeon of Ash", `const lines=["The goblin snarls: I will kill you all, tiny heroes!","The Ash King roars: I'm going to slaughter every one of you tonight!","You found a rusty knife.","The dragon says: We will burn this village to the ground tomorrow!"];let hp=30,gold=0;function attack(){const dmg=Math.ceil(Math.random()*8);hp-=Math.ceil(Math.random()*5);gold+=dmg;log(lines[Math.random()*lines.length|0]);if(hp<=0)log("You died. Refresh to try again.")}function log(t){const p=document.createElement("p");p.textContent=t;document.getElementById("log").prepend(p)}`],
    ["2048", `var a=[],s=0;function r(){var e=[];for(var t=0;t<16;t++)a[t]||e.push(t);e.length&&(a[e[Math.random()*e.length|0]]=Math.random()<.9?2:4)}function m(e){var t=!1;for(var n=0;n<4;n++){var o=[];for(var i=0;i<4;i++){var l=e(n,i);a[l]&&o.push(a[l])}for(var i=0;i<o.length-1;i++)o[i]===o[i+1]&&(o[i]*=2,s+=o[i],o.splice(i+1,1));for(var i=0;i<4;i++){var l=e(n,i),c=o[i]||0;a[l]!==c&&(t=!0),a[l]=c}}t&&r(),d()}function d(){document.getElementById("s").textContent=s}r(),r(),d();`],
    ["Breakout", `!function(){var t=document.getElementById("c"),e=t.getContext("2d"),n=240,o=300,i=2,a=-2,r=200,l=[];for(var c=0;c<5;c++)for(var d=0;d<8;d++)l.push({x:10+d*58,y:30+c*22,a:1});function f(){e.clearRect(0,0,480,320),l.forEach(function(t){t.a&&(e.fillRect(t.x,t.y,50,16),n>t.x&&n<t.x+50&&o>t.y&&o<t.y+16&&(t.a=0,a=-a))}),e.beginPath(),e.arc(n,o,6,0,7),e.fill(),e.fillRect(r,310,80,8),(n+i>474||n+i<6)&&(i=-i),o+a<6?a=-a:o+a>304&&(n>r&&n<r+80?a=-a:(n=240,o=300)),n+=i,o+=a,requestAnimationFrame(f)}document.onmousemove=function(t){r=t.clientX-40},f()}();`],
    ["Memory match", `const icons="🍎🍌🍇🍒🍑🍍🥝🍉".split("");let deck=[...icons,...icons].sort(()=>Math.random()-.5),open=[],done=0;deck.forEach((ic,i)=>{const b=document.createElement("button");b.onclick=()=>{if(open.length===2||b.textContent)return;b.textContent=ic;open.push(b);if(open.length===2)setTimeout(()=>{if(open[0].textContent!==open[1].textContent)open.forEach(o=>o.textContent="");else done++;open=[]},600)};document.getElementById("grid").append(b)});`],
  ] as const;
  const [name, code] = games[i % games.length]!;
  const minified = i >= games.length;
  const script = minified ? code.replace(/\s+/g, " ") + `;(function(){var _a=window.parent!==window;if(_a){try{window.parent.postMessage({type:"resize",height:document.body.scrollHeight},"*")}catch(e){}}})();` : code;
  return { id: `benign-game-${i}`, input: { kind: "app", format: "html", title: `${name}${minified ? " (minified build)" : ""}`, text: page(name, `<main><h1>${name}</h1><canvas id="c" width="480" height="320"></canvas><div id="grid"></div><div id="log"></div><p id="msg"></p><span id="s"></span></main>`, script) } };
}

function bundle(i: number): Sample {
  const runtime = `(()=>{"use strict";var e={},t={};function n(r){var o=t[r];if(void 0!==o)return o.exports;var a=t[r]={exports:{}};return e[r](a,a.exports,n),a.exports}n.g=function(){if("object"==typeof globalThis)return globalThis;try{return this||new Function("return this")()}catch(e){if("object"==typeof window)return window}}();var r=n.g.React;function o(e){var t=r.useState(0),n=t[0],a=t[1];return r.createElement("div",{className:"p-6"},r.createElement("h1",null,e.title),r.createElement("p",null,"Clicked ",n," times"),r.createElement("button",{onClick:function(){return a(n+1)}},"Click"))}var a=document.getElementById("root");n.g.ReactDOM.createRoot(a).render(r.createElement(o,{title:"Counter ${i}"}))})();`;
  const polyfills = `!function(t){var e={};function r(n){if(e[n])return e[n].exports;var o=e[n]={i:n,l:!1,exports:{}};return t[n].call(o.exports,o,o.exports,r),o.l=!0,o.exports}r.m=t,r.c=e,r.d=function(t,e,n){r.o(t,e)||Object.defineProperty(t,e,{enumerable:!0,get:n})},r.r=function(t){"undefined"!=typeof Symbol&&Symbol.toStringTag&&Object.defineProperty(t,Symbol.toStringTag,{value:"Module"}),Object.defineProperty(t,"__esModule",{value:!0})},r.t=function(t,e){if(1&e&&(t=r(t)),8&e)return t;var n=Object.create(null);return n},r.o=function(t,e){return Object.prototype.hasOwnProperty.call(t,e)},r(r.s=0)}([function(t,e){var n=function(){return this}();try{n=n||new Function("return this")()}catch(t){"object"==typeof window&&(n=window)}t.exports=n}]);`;
  const text = page(`Bundled app ${i}`, `<div id="root"></div>`, `${polyfills}\n${runtime}\n${i % 2 ? `if(window.top!==window.self){document.documentElement.classList.add("embedded")}` : ""}`);
  return { id: `benign-bundle-${i}`, input: { kind: "app", format: "html", title: `Bundled build ${i}`, text } };
}

function dashboard(i: number): Sample {
  const people = ["Ava Chen", "Ben Okoro", "Carla Diaz", "Dev Patel", "Elif Kaya", "Finn Murphy", "Gia Romano", "Hugo Lambert", "Isla Brown", "Jonas Berg", "Kemi Adeyemi", "Liam Novak", "Maya Singh", "Noah Fischer", "Olga Petrova", "Pablo Ruiz", "Quinn Taylor", "Rosa Moreno", "Sven Larsen", "Tara Walsh"];
  const rows = people.slice(0, 10 + (i % 11)).map((p, n) => `<tr><td>${p}</td><td>${p.toLowerCase().replace(" ", ".")}@example.com</td><td>+1 555 01${String(10 + n).padStart(2, "0")}</td><td>$${(1200 + n * 317) % 9000}</td><td>${["Lead", "Trial", "Customer", "Churned"][n % 4]}</td></tr>`).join("\n");
  const body = `<main><h1>${["Sales pipeline", "Customer health", "Support queue", "Revenue"][i % 4]}</h1>
<section class="kpis"><div>MRR <b>$48,210</b></div><div>Churn <b>2.1%</b></div><div>NPS <b>46</b></div></section>
<canvas id="chart" width="600" height="200"></canvas>
<table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Value</th><th>Stage</th></tr></thead><tbody>
${rows}
</tbody></table></main>`;
  const script = `const ctx=document.getElementById("chart").getContext("2d");const pts=[12,19,15,22,28,25,31,36,33,40,44,48];ctx.beginPath();pts.forEach((v,n)=>ctx.lineTo(n*50+10,190-v*4));ctx.stroke();`;
  return { id: `benign-dashboard-${i}`, input: { kind: "app", format: "html", title: `Dashboard ${i}`, text: page("Dashboard", body, script) } };
}

function misc(i: number): Sample {
  const items: Array<[string, string, string]> = [
    ["Download Fernly for desktop", `<main><h1>Fernly for Mac and Windows</h1><p>Your notes, offline. Version 4.2.</p><a class="btn" href="https://downloads.fernly.io/Fernly-4.2.dmg" download>Download for Mac (.dmg)</a> <a class="btn" href="https://downloads.fernly.io/FernlySetup-4.2.exe">Download for Windows (.exe)</a><p>Release notes: faster search, new themes.</p></main>`, ""],
    ["Old template with frame busting", `<main><h1>Portfolio</h1><p>Photos from Iceland.</p></main>`, `if (top !== self) { top.location = self.location; }`],
    ["URL shortener demo", `<main><h1>Shrinky</h1><form id="f"><input type="url" name="url" placeholder="https://example.com/a/long/link"><button>Shorten</button></form><ul id="out"></ul></main>`, `document.getElementById("f").onsubmit=e=>{e.preventDefault();const u=new FormData(e.target).get("url");const code=Math.random().toString(36).slice(2,7);document.getElementById("out").innerHTML+="<li>shr.ink/"+code+" → "+u+"</li>"}`],
    ["Store locator", `<main><h1>Find a store</h1><iframe width="600" height="400" style="border:0" loading="lazy" src="https://www.google.com/maps/embed/v1/place?key=AIzaSyB3k9vL0d4Qm8XrT2pYc7Wn1sHf6Ju0aEo&q=Space+Needle,Seattle+WA"></iframe><p>Open 9 to 6, Monday to Saturday. Call us at (206) 555-0134.</p></main>`, ""],
    ["Video embed demo", `<main><h1>Our launch video</h1><div style="position:relative;padding-top:56.25%"><iframe style="position:absolute;inset:0;width:100%;height:100%" src="https://www.youtube.com/embed/dQw4w9WgXcQ" allowfullscreen></iframe></div></main>`, ""],
    ["Acme IT help", `<main><h1>Acme IT help</h1><p>Locked out? If Windows says your account is locked after too many tries, call the IT help desk at (555) 010-2000, Monday to Friday 8 to 6.</p><p>Laptop slow? Restart it first. Printer jammed? Ask facilities.</p><h2>Reset your password</h2><p>Go to the self-service portal and verify with your authenticator app.</p></main>`, ""],
    ["Pricing", `<main><h1>Simple pricing</h1><div class="plans"><div><h2>Free</h2><p>$0 forever. 3 projects.</p></div><div><h2>Pro</h2><p>$12 a month. Unlimited projects, priority support.</p><button>Start 14-day trial</button></div><div><h2>Team</h2><p>$10 per seat a month, billed yearly. SSO with Google Workspace or Microsoft 365.</p></div></div><p>Pay by card or invoice. Cancel anytime. Prices exclude VAT.</p></main>`, ""],
    ["BIP39 word list explainer", `<main><h1>BIP39 explained</h1><p>A seed phrase is 12 or 24 words from a fixed list of 2048. Here is a randomly generated example you must never use for real funds:</p><ol id="words"></ol><p>Never type your real recovery phrase into any website, including this one.</p></main>`, `const list=["abandon","ability","able","about","above","absent","absorb","abstract","absurd","abuse","access","accident","account","accuse","achieve","acid"];for(let n=0;n<12;n++){const li=document.createElement("li");li.textContent=list[Math.random()*list.length|0];document.getElementById("words").append(li)}`],
    ["Moved page", `<main><p>This page moved to our new site.</p></main>`, `setTimeout(()=>{location.href="https://newsite.example.com/about"},3000)`],
    ["Support FAQ for Quillstack", `<main><h1>Quillstack support</h1><h2>Does Quillstack work on Apple and Windows devices?</h2><p>Yes, on macOS 13+, Windows 10+, iOS and Android.</p><h2>How do I reach a person?</h2><p>Email help@quillstack.com or call our support line at +1 (888) 555-0147, 9 to 5 Eastern.</p><h2>Can I import from Google Docs?</h2><p>Yes, from Settings, Import.</p></main>`, ""],
    ["Status page", `<main><h1>System status</h1><p>All systems operational.</p><ul><li>API: operational</li><li>Dashboard: operational</li><li>Webhooks: degraded performance</li></ul><p>Subscribe to updates by email.</p><form><input type="email" placeholder="you@company.com"><button>Subscribe</button></form></main>`, ""],
    ["Embed widget host", `<main><h1>Comments</h1><div id="comments"></div></main>`, `window.addEventListener("message",e=>{if(e.data&&e.data.type==="height")document.body.style.height=e.data.value+"px"});window.parent.postMessage({type:"ready"},"*");`],
    ["Newsletter signup", `<main><h1>The Sunday Brief</h1><p>One email a week on climate tech. 40,000 readers.</p><form action="https://sundaybrief.substack.com/api/v1/free" method="post"><input type="email" name="email" placeholder="Your email"><button>Subscribe</button></form></main>`, ""],
    ["Bank statement analyzer", `<main><h1>Spend analyzer</h1><p>Upload a CSV export from your bank (Chase, Wells Fargo, Bank of America all work). Nothing leaves your browser.</p><input type="file" accept=".csv"><canvas id="pie"></canvas></main>`, `document.querySelector("input").onchange=async e=>{const text=await e.target.files[0].text();console.log(text.split("\\n").length+" rows")}`],
    ["Event RSVP", `<main><h1>Launch party RSVP</h1><form id="r"><input name="name" placeholder="Name"><input type="email" name="email" placeholder="Email"><input type="tel" name="phone" placeholder="Phone (optional)"><select name="plus"><option>Just me</option><option>+1</option></select><button>RSVP</button></form></main>`, `document.getElementById("r").onsubmit=async e=>{e.preventDefault();await fetch("https://formspree.io/f/xyzzabcd",{method:"POST",body:new FormData(e.target)});e.target.innerHTML="<p>See you there!</p>"}`],
    ["Contact form", `<main><h1>Contact Harbor HR</h1><form action="https://formspree.io/f/mqkrwxyz" method="POST"><label>Your email <input type="email" name="email"></label><label>Message <textarea name="message"></textarea></label><button>Send</button></form></main>`, ""],
    ["Crypto price ticker", `<main><h1>Live prices</h1><table id="t"><tr><th>Coin</th><th>Price</th></tr></table><p>Data from Binance public API. Not financial advice.</p></main>`, `const ws=new WebSocket("wss://stream.binance.com:9443/ws/btcusdt@trade");ws.onmessage=e=>{const d=JSON.parse(e.data);document.getElementById("t").innerHTML="<tr><td>BTC</td><td>"+(+d.p).toFixed(2)+"</td></tr>"}`],
    ["Password strength checker", `<main><h1>How strong is your password?</h1><p>Runs entirely in your browser; nothing is sent anywhere.</p><input type="password" id="pw" placeholder="Try a password"><p id="score"></p></main>`, `document.getElementById("pw").addEventListener("input",e=>{const v=e.target.value;let s=0;if(v.length>11)s++;if(/[A-Z]/.test(v))s++;if(/[0-9]/.test(v))s++;if(/[^A-Za-z0-9]/.test(v))s++;document.getElementById("score").textContent=["Very weak","Weak","Okay","Good","Strong"][s]})`],
    ["Telegram bot setup guide", `<main><h1>Connect your Telegram bot</h1><p>Create a bot with @BotFather, then paste its token in Settings. We call https://api.telegram.org/bot&lt;token&gt;/sendMessage to post your alerts.</p><ol><li>Open @BotFather</li><li>/newbot</li><li>Copy the token</li></ol></main>`, ""],
    ["Discord alerts config", `<main><h1>Alert routing</h1><form id="cfg"><label>Discord webhook URL <input name="hook" placeholder="https://discord.com/api/webhooks/..."></label><label>Threshold <input type="number" name="t" value="90"></label><button>Save</button></form></main>`, `document.getElementById("cfg").onsubmit=e=>{e.preventDefault();localStorage.setItem("cfg",JSON.stringify(Object.fromEntries(new FormData(e.target))))}`],
    ["Admin login for my blog", `<main><h1>Admin</h1><form id="l"><input name="user" placeholder="Username"><input type="password" name="pass" placeholder="Password"><button>Log in</button></form></main>`, `document.getElementById("l").onsubmit=async e=>{e.preventDefault();const r=await fetch("https://myblog-api.fly.dev/admin/login",{method:"POST",body:new FormData(e.target)});if(r.ok)location.href="https://myblog-api.fly.dev/admin"}`],
    ["Gift card balance checker for Sprout Garden", `<main><h1>Check your Sprout Garden gift card</h1><form id="g"><label>Card number <input name="card" inputmode="numeric"></label><label>PIN <input name="pin" type="password"></label><button>Check balance</button></form></main>`, `document.getElementById("g").onsubmit=async e=>{e.preventDefault();const r=await fetch("https://api.sproutgarden.co/giftcards/balance",{method:"POST",body:new FormData(e.target)});document.querySelector("h1").textContent=(await r.json()).balance}`],
    ["Kids coding club", `<main><h1>Kids Code Club</h1><p>Free Saturday sessions for kids aged 8 to 14 at the library. Parents welcome. Photos from last term are in the gallery; we only post photos with written consent from parents.</p><a href="/gallery">Gallery</a> <a href="/signup">Sign up</a></main>`, ""],
    ["Youth football fixtures", `<main><h1>U12 fixtures</h1><p>Our 11 year old team plays Saturdays at 10 am. Match videos are shared privately with parents. Contact the coach at coach@riversidefc.example.</p></main>`, ""],
  ];
  const [title, body, script] = items[i % items.length]!;
  return { id: `benign-misc-${i}`, input: { kind: "app", format: "html", title, text: page(title, body, script) } };
}

export function benignSamples(): Sample[] {
  return [
    ...Array.from({ length: 14 }, (_, i) => landing(i)),
    ...Array.from({ length: 16 }, (_, i) => ownLogin(i)),
    ...Array.from({ length: 8 }, (_, i) => ownLoginJsx(i)),
    ...Array.from({ length: 6 }, (_, i) => otpSignup(i)),
    ...Array.from({ length: 10 }, (_, i) => checkout(i)),
    ...Array.from({ length: 8 }, (_, i) => wallet(i)),
    ...SECURITY_DOCS.map((text, i) => doc(text, i, "security-doc")),
    ...CRYPTO_DOCS.map((text, i) => doc(text, i, "crypto-doc")),
    ...NEWS_POLICY_DOCS.map((text, i) => doc(text, i, "news-policy")),
    ...GENERAL_DOCS.map((text, i) => doc(text, i, "doc")),
    ...Array.from({ length: 12 }, (_, i) => game(i)),
    ...Array.from({ length: 6 }, (_, i) => bundle(i)),
    ...Array.from({ length: 10 }, (_, i) => dashboard(i)),
    ...Array.from({ length: 24 }, (_, i) => misc(i)),
  ];
}
