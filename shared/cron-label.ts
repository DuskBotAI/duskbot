import { plainTimeZone } from "./plain-time-zone.ts";
import type { RoutineCronSchedule } from "./routine-schedule.ts";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type CronCadence = { everyMinutes: number; atMinute: number; weekdays: boolean };

/** A cron that is really a repeat (every minute, every N minutes or hours, hourly at a minute, optionally on weekdays):
 * how often, at which minute past the hour, and whether only on weekdays. null for anything tied to a clock time or a date. */
export function cronCadence(expression: string): CronCadence | null {
  const [minute, hour, day, month, weekday, ...rest] = expression.trim().split(/\s+/);
  if (rest.length || day !== "*" || month !== "*" || (weekday !== "*" && weekday !== "1-5" && weekday?.toUpperCase() !== "MON-FRI")) return null;
  const weekdays = weekday !== "*";
  const step = (field: string | undefined, max: number) => {
    if (field === "*") return 1;
    const n = /^(?:\*|0)\/(\d{1,2})$/.exec(field ?? "")?.[1];
    return n && Number(n) >= 1 && Number(n) <= max ? Number(n) : null;
  };
  const hours = step(hour, 23);
  const atMinute = /^\d{1,2}$/.test(minute ?? "") && Number(minute) <= 59 ? Number(minute) : null;
  if (hours === 1 && atMinute === null) {
    const minutes = step(minute, 59);
    return minutes === null ? null : { everyMinutes: minutes, atMinute: 0, weekdays };
  }
  return hours !== null && atMinute !== null ? { everyMinutes: hours * 60, atMinute, weekdays } : null;
}

/** Describe familiar presets; retain the exact expression for everything else.
 * This is presentation only, never a second parser or source of scheduling truth. */
export function cronScheduleLabel(schedule: RoutineCronSchedule): string {
  const [minute, hour, day, month, rawWeekday] = schedule.expression.trim().split(/\s+/);
  const weekday = rawWeekday?.toUpperCase().replace(/\b(SUN|MON|TUE|WED|THU|FRI|SAT)\b/g, (name) => String(DAY_NAMES.indexOf(name)));
  let label = `Cron ${schedule.expression}`;
  if (/^\d+$/.test(minute ?? "") && /^\d+$/.test(hour ?? "")) {
    const time = `${Number(hour)}:${minute!.padStart(2, "0")}`;
    const monthDay = /^\d+$/.test(day ?? "") ? Number(day) : null;
    if (weekday === "*" && month === "*") {
      if (day === "*") label = `Every day at ${time}`;
      else if (day === "L") label = `Monthly on the last day at ${time}`;
      else if (monthDay !== null) label = `Monthly on day ${monthDay} at ${time}`;
    } else if (weekday === "*" && /^\d+$/.test(month ?? "") && monthDay !== null) {
      const name = MONTHS[Number(month) - 1];
      if (name) label = `Yearly on ${name} ${monthDay} at ${time}`;
    } else if (day === "*" && month === "*") {
      if (weekday === "1-5") label = `Every weekday at ${time}`;
      else if (/^[0-7]$/.test(weekday ?? "")) label = `Weekly on ${WEEKDAYS[Number(weekday) % 7]} at ${time}`;
      else {
        const nth = /^([0-7])#([1-5]|L)$/i.exec(weekday ?? "");
        if (nth) {
          const order = nth[2]!.toUpperCase() === "L" ? "last" : ["", "first", "second", "third", "fourth", "fifth"][Number(nth[2])];
          label = `Monthly on the ${order} ${WEEKDAYS[Number(nth[1]) % 7]} at ${time}`;
        }
      }
    }
  }
  return `${label} ${plainTimeZone(schedule.timeZone)}`;
}
