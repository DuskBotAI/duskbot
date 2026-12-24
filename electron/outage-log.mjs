/**
 * One line when something starts failing, or starts failing another way, and one when it works again: a retry that keeps
 * failing the same way (offline for hours, a server that keeps refusing) writes nothing more.
 * @param {(line: string) => void} log
 */
export function createOutageLog(log) {
  let cause = null, tries = 0;
  return {
    /** `why` names the failure; the line is written only when it differs from the last one's */
    failed(why, line) {
      tries += 1;
      const key = String(why);
      if (key === cause) return;
      cause = key;
      log(line);
    },
    /** it worked: `line` is written only after a failure was */
    ok(line) {
      if (cause === null) return;
      const failures = tries;
      cause = null;
      tries = 0;
      if (line) log(`${line} (after ${failures} failed ${failures === 1 ? "try" : "tries"})`);
    },
    failing: () => cause !== null,
  };
}

/** an error's own words, or its code or name when it has none (Node's AggregateError from a failed dial has no message) */
export const errorText = (error) => error?.message || error?.code || error?.errors?.[0]?.message || error?.name || String(error ?? "unknown error");
