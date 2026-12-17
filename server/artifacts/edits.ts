// update_artifact's targeted edits: each one replaces one exact passage of the artifact's current text, in order.

export const ARTIFACT_EDITS_MAX = 50;

export interface ArtifactEdit {
  find: string;
  replace: string;
}

export type ArtifactEditResult = { ok: true; text: string } | { ok: false; error: string };

const quote = (text: string) => JSON.stringify(text.length > 80 ? `${text.slice(0, 77)}...` : text);

export function applyArtifactEdits(text: string, edits: readonly ArtifactEdit[]): ArtifactEditResult {
  let next = text;
  for (const [index, edit] of edits.entries()) {
    const which = edits.length > 1 ? `Edit ${index + 1} (find ${quote(edit.find)})` : `The edit (find ${quote(edit.find)})`;
    if (!edit.find) return { ok: false, error: `${which} has nothing to find. Nothing was saved.` };
    const at = next.indexOf(edit.find);
    if (at < 0) return { ok: false, error: `${which} matches nothing in the current text. Nothing was saved: read it with list_artifacts and copy the passage exactly.` };
    if (next.indexOf(edit.find, at + 1) >= 0) return { ok: false, error: `${which} matches more than once. Nothing was saved: include more of the surrounding text so it matches one place.` };
    next = next.slice(0, at) + edit.replace + next.slice(at + edit.find.length);
  }
  return { ok: true, text: next };
}
