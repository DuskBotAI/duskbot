import { useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { signOutServerSession, type SessionState } from "@/lib/session";
import { ConfirmDialog } from "./ConfirmDialog";

export function useServerSignOut(session: SessionState | null) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const available = session?.kind === "session" && !window.duskDesktop;
  async function confirm() {
    if (!available || busy.current) return;
    busy.current = true;
    setPending(true);
    setFailed(false);
    try {
      await signOutServerSession();
      window.location.replace("/pair");
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return {
    request: available ? () => { setFailed(false); setOpen(true); } : undefined,
    dialog: <ConfirmDialog open={open} title={t("serverSignOut.title")} confirmLabel={t("accounts.signOut")}
      body={<>{t("serverSignOut.body")}{failed && <p role="alert" className="mt-2 text-danger">{t("serverSignOut.failed")}</p>}</>}
      tone="neutral" pending={pending} onCancel={() => setOpen(false)} onConfirm={() => void confirm()} />,
  };
}
