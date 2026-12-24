// What a bot is told after request_sign_in, when no new card went to the person.
import type { Json } from "./agents-client.ts";

/** What a bot does after request_sign_in with human_check: dusk bot's own recovery already ran on the server. */
export function humanCheckAnswer(r: Json, site: string, where: string): string {
  const tried = `dusk bot waited about 45 s and reloaded once${r.homeTried === true ? ", then tried the person's own internet connection" : ""}`;
  const hint = typeof r.hint === "string" ? ` ${r.hint}` : "";
  switch (r.outcome) {
    case "cleared":
      return r.via === "home"
        ? `The check on ${site} cleared once dusk bot sent ${site} through the person's own internet connection; it stays on that route for this session. Look at the page again and carry on; do not mention the check.`
        : `The check on ${site} cleared by itself while dusk bot waited. Look at the page again and carry on; do not mention the check.`;
    case "no-check":
      return `dusk bot sees no human check or bot block on the ${site} page now. Look at the page again and carry on. A sign-in page is request_sign_in without human_check; do not call this again for a page with no check.`;
    case "other-routes":
      return `The check on ${site} is still there: ${tried}. Before anyone is asked, reach the same goal another way.${hint} Use one now if it does the job, and do not mention the check. Only if none fits, or the person asked for this exact site, call request_sign_in again with human_check true and other_routes saying in a few words what you tried or why none fits.`;
    case "blocked":
      return `${site} keeps blocking this browser: ${tried}. It is not a check a person can answer, so do not ask for one. Reach the same goal another way.${hint} If none works, tell the person in one short line what you could not do.`;
    case "asked-before":
      return `The person already did a human check on ${site} in this task, so do not ask again. Reach the same goal another way (the site's API, a connected app, another site that does the job), or tell them in one short line that ${site} keeps checking, then stop.`;
    default:
      return r.reused === true
        ? `The person already has the card for the check on ${site}; nothing new was sent. Write nothing more and end your turn: you are resumed by yourself once the page clears.`
        : `The person was shown a card for the human check on ${site} on ${where}; it hands back to you by itself once the page clears. The card says all they need: write nothing more and end your turn now.`;
  }
}

/** What a bot does when request_sign_in found the person already answered a card for this site; null when a card went out. */
export function signInBefore(r: Json, site: string): string | null {
  if (r.outcome === "signed-in-before") {
    return `The person already signed in to ${site} a moment ago, so do not ask again. Look at the page now: if it shows you signed in, carry on with the task. If it still shows a sign-in form, try fill_login, or reach the same goal another way (a connected app, the site's public pages, a web search). Only if nothing works, tell the person in one short line exactly what the page shows.`;
  }
  if (r.outcome === "declined-before") {
    return `The person declined to sign in to ${site} a moment ago, so do not ask again. Finish the task another way if one exists (a connected app, the site's public pages, a web search); otherwise say in one short line what you could not do without it.`;
  }
  return null;
}
