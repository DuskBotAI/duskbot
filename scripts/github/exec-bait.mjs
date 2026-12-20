// a comment that asks the reader to paste a command which downloads and runs remote code, the usual "fix" posted on
// fresh issues by throwaway accounts. only patterns no real support answer needs.
const PATTERNS = [
  /\biex\s*[(\s"'`$]/i,
  /\binvoke-expression\b/i,
  /\b(?:irm|iwr|invoke-restmethod|invoke-webrequest)\b[^\n]*\|\s*(?:iex|invoke-expression)\b/i,
  /\bpowershell(?:\.exe)?\b[^\n]*\s-(?:e|ec|en|enc|encodedcommand)\s+[a-z0-9+/=]{16,}/i,
  /\b(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/i,
  /\bmshta(?:\.exe)?\s+https?:/i,
  /\b(?:certutil|bitsadmin)\b[^\n]*\bhttps?:/i,
  /\[(?:system\.)?convert\]::frombase64string\b/i,
];

/** The first pattern the text matches, or null. */
export function execBait(text) {
  if (typeof text !== "string" || !text) return null;
  for (const pattern of PATTERNS) if (pattern.test(text)) return pattern.source;
  return null;
}

const TRUSTED = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

/** Whether a comment by this author association should be hidden. */
export function shouldHide(body, association) {
  return !TRUSTED.has(String(association ?? "").toUpperCase()) && execBait(body) !== null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.stdout.write(shouldHide(process.env.COMMENT_BODY, process.env.COMMENT_ASSOCIATION) ? "hide" : "keep");
}
