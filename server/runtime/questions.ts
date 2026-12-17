// A bot's question to the person, read the same way wherever it was asked.
import type { AskQuestion } from "../../shared/ask-question.ts";
import type { Assignment } from "./types.ts";

/** At Full access ("Just do it") a teammate's question is its requester's to answer, in work the person or their routine
 * started. Security: work an outside event started (a webhook, a relay, a guest) still asks the person, since its brief
 * is not the person's authority. */
export const requesterDecides = (a: Pick<Assignment, "level" | "requester" | "origin">): boolean =>
  a.level === "full" && a.requester.kind === "bot_turn" && a.origin.kind !== "outside";

// What only the person can do, however a bot words it: sign in (or pass a sign-in code), pay, hand over a secret or an
// account of their own, or say which of their accounts, mailboxes or logins to use. English and German stems; anything
// else a bot can decide.
const PERSON_ONLY = new RegExp([
  "sign(?:ed|ing)?[- ]?(?:in|on)", "log(?:ged|ging)?[- ]?in", "login", "2fa", "two[- ]factor", "one[- ]time (?:code|password)", "otp\\b",
  "verification code", "security code", "captcha", "passkey", "password", "passcode", "secret", "api[- ]?key", "access token",
  "credential", "pay\\b", "pays\\b", "paying", "payment", "purchas", "buy\\b", "buying", "credit card", "card details",
  "(?:your|their) (?:own )?accounts?\\b", "connect your", "anmeld", "einlogg", "passwort", "kennwort", "zugangsdaten", "schlüssel",
  "bezahl", "zahlung", "kaufen", "kreditkarte", "(?:ihr|dein)(?:em|en|e)? konto",
  "which (?:of (?:your|their|his|her) )?(?:(?!of |the )[\\w-]+ ){0,3}[\\w-]*(?:accounts?|mailbox(?:es)?|inbox(?:es)?|logins?)\\b",
  "welche[snm]? (?:(?!des |der |dem |von )[\\w-]+ ){0,3}[\\w-]*(?:konto|konten|postf|login|zugang|anmeldung)",
].map((stem) => `\\b${stem}`).join("|"), "iu");

/** Whether a question asks for something no bot can give: a sign-in, a payment, a secret or the person's own account. */
export function personOnly(question: string): boolean {
  return PERSON_ONLY.test(question);
}

// What stays the person's call even at Full access, however a bot words it: a deletion or anything that cannot be undone,
// money, and words that go out to other people. English and German stems.
const CONSEQUENTIAL = new RegExp([
  "delet", "remov", "eras", "wip(?:e|ing)", "destroy", "purg", "drop\\b", "uninstall", "overwrit", "reset", "discard", "revok",
  "cancel", "unsubscrib", "close (?:the |your |their |my )?account", "permanent", "irreversib", "undone", "force[- ]push",
  "spend", "cost", "charg", "subscri", "billing", "invoice", "order\\b", "book(?:ing)?\\b", "upgrade", "refund", "transfer", "money",
  "send", "sent\\b", "post\\b", "posting", "publish", "tweet", "email", "e-mail", "mail (?:it|them|this)", "repl(?:y|ies) to", "messag", "invit", "share",
  "announc", "notify", "go live", "l(?:ö|oe)sch", "entfern", "kündig", "endgültig", "senden", "schick", "veröffentlich", "kosten", "bestell",
].map((stem) => `\\b${stem}`).join("|"), "iu");

/** Whether a question is still the person's at Full access: what only they can give, or a deletion, money or a send. */
export function asksThePerson(question: string): boolean {
  return personOnly(question) || CONSEQUENTIAL.test(question);
}

/** Whether a structured ask is the bot's own ask_user choice, the only kind Full access may hand back with "decide it
 * yourself": every question offers options, and no question, option or option note asks for what stays the person's.
 * Security: an engine's native question, plan approval, permission or sign-in prompt is never one, so it reaches them. */
export function ownChoice(ask: { ownAsk?: true; summary: string; questions?: AskQuestion[]; choices?: string[] } | undefined): boolean {
  if (ask?.ownAsk !== true) return false;
  const questions = ask.questions?.length ? ask.questions : [{ question: ask.summary, options: (ask.choices ?? []).map((label) => ({ label })) }];
  return questions.every((one: AskQuestion) => one.options.length > 1
    && ![one.question, ...one.options.flatMap((option) => [option.label, option.description ?? ""])].some(asksThePerson));
}

/** A NEEDS INPUT question split from the default its asker named after it (`Default: …`), when it named one. */
export function withDefault(question: string): { question: string; default?: string } {
  const named = /^([\s\S]*?)\s*\bDefault:\s*(\S[^\r\n]*)/i.exec(question);
  const asked = named?.[1]?.trim();
  return named && asked ? { question: asked, default: named[2]!.trim() } : { question };
}
