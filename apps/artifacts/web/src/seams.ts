// The pieces other parts of the artifacts app supply, behind the props this app agreed with them.
import type { ArtifactFormat } from "./lib/contract";

export interface PreviewFrameProps {
  source: string;
  format: Exclude<ArtifactFormat, "pm">;
  title: string;
  theme: "light" | "dark";
  user: { id: string; name: string; avatar?: string; role: "viewer" | "commenter" | "editor" | "owner" } | null;
  onError?: (error: { message: string; line?: number }) => void;
  onSize?: (height: number) => void;
}

export type { DocEditorProps } from "./components/DocEditor";
export type { PresencePeer as Peer } from "./lib/live";

export { PreviewFrame, type PreviewFrameHandle } from "./components/PreviewFrame";
export { DocEditor } from "./components/DocEditor";
export { usePresence } from "./lib/live";
