import type { ArtifactListItem, PendingInvite } from "./contract";

export function withoutInvite(invites: readonly PendingInvite[], id: string): PendingInvite[] {
  return invites.filter((i) => i.id !== id);
}

/** An accepted artifact goes to the top of the list, once. */
export function joinAccepted(items: readonly ArtifactListItem[] | null, artifact: ArtifactListItem): ArtifactListItem[] {
  return [artifact, ...(items ?? []).filter((a) => a.id !== artifact.id)];
}
