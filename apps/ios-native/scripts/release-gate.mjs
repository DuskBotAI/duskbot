// Fails when a built DuskBot.app must not go to the App Store. build-release.sh runs it on the exported .ipa:
//
//   node apps/ios-native/scripts/release-gate.mjs <DuskBot.app> [--unsigned] [--build <number>] [--team <id>]
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { flaggedHashes, inspect } from "../../mobile/scripts/release-gate.mjs";

const native = fileURLToPath(new URL("..", import.meta.url));
const SHARED = "bot.dusk.shared";
const APP_GROUP = "group.bot.dusk.mobile";
const BUNDLES = [
  { path: "", id: "bot.dusk.mobile", keychain: ["bot.dusk.mobile", SHARED], appGroup: true },
  { path: "PlugIns/DuskWidgets.appex", id: "bot.dusk.mobile.widgets", keychain: [SHARED] },
  { path: "PlugIns/DuskShare.appex", id: "bot.dusk.mobile.share", keychain: [SHARED], appGroup: true },
  { path: "PlugIns/DuskNotifications.appex", id: "bot.dusk.mobile.notifications", keychain: [SHARED] },
  { path: "Watch/DuskWatch.app", id: "bot.dusk.mobile.watchkitapp", keychain: [SHARED], watch: true },
  { path: "Watch/DuskWatch.app/PlugIns/DuskWatchComplications.appex", id: "bot.dusk.mobile.watchkitapp.complications", keychain: [SHARED], watch: true },
];
/** Symbols behind Apple's required-reason API categories. */
const REASON_APIS = [
  ["NSPrivacyAccessedAPICategoryUserDefaults", /^_OBJC_CLASS_\$_NSUserDefaults$|^_\$s7SwiftUI10AppStorage/],
  ["NSPrivacyAccessedAPICategoryFileTimestamp", /^_(f|l)?stat(at)?(\$INODE64)?$|^_getattrlist(bulk|at)?$|^_fgetattrlist$|^_NSFile(Creation|Modification)Date$|^_NSURL(ContentModification|Creation)DateKey$/],
  ["NSPrivacyAccessedAPICategorySystemBootTime", /^_mach_absolute_time$|systemUptime/],
  ["NSPrivacyAccessedAPICategoryDiskSpace", /^_f?statv?fs(\$INODE64)?$|^_NSFileSystem(Free)?Size$|^_NSURLVolume(Available|Total)Capacity/],
  ["NSPrivacyAccessedAPICategoryActiveKeyboards", /activeInputModes/],
];

const { values: args, positionals: [app] } = parseArgs({ allowPositionals: true, options: { unsigned: { type: "boolean" }, build: { type: "string" }, team: { type: "string" } } });
if (!app || !existsSync(app)) { console.error("usage: release-gate.mjs <DuskBot.app> [--unsigned] [--build <number>] [--team <id>]"); process.exit(2); }

const failures = [];
const check = (what, pass, detail = "") => {
  console.log(`  ${pass ? "ok    " : "FAILED"}  ${what}${detail ? ` (${detail})` : ""}`);
  if (!pass) failures.push(what);
};
const run = (cmd, argv, input) => execFileSync(cmd, argv, { input, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["pipe", "pipe", "ignore"] });
const attempt = (work, fallback) => { try { return work(); } catch { return fallback; } };
// plutil has no JSON for dates and data, which only profiles carry
const plist = (xml) => JSON.parse(run("plutil", ["-convert", "json", "-o", "-", "-"], xml.replace(/<date>(.*?)<\/date>/g, "<string>$1</string>").replace(/<data>[\s\S]*?<\/data>/g, "<string></string>")));
const plistFile = (file) => plist(run("plutil", ["-convert", "xml1", "-o", "-", file]));
const same = (a, b) => JSON.stringify([...(a ?? [])].sort()) === JSON.stringify([...b].sort());

const appInfo = plistFile(join(app, "Info.plist"));
const version = appInfo.CFBundleShortVersionString;
console.log(`DuskBot ${version} (${appInfo.CFBundleVersion}), iOS ${appInfo.MinimumOSVersion}+`);
if (args.build) check("the build number is the one asked for", appInfo.CFBundleVersion === args.build, appInfo.CFBundleVersion);
check("export compliance answered: no non-exempt encryption", appInfo.ITSAppUsesNonExemptEncryption === false);

const found = [app, ...["PlugIns", "Watch", "Watch/DuskWatch.app/PlugIns"].flatMap((dir) => attempt(() => readdirSync(join(app, dir)).map((name) => join(app, dir, name)), []))]
  .filter((path) => /\.(app|appex)$/.test(path)).map((path) => path.slice(app.length + 1));
check("exactly the app, its extensions and the watch app are inside", same(found, BUNDLES.map((bundle) => bundle.path)), found.filter(Boolean).join(", "));

