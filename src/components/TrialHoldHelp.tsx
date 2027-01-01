import { t } from "@/lib/i18n";
import { supportMail } from "@/mobile/legal";

/** Where someone whose trial was paused writes when it looks wrong. `outside`: the desktop window hands the draft to the
 * mail app instead of following the link itself. */
export function TrialHoldHelp({ className, linkClassName = "", outside = false }: { className: string; linkClassName?: string; outside?: boolean }) {
  return <p data-trial-hold-help="" className={className}>{t("trialHold.wrong")}{" "}
    <a href={supportMail(t("trialHold.mailSubject"))} {...(outside ? { target: "_blank", rel: "noreferrer" } : {})}
      className={`whitespace-nowrap text-ink underline underline-offset-2 ${linkClassName}`}>{t("trialHold.write")}</a></p>;
}
