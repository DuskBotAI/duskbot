// The mining guard. InstaBox forbids mining and pauses a machine that reaches a known pool, and repeated pauses put the
// whole workspace at risk, so a cloud on a free trial never gets a packet through to one: its own firewall refuses the
// pools' servers. InstaBox's network policy (read 2026-12-27) only takes a list of what is allowed, never of what is not.
// The rules run where the owner has root, so they are put back at every look; a miner that removes them meets the
// provider's own check, whose lock blocks the trial (billing's abuseLocked).
import { resolve4, resolve6 } from "node:dns/promises";
import { isIP } from "node:net";
import { visitorAddress } from "../../dashboard/server/billing/trial-risk.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import type { MachineProvider } from "./provider.ts";

/** servers used only for mining, refused on every port. Only tries at these block a trial by itself */
export const POOL_ADDRESSES: readonly string[] = [
  "69.164.251.242", // bntpool.com, reached by the trial miners of 2026-12-26 and 12-27
  "141.94.96.71", "141.94.96.144", "141.94.96.195", "104.243.43.115", "104.243.33.118", // supportxmr.com (2026-12-27)
  "139.99.69.109", "139.180.185.71", "139.180.209.157", "52.128.244.230", // moneroocean.stream, hashvault.pro, c3pool (2026-12-27)
];
/** Security: these names' owners choose where they point, so an address learned from one is refused only on ports no
 *  ordinary service uses, and tries at it only tell the operator: a name pointed at GitHub blocks nobody */
export const POOL_HOSTS: readonly string[] = ("bntpool.com pool.supportxmr.com pool-fr.supportxmr.com pool-nyc.supportxmr.com gulf.moneroocean.stream xmr-eu1.nanopool.org xmr-us-east1.nanopool.org xmr-asia1.nanopool.org "
  + "pool.hashvault.pro xmrpool.eu mine.c3pool.com auto.c3pool.org rx.unmineable.com stratum-eu.rplant.xyz stratum-na.rplant.xyz stratum-asia.rplant.xyz de.monero.herominers.com de.zephyr.herominers.com "
  + "stratum.ravenminer.com eu.luckpool.net na.luckpool.net ap.luckpool.net mine.zpool.ca xmr.kryptex.network fr-zephyr.miningocean.org donate.v2.xmrig.com donate.ssl.xmrig.com stratum.vipor.net us.vipor.net pool.verus.io").split(" ");

/** how often a running trial's rules are put back and its refused tries read */
export const POOLS_LOOK_MS = 5 * 60_000;
const NAMES_FRESH_MS = 3_600_000, NAME_WAIT_MS = 3_000, NAMED_MAX = 400;
/** refused connections to pools, web ports aside, between two looks that only a miner makes: one retries every few seconds */
export const POOL_TRIES = 20;
/** tries that piled up over a longer gap (a service outage, looks that failed) say nothing about their pace */
const TRIES_WINDOW_MS = 2 * POOLS_LOOK_MS;
/** web, ssh, dns, mail, git, databases, brokers */
const ORDINARY_PORTS = "{ 21, 22, 25, 53, 80, 110, 143, 443, 465, 587, 853, 989, 990, 993, 995, 1433, 1521, 1883, 2525, 3306, 5222, 5432, 5671, 5672, 6379, 6380, 6543, 8883, 9092, 9418, 11211, 27015-27019 }";

export interface PoolState {
  serverId: string; at: number; tries: number;
  /** the tries that block a trial were first seen */
  seenAt: number | null;
  /** the operator heard of tries at a named pool */
  namedAt?: number | null;
}

export interface PoolResolver { v4(host: string): Promise<string[]>; v6(host: string): Promise<string[]> }
const system: PoolResolver = { v4: resolve4, v6: resolve6 };
export function createPoolNames(resolver: PoolResolver = system, now: () => number = Date.now) {
  const known = new Map<string, string[]>();
  let readAt = -Infinity, reading: Promise<void> | null = null;
  const answer = async (ask: Promise<string[]>) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try { return await Promise.race([ask, new Promise<null>(resolve => { timer = setTimeout(resolve, NAME_WAIT_MS, null); timer.unref?.(); })]); }
    catch { return null; }
    finally { clearTimeout(timer); }
  };
  async function read() {
    await Promise.all(POOL_HOSTS.map(async host => {
      const [v4, v6] = await Promise.all([answer(resolver.v4(host)), answer(resolver.v6(host))]);
      const found = [...v4 ?? [], ...v6 ?? []].filter(address => visitorAddress(address) !== null);
      if (found.length) known.set(host, found);
    }));
    readAt = now();
  }
  /** the servers behind the names, a name that does not answer keeping its last ones */
  return async (): Promise<string[]> => {
    if (now() - readAt >= NAMES_FRESH_MS) await (reading ??= read().finally(() => { reading = null; }));
    return [...new Set([...known.values()].flat())].sort().slice(0, NAMED_MAX);
  };
}

