// What a bot with the artifact tools knows about artifacts: the system prompt's line on when to make one, and the guide
// create_artifact carries on what runs in an app's sandbox and how one should look.

export const ARTIFACT_PROMPT =
  "long or many-part work to keep or share (plan, itinerary, schedule, budget, report, page, app, game, tracker) goes in an artifact (create_artifact) unasked, not a file; changes in update_artifact. Short asks stay inline: post, short email, names, fix, cover letter, a short weekly plan";

export const ARTIFACT_GUIDE =
  " An app is one file in a sandbox with no network: scripts only from jsDelivr, unpkg or cdnjs, Google Fonts, images as inline SVG or data URLs. No <form> (its submit is blocked), alert or popups: use button handlers. Storage resets on reload. A site is hash-linked sections; a game, a canvas." +
  " Design: one idea from the subject, not a template; a Google Font with character, not Inter or system fonts; 2-4 exact colours, one accent, no default blue, purple-blue gradient, glow, glass or emoji icons; real content, no lorem or invented stats; hover, focus and empty states; right at 390 and 1440. A doc: Markdown with headings, short paragraphs, tables where useful.";

export const ARTIFACT_REPLY_NOTE = "In your reply call it by what it is (the plan, the tracker), not an artifact unless the person said that word, and give no file path.";