for (const bundle of BUNDLES) {
  const dir = join(app, bundle.path);
  console.log(bundle.path || "DuskBot.app");
  if (!existsSync(dir)) { check("embedded", false); continue; }
  const info = plistFile(join(dir, "Info.plist"));
  check("bundle id, version and build match the app", info.CFBundleIdentifier === bundle.id && info.CFBundleShortVersionString === version && info.CFBundleVersion === appInfo.CFBundleVersion, info.CFBundleIdentifier);
  if (bundle.path.endsWith("DuskWatch.app")) check("the watch app names the iPhone app as its companion", info.WKApplication === true && info.WKCompanionAppBundleIdentifier === "bot.dusk.mobile");

  const binary = join(dir, info.CFBundleExecutable);
  const archs = run("lipo", ["-archs", binary]).trim();
  check("built for 64-bit devices", archs.split(" ").includes("arm64"), archs);
  // a Debug build keeps its code in <name>.debug.dylib beside a stub executable
  const libraries = readdirSync(dir).filter((name) => name.endsWith(".dylib"));
  check("a Release build", !libraries.some((name) => name.endsWith(".debug.dylib")), libraries.join(", "));
  const code = [binary, ...libraries.map((name) => join(dir, name)), ...attempt(() => readdirSync(join(dir, "Frameworks")), []).filter((name) => name.endsWith(".framework")).map((name) => join(dir, "Frameworks", name, name.slice(0, -10)))];
  const strings = code.map((file) => run("strings", ["-a", "-n", "8", file])).join("\n");
  // Swift stores string literals of 15 bytes or fewer inside instructions, so only longer names can be seen here;
  // build-release.sh also checks that Release defines neither DEBUG nor DUSK_PERF
  const debug = [...new Set(strings.match(/\bdusk(?:ExportPreviewKey|AccountOrigin|LiveActivity|PlaceVariant)\b|\bdusk-perf\b/g) ?? [])];
  check("no debug launch arguments", !debug.length, debug.join(", "));

  const manifest = attempt(() => plistFile(join(dir, "PrivacyInfo.xcprivacy")), null);
  const names = [...code.flatMap((file) => run("nm", ["-u", file]).split("\n").map((line) => line.trim())), ...strings.split("\n")];
  const used = REASON_APIS.filter(([, symbol]) => names.some((name) => symbol.test(name))).map(([category]) => category);
  const declared = (manifest?.NSPrivacyAccessedAPITypes ?? []).filter((entry) => entry.NSPrivacyAccessedAPITypeReasons?.length).map((entry) => entry.NSPrivacyAccessedAPIType);
  const undeclared = used.filter((category) => !declared.includes(category));
  const short = (list) => list.map((category) => category.replace("NSPrivacyAccessedAPICategory", "")).join(", ");
  check("privacy manifest present, no tracking", manifest?.NSPrivacyTracking === false && !manifest.NSPrivacyTrackingDomains?.length);
  check("privacy manifest covers the required-reason APIs the binary uses", !undeclared.length, undeclared.length ? `undeclared: ${short(undeclared)}` : short(used) || "none used");

  if (args.unsigned) continue;
  check("signature valid", attempt(() => { run("codesign", ["--verify", "--strict", dir]); return true; }, false));
  const entitlements = attempt(() => plist(run("codesign", ["-d", "--entitlements", "-", "--xml", dir])), {});
  const team = entitlements["com.apple.developer.team-identifier"];
  check("signed by the right team, not debuggable", Boolean(team) && (!args.team || team === args.team) && entitlements["get-task-allow"] !== true);
  check("Keychain groups", same(entitlements["keychain-access-groups"], bundle.keychain.map((group) => `${team}.${group}`)), bundle.keychain.join(", "));
  if (bundle.appGroup) check("app group", same(entitlements["com.apple.security.application-groups"], [APP_GROUP]), APP_GROUP);
  if (!bundle.path) {
    check("push is production", entitlements["aps-environment"] === "production", entitlements["aps-environment"]);
    check("Sign in with Apple", same(entitlements["com.apple.developer.applesignin"], ["Default"]));
    check("associated domains", same(entitlements["com.apple.developer.associated-domains"], ["applinks:dusk.bot"]), "applinks:dusk.bot");
    check("communication notifications", entitlements["com.apple.developer.usernotifications.communication"] === true);
  }
  const profile = attempt(() => plist(run("security", ["cms", "-D", "-i", join(dir, "embedded.mobileprovision")])), null);
  check("App Store profile", Boolean(profile) && !profile.ProvisionedDevices && !profile.ProvisionsAllDevices && Date.parse(profile.ExpirationDate) > Date.now(), profile?.Name);
}

console.log("assets");
const flagged = flaggedHashes();
// the asset catalogs are compiled in the bundle, so their source files are checked too
const places = [app, ...["App/Resources", "Watch/Resources", "Widgets", "ShareExtension"].map((dir) => join(native, dir)).filter(existsSync)];
const copied = places.flatMap((dir) => inspect(dir, flagged).map((problem) => `${dir === app ? "" : dir.slice(native.length)}/${problem}`));
check(`no flagged assets in the bundle or its sources (${flagged.size} known)`, !copied.length, copied.join("; "));

if (failures.length) { console.error(`release gate: ${failures.length} failed, this build must not go to the App Store`); process.exit(1); }
console.log("release gate: all passed");
