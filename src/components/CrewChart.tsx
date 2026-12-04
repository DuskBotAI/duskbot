import { useEffect, useState } from "react";
import { botOwner, chiefScope } from "../../shared/bot-owner";
import { t } from "@/lib/i18n";
import { api, type Bot, useStore } from "@/state/store";
import { ownerOf, teamBotName, useTeamPeople, type TeamPeople } from "@/state/team-people";
import { BotAvatar } from "./Avatar";
import { Card, ItemRow, NoteRow } from "./ListRows";

type Handoff = { sourceBotId: string; targetBotId: string; threadId: string };
type TeamMap = { queued: Handoff[]; running: Handoff[]; waiting?: Handoff[] };

function CrewMember({ bot, team }: { bot: Bot; team: TeamPeople | null }) {
  const owner = ownerOf(bot, team);
  const title = bot.chiefOfStaff ? t("crew.chart.chief") : bot.title;
  return (
    <ItemRow
      title={<span className="flex items-center gap-2"><BotAvatar bot={bot} state="idle" size={22} animated={false} />{teamBotName(bot, team)}</span>}
      hint={title}
      value={owner?.name}
    />
  );
}

export function CrewChart() {
  const { state } = useStore();
  const team = useTeamPeople();
  const [map, setMap] = useState<TeamMap | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    let next: ReturnType<typeof setTimeout> | undefined;
    const refresh = async () => {
      try {
        const result = await api<TeamMap>("/api/team-map", { background: true, signal: stop.signal });
        if (!stop.signal.aborted) { setMap(result); setFailed(false); }
      } catch {
        if (!stop.signal.aborted) setFailed(true);
      } finally {
        if (!stop.signal.aborted) next = setTimeout(refresh, 3_000);
      }
    };
    void refresh();
    return () => { stop.abort(); clearTimeout(next); };
  }, []);

  const bots = state.bots.filter((bot) => !bot.hidden);
  const botById = new Map(bots.map((bot) => [bot.id, bot]));
  const chiefs = bots.filter((bot) => bot.chiefOfStaff);
  const chiefByScope = new Map(chiefs.map((bot) => [chiefScope(bot), bot.id]));
  const directReports = new Map<string, Bot[]>();
  const independent: Bot[] = [];
  for (const bot of bots) {
    if (bot.chiefOfStaff) continue;
    const chief = team && !botOwner(bot) ? undefined : chiefByScope.get(chiefScope(bot));
    if (!chief) { independent.push(bot); continue; }
    const reports = directReports.get(chief) ?? [];
    reports.push(bot);
    directReports.set(chief, reports);
  }
  const live = new Map((["running", "waiting", "queued"] as const).flatMap((status) => (map?.[status] ?? []).flatMap((edge) => {
    const from = botById.get(edge.sourceBotId), to = botById.get(edge.targetBotId);
    const key = `${status}:${edge.threadId}:${edge.sourceBotId}:${edge.targetBotId}`;
    return from && to ? [[key, { status, from: teamBotName(from, team), to: teamBotName(to, team) }] as const] : [];
  })));

  return (
    <div className="flex flex-col gap-5" data-crew-chart>
      <Card label={t("crew.chart.members")}>
        {!bots.length && <NoteRow>{t("crew.chart.noBots")}</NoteRow>}
        {chiefs.map((chief) => (
          <div key={chief.id} className="min-w-0">
            <CrewMember bot={chief} team={team} />
            {directReports.get(chief.id)?.length ? (
              <ul aria-label={t("crew.chart.reports", { name: chief.name })} className="ms-5 border-s border-ink/15 ps-3">
                {directReports.get(chief.id)!.map((bot) => <li key={bot.id}><CrewMember bot={bot} team={team} /></li>)}
              </ul>
            ) : null}
          </div>
        ))}
        {independent.map((bot) => <CrewMember key={bot.id} bot={bot} team={team} />)}
      </Card>
      <Card label={t("crew.chart.handoffs")}>
        {failed ? <NoteRow tone="danger">{t("crew.chart.failed")}</NoteRow> : !map ? <NoteRow>{t("common.checking")}</NoteRow>
          : !live.size ? <NoteRow>{t("crew.chart.noHandoffs")}</NoteRow>
          : [...live].map(([key, { status, from, to }]) => (
            <ItemRow key={key} title={t(`crew.chart.${status}`, { from, to })} />
          ))}
      </Card>
    </div>
  );
}
