import { isMausColor } from "../../shared/wire";
import type { Action } from "./store";

/** a bot in a colour this build has no palette for (a hand-edited config, an imported team) draws grey, not a crashed page */
export function withKnownColors(action: Action): Action {
  const known = <B extends { color?: unknown }>(bot: B): B => (isMausColor(bot.color) ? bot : { ...bot, color: "silver" });
  if (action.type === "hydrate") return action.bots.every((bot) => isMausColor(bot.color)) ? action : { ...action, bots: action.bots.map(known) };
  if (action.type === "botAdded") return { ...action, bot: known(action.bot) };
  if (action.type === "botPatched" && "color" in action.bot) return { ...action, bot: known(action.bot) };
  return action;
}
