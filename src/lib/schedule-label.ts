import { atLocalTime } from "@/lib/routine-calendar";
import type { RoutineSchedule } from "@/lib/routines";
import { cronCadence, cronScheduleLabel, type CronCadence } from "../../shared/cron-label";
import { t } from "@/lib/i18n";
import { limitResetWhen } from "@/lib/limit-resets";
import { formatTime } from "@/lib/format-time";

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const FULL_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export function niceTime(at: number): string {
  return formatTime(at);
}

export function niceDate(at: number): string {
  return new Date(at).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
}

export function whenLabel(at: number): string {
  const date = new Date(at);
  const sameDay = new Date().toDateString() === date.toDateString();
  return sameDay ? niceTime(at) : date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function intervalLabel(minutes: number): string {
  if (minutes < 60) return `every ${minutes} min`;
  if (minutes === 60) return "every hour";
  if (minutes % 60 === 0) return `every ${minutes / 60} hr`;
  return `every ${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

function intervalRestrictions(schedule: Extract<RoutineSchedule, { type: "interval" }>): string[] {
  const details: string[] = [];
  if (schedule.weekdays && schedule.weekdays.length < 7) {
    details.push(schedule.weekdays.join(",") === "1,2,3,4,5"
      ? "weekdays"
      : schedule.weekdays.map((day) => DAY_NAMES[day]).join(", "));
  }
  if (schedule.window) {
    const wallTime = (time: string) => {
      const [hour, minute] = time.split(":").map(Number);
      return niceTime(new Date(2000, 0, 1, hour, minute).getTime());
    };
    details.push(`${wallTime(schedule.window.start)}–${wallTime(schedule.window.end)}`);
  }
  if (schedule.endsAt != null) {
    details.push(`until ${new Date(schedule.endsAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}`);
  }
  return details;
}

/** "Every minute", "Every 5 minutes", "Every hour at :15", "Every 3 hours on weekdays". */
export function cadenceWhen({ everyMinutes, atMinute, weekdays }: CronCadence): string {
  const when = everyMinutes === 1 ? t("automations.when.everyMinute")
    : everyMinutes < 60 ? t("automations.when.everyMinutes", { count: everyMinutes })
      : everyMinutes > 60 ? t("automations.when.everyHours", { count: everyMinutes / 60 })
        : atMinute ? t("automations.when.everyHourAt", { minute: String(atMinute).padStart(2, "0") })
          : t("automations.when.everyHour");
  return weekdays ? t("automations.when.onWeekdays", { when }) : when;
}

function cronLabel(schedule: Extract<RoutineSchedule, { type: "cron" }>): string {
  const cadence = cronCadence(schedule.expression);
  return cadence ? cadenceWhen(cadence) : cronScheduleLabel(schedule);
}

export function scheduleLabel(schedule: RoutineSchedule | { type: "once"; at: number } | { type: "daily"; time: string; weekdays: number[] }): string {
  if (schedule.type === "cron") return cronLabel(schedule);
  if (schedule.type === "limit_reset") return limitResetWhen(schedule);
  if (schedule.type === "once") return `${niceDate(schedule.at)}, ${niceTime(schedule.at)}`;
  if (schedule.type === "interval") {
    return [intervalLabel(schedule.everyMinutes), ...intervalRestrictions(schedule)].join(" · ");
  }
  const days = schedule.weekdays;
  const label = days.length === 7
    ? "every day"
    : days.join(",") === "1,2,3,4,5"
      ? "every weekday"
      : days.length === 1
        ? `weekly on ${FULL_DAY_NAMES[days[0]!]}`
        : days.map((day) => DAY_NAMES[day]).join(", ");
  return `${label} at ${niceTime(atLocalTime(Date.now(), schedule.time))}`;
}

export function scheduleSentence(schedule: RoutineSchedule): string {
  if (schedule.type === "cron") return cronLabel(schedule);
  if (schedule.type === "limit_reset") return limitResetWhen(schedule).toLocaleLowerCase();
  if (schedule.type === "interval") {
    const label = intervalLabel(schedule.everyMinutes);
    const lowercase = label.replace(/^Every /, "every ");
    const withMinutes = lowercase.replace(/(\d+) min(?!ute)/g, "$1 minutes");
    const cadence = withMinutes.replace(/(\d+) hr(?!our)/g, (_match, num) => {
      return num === "1" ? "1 hour" : `${num} hours`;
    });
    return [cadence, ...intervalRestrictions(schedule)].join(" · ");
  }
  if (schedule.type === "once") {
    return `once on ${niceDate(schedule.at)}, ${niceTime(schedule.at)}`;
  }
  const days = schedule.weekdays;
  const timeStr = niceTime(atLocalTime(Date.now(), schedule.time));

  if (days.length === 7) {
    return `every day at ${timeStr}`;
  }
  if (days.join(",") === "1,2,3,4,5") {
    return `every weekday at ${timeStr}`;
  }
  if (days.length === 1) {
    return `weekly on ${FULL_DAY_NAMES[days[0]!]} at ${timeStr}`;
  }

  return `${days.map((day) => DAY_NAMES[day]).join(", ")} at ${timeStr}`;
}
