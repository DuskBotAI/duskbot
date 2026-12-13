import { useMemo } from "react";
import { providerFittedAsks } from "@/lib/default-bot";
import { t } from "@/lib/i18n";
import { phoneApp } from "@/lib/store-app";
import { api, useStore, type Bot } from "@/state/store";
import { engineReady } from "./EngineLibrary";

/** Empty chat surface with provider-fitted suggested first jobs (extending introAsks). */
export function EmptyChat({ bot }: { bot: Bot }) {
  const { state } = useStore();
  const connectedProviders = useMemo(
    () =>
      state.instances
        .filter((inst) => engineReady(inst))
        .map((inst) => inst.driverKind || inst.instanceId),
    [state.instances],
  );
  const starters = useMemo(
    () => providerFittedAsks([], connectedProviders),
    [connectedProviders],
  );

  const sendStarter = (prompt: string) => {
    void api(`/api/bots/${encodeURIComponent(bot.id)}/messages`, {
      method: "POST",
      body: JSON.stringify({ text: prompt, threadId: bot.threadId }),
    }).catch(() => {});
  };

  if (phoneApp()) {
    return (
      <div className="flex min-h-[60dvh] flex-1 flex-col items-center justify-center gap-4 px-8" data-empty-chat={bot.id}>
        <p role="status" className="text-pretty text-center text-[15px] leading-[22px] text-ink/[0.56]">{t("chat.empty.status")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10" data-empty-chat={bot.id}>
      <span role="status" className="sr-only">{t("chat.empty.status")}</span>
      <div className="flex w-full max-w-[520px] flex-col items-center gap-3 text-center">
        <p className="m-0 text-[13px] text-ink-secondary">
          Start with a quick job for {bot.name}
        </p>
        <div data-empty-chat-starters="" className="flex flex-wrap items-center justify-center gap-2">
          {starters.map((job) => (
            <button
              key={job.id}
              type="button"
              data-empty-chat-starter={job.id}
              onClick={() => sendStarter(job.prompt)}
              className="rounded-full bg-ink/[0.045] px-3.5 py-2 text-[13px] leading-[18px] text-ink transition-colors hover:bg-ink/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
            >
              {job.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
