// What a running step is, for the status line's words, shared by the server's derived label and the chat's own line.
// Security: a name is said only when it cannot be or hold a credential: never a path, a redaction, a long opaque run of
// characters (a key or token) or a file that holds secrets.

const PRIVATE_FILE = /^\.env|\.(?:pem|key|p12|pfx|keystore|kdbx|gpg|asc)$|^id_(?:rsa|dsa|ecdsa|ed25519)|credential|secret|token|password|passwd|^\.npmrc$|^\.netrc$|^\.pgpass$/i;
const OPAQUE = /«redacted|[A-Za-z0-9+/_-]{24,}|[0-9a-f]{16,}/i;
const NAME_MAX = 32;
const SITE = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i;

/** A file or program name the status line may say, or undefined. */
export function sayableName(name: string | undefined): string | undefined {
  const clean = name?.replace(/\p{Cc}/gu, "").trim();
  if (!clean || clean.length > NAME_MAX || OPAQUE.test(clean) || PRIVATE_FILE.test(clean) || /[\\/\s]/.test(clean)) return undefined;
  return clean;
}

/** A bare host name the status line may say ("ikea.com"), or undefined. */
export function sayableSite(site: string | undefined): string | undefined {
  const name = sayableName(site?.toLowerCase().replace(/^www\./, ""));
  return name && SITE.test(name) ? name : undefined;
}

export type CommandKind = "tests" | "install" | "check" | "build" | "start" | "git" | "files";

const RUNNER = "(?:npm|pnpm|yarn|bun|deno)";
const PACKAGE_RUNNER = /^(?:npx|pnpx|bunx|uvx|(?:npm|pnpm|yarn) (?:exec|dlx))\s+/i;
const KINDS: Array<[RegExp, CommandKind]> = [
  [new RegExp(`^(?:${RUNNER}(?: run)? (?:test|tests|spec)\\b|(?:cargo|go|dotnet|swift|flutter|mix|mvn|gradle|make|rake) test\\b|(?:vitest|jest|pytest|mocha|ava|rspec|phpunit|playwright|cypress|tox|nox)\\b|[\\w.-]+\\.(?:test|spec)\\.[cm]?[jt]sx?$|test_[\\w-]*\\.py$)`, "i"), "tests"],
  [new RegExp(`^(?:${RUNNER} (?:install|i|ci|add)\\b|(?:pip3?|uv|poetry|pipx|gem|brew|apt|apt-get|dnf|yum|apk|cargo|go) (?:install|add|get|sync)\\b|(?:npm|pnpm|yarn|bun|uv|poetry)$)`, "i"), "install"],
  [new RegExp(`^(?:${RUNNER}(?: run)? (?:lint|typecheck|check|format)\\b|(?:eslint|oxlint|biome|prettier|ruff|mypy|pyright|tsc|flake8|black)\\b|cargo (?:clippy|check)\\b)`, "i"), "check"],
  [new RegExp(`^(?:${RUNNER}(?: run)? build\\b|(?:cargo|go|dotnet|swift|gradle|mvn) build\\b|make\\b|webpack\\b|xcodebuild\\b|vite build\\b|next build\\b)`, "i"), "build"],
  [new RegExp(`^(?:${RUNNER}(?: run)? (?:dev|start|serve|preview)\\b|(?:uvicorn|flask|http-server|serve)\\b|vite$|next dev\\b)`, "i"), "start"],
  [/^(?:git|gh)\b/i, "git"],
  [/^(?:sed|cat|head|tail|less|rg|grep|ag|ls|find|fd|nl|wc|jq|tree|stat|file|du|pwd)\b/i, "files"],
];

/** What a command is for, read from its step target ("pnpm test", "git status", "ls src"), when it is a common kind. */
export function commandKind(target: string | undefined): CommandKind | undefined {
  const said = target?.trim().replace(PACKAGE_RUNNER, "");
  return said ? KINDS.find(([pattern]) => pattern.test(said))?.[1] : undefined;
}

const FETCHER = /^(?:curl|wget|http|xh)$/i;

/** A command's own name when nothing plainer fits: a script ("scrape.py") or a program ("ffmpeg"); a downloader names
 * its site instead. */
export function commandName(target: string | undefined): { program: string } | { site: string } | undefined {
  const [program, arg] = (target ?? "").trim().replace(PACKAGE_RUNNER, "").split(/\s+/);
  if (!program || OPAQUE.test(target!)) return undefined;
  if (FETCHER.test(program)) {
    const site = sayableSite(arg);
    return site ? { site } : undefined;
  }
  const name = sayableName(program);
  return name && /^[A-Za-z][\w+.-]*$/.test(name) ? { program: name } : undefined;
}