const TABLE = "inet dusk_pools";
const setOf = (name: string, type: string, addresses: string[]) => ` set ${name} { type ${type}; ${addresses.length ? `elements = { ${addresses.join(", ")} }; ` : ""}}\\n`;
/** the rules replaced whole in one transaction, so there is no moment without them; prints the tries the old ones refused */
export function poolBlockCommand(named: readonly string[], always: readonly string[] = POOL_ADDRESSES): string {
  for (const address of [...named, ...always]) if (!isIP(address) || address.includes("%")) throw new Error("pools: bad address");
  const of = (list: readonly string[], kind: number) => list.filter(address => isIP(address) === kind);
  const match = ` ip daddr @always4 jump refuse; ip6 daddr @always6 jump refuse; ip daddr @named4 tcp dport != ${ORDINARY_PORTS} jump refuse_named; ip6 daddr @named6 tcp dport != ${ORDINARY_PORTS} jump refuse_named; `;
  const rules = `table ${TABLE}\\ndelete table ${TABLE}\\ntable ${TABLE} {\\n counter tries { }\\n counter named { }\\n`
    + setOf("always4", "ipv4_addr", of(always, 4)) + setOf("always6", "ipv6_addr", of(always, 6)) + setOf("named4", "ipv4_addr", of(named, 4)) + setOf("named6", "ipv6_addr", of(named, 6))
    + ` chain refuse { tcp dport != { 80, 443 } ct state new counter name tries; meta l4proto tcp reject with tcp reset; drop; }\\n`
    + ` chain refuse_named { ct state new counter name named; reject with tcp reset; }\\n`
    + ` chain sent { type filter hook output priority -10; policy accept;${match}}\\n`
    + ` chain passed { type filter hook forward priority -10; policy accept;${match}}\\n}\\n`;
  const count = (name: string) => `$(sudo -n nft list counter ${TABLE} ${name} 2>/dev/null | sed -n 's/.*packets \\([0-9]*\\).*/\\1/p')`;
  return `export PATH="$PATH:/usr/sbin:/sbin"; tries=${count("tries")}; named=${count("named")}; printf '${rules}' | sudo -n nft -f - && echo "pools \${tries:-0} \${named:-0}"`;
}
export const POOL_LIFT_COMMAND = `export PATH="$PATH:/usr/sbin:/sbin"; if sudo -n nft list table ${TABLE} >/dev/null 2>&1; then sudo -n nft delete table ${TABLE} || exit 1; fi; echo lifted`;

export interface PoolGuardDeps {
  provider: Pick<MachineProvider, "run">;
  now(): number;
  save(c: StoredCloud): void;
  log(c: StoredCloud, action: string, reason: string, detail?: Record<string, string | number | boolean | null>): void;
  /** on a free trial, and not an account the trial rules leave alone */
  trial(c: StoredCloud): boolean;
  /** blocks the trial; true when it is blocked now */
  mining(c: StoredCloud, since: number): boolean;
  alert(c: StoredCloud, since: number, blocked: boolean, tries: number): void;
  names(): Promise<string[]>;
}
export function createPoolGuard(deps: PoolGuardDeps) {
  return {
    /** one look at a running trial: right after each wake, then every POOLS_LOOK_MS */
    async step(c: StoredCloud, up: boolean): Promise<void> {
      const b = c.managed, serverId = c.serverId;
      if (!b || !serverId || !up || c.suspended !== null) return;
      const last = b.pools?.serverId === serverId ? b.pools : null, t = deps.now();
      if (!deps.trial(c)) {
        // a customer now: the rules come off, once
        if (!b.pools || last && t - last.at < 60_000) return;
        const lifted = last ? await deps.provider.run(serverId, POOL_LIFT_COMMAND, 15).catch(() => null) : null;
        if (last && !lifted?.ok) last.at = t; else b.pools = null;
        deps.save(c);
        return;
      }
      if (last && t - last.at < POOLS_LOOK_MS && last.at >= c.powerSince) return;
      const done = await deps.provider.run(serverId, poolBlockCommand(await deps.names()), 15).catch(() => null);
      const read = done?.ok ? /^pools (\d+) (\d+)$/m.exec(done.stdout) : null, recent = !!last && t - last.at <= TRIES_WINDOW_MS;
      const tries = read && recent ? Number(read[1]) : 0, named = read && recent ? Number(read[2]) : 0;
      if (!read && !last) console.warn(`managed: cloud ${c.id}: the mining pools could not be blocked, tried again`);
      const next: PoolState = { serverId, at: t, tries: (last?.tries ?? 0) + tries, seenAt: last?.seenAt ?? null, namedAt: last?.namedAt ?? null };
      b.pools = next;
      if (tries >= POOL_TRIES) {
        const first = next.seenAt === null;
        next.seenAt ??= t;
        const blocked = deps.mining(c, next.seenAt);
        if (first) { deps.log(c, "mining_refused", blocked ? "blocked" : "seen", { tries }); deps.alert(c, next.seenAt, blocked, tries); }
      } else if (named >= POOL_TRIES && next.namedAt === null) {
        next.namedAt = t;
        deps.log(c, "mining_refused", "seen", { tries: named }); deps.alert(c, t, false, named);
      }
      deps.save(c);
    },
  };
}
