import { INSTALL_FAIL_REASONS, type InstallFailReason } from "../../shared/product-signals";
import { t } from "@/lib/i18n";

export function installReasonOf(cause: unknown): InstallFailReason | null {
  const reason = (cause as { body?: { reason?: unknown } } | null)?.body?.reason;
  return typeof reason === "string" && (INSTALL_FAIL_REASONS as readonly string[]).includes(reason) ? reason as InstallFailReason : null;
}

export function installFailedText(reason: InstallFailReason | null | undefined, name: string): string {
  return reason && reason !== "other" ? t(`engineSetup.installProblem.${reason}`, { name }) : t("engineSetup.installFailed", { name });
}
