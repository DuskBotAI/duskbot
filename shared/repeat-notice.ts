const SHOWN_ARGS = 80;

/** The line the loop guard adds to a chat while a turn keeps making one call. */
export const repeatNotice = (times: number, tool: string, args: string) =>
  `Same call repeated ${times}× (${tool}: ${args.slice(0, SHOWN_ARGS)}${args.length > SHOWN_ARGS ? "…" : ""}), it may be stuck`;

export const isRepeatNotice = (name: string | undefined) => /^Same call repeated \d+× \(/.test(name ?? "");
