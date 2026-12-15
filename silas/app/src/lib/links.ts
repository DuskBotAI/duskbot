import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

export async function openExternal(url: string) {
  if (!/^https?:\/\//i.test(url)) return;
  try {
    await openUrl(url);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

export function externalLinks(node: HTMLElement) {
  const onClick = (event: MouseEvent) => {
    const anchor = (event.target as HTMLElement).closest("a");
    if (!anchor || !node.contains(anchor)) return;
    event.preventDefault();
    void openExternal(anchor.href);
  };
  node.addEventListener("click", onClick);
  return { destroy: () => node.removeEventListener("click", onClick) };
}

export async function pickFile(title: string, extensions?: string[]): Promise<string | null> {
  const picked = await openDialog({
    title,
    multiple: false,
    directory: false,
    filters: extensions ? [{ name: title, extensions }] : undefined,
  });
  return typeof picked === "string" ? picked : null;
}

export async function pickFolder(title: string): Promise<string | null> {
  const picked = await openDialog({ title, directory: true, multiple: false });
  return typeof picked === "string" ? picked : null;
}
