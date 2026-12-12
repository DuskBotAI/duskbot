// What the npm registry says about one Codex release, checked before anything of it is downloaded or run: both the
// `@openai/codex` launcher and this platform's build (`@openai/codex@<v>-<platform>`, the ~420 MB native binary) must carry
// SLSA provenance from github.com/openai/codex whose subject is the exact tarball the registry's integrity names.
// The repository is read twice: the statement's claim, and the identity of the Fulcio certificate that signed it (its
// SAN, the workflow that ran: https://github.com/openai/codex/.github/workflows/<file>@<ref>). That the certificate chains
// to Sigstore's Fulcio root, signed this envelope and is in the Rekor log is verified by npm (`npm audit signatures`)
// against what was installed; this file only reads the bundle.
import { X509Certificate } from "node:crypto";

export const CODEX_PACKAGE = "@openai/codex";
export const NPM_REGISTRY = "https://registry.npmjs.org/";
const SOURCE_REPOSITORY = "https://github.com/openai/codex";
const SLSA_PROVENANCE = "https://slsa.dev/provenance/v1";
const INTEGRITY = /^sha512-[A-Za-z0-9+/]{86}==$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const FETCH_TIMEOUT_MS = 15_000;

/** A release refused for what it is (no or wrong provenance, a mismatched digest): never installed again. */
export class CodexReleaseRefused extends Error {}

export interface CodexPackageMeta {
  /** The registry name and version: `@openai/codex` and `0.177.3`, or `0.177.3-darwin-arm64` for a platform build. */
  name: string;
  version: string;
  integrity: string;
}

export interface CheckedCodexRelease {
  version: string;
  /** `darwin-arm64`: the platform build's suffix, and the folder npm installs it under (`@openai/codex-darwin-arm64`). */
  platform: string;
  launcher: CodexPackageMeta;
  build: CodexPackageMeta;
}

/** Codex's own platform builds; anything else has none, and is never updated. */
export function codexPlatformSuffix(platform: NodeJS.Platform = process.platform, arch: string = process.arch): string | null {
  return ["darwin", "linux", "win32"].includes(platform) && ["x64", "arm64"].includes(arch) ? `${platform}-${arch}` : null;
}

async function getJson(fetchImpl: typeof fetch, url: string): Promise<unknown> {
  const response = await fetchImpl(url, { headers: { accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}`);
  return response.json();
}

const hexOf = (integrity: string) => Buffer.from(integrity.slice("sha512-".length), "base64").toString("hex");

/** The workflow URI in a Fulcio certificate's SAN, and whether Sigstore issued it; null when it is not one. */
export function certificateIdentity(rawBytes: string): { uri: string; sigstore: boolean } | null {
  try {
    const certificate = new X509Certificate(Buffer.from(rawBytes, "base64"));
    const uri = /URI:([^,\s]+)/.exec(certificate.subjectAltName ?? "")?.[1];
    return uri ? { uri, sigstore: /\bO=sigstore\.dev\b/.test(certificate.issuer) } : null;
  } catch {
    return null;
  }
}

/** The SLSA statement's subject and source, and its signing certificate's identity, from the registry's attestation
 * bundle for one package version. */
export function provenanceOf(bundle: unknown, identityOf: typeof certificateIdentity = certificateIdentity): Array<{ subject: string; sha512: string; repository: string; signer: string | null }> {
  const attestations = (bundle as { attestations?: unknown })?.attestations;
  if (!Array.isArray(attestations)) return [];
  return attestations.flatMap((attestation) => {
    const entry = attestation as { predicateType?: unknown; bundle?: { dsseEnvelope?: { payload?: unknown }; verificationMaterial?: { certificate?: { rawBytes?: unknown } } } };
    const raw = entry.bundle?.verificationMaterial?.certificate?.rawBytes;
    const identity = typeof raw === "string" ? identityOf(raw) : null;
    const signer = identity?.sigstore ? identity.uri : null;
    const payload = entry.bundle?.dsseEnvelope?.payload;
    if (entry.predicateType !== SLSA_PROVENANCE || typeof payload !== "string") return [];
    try {
      const statement = JSON.parse(Buffer.from(payload, "base64").toString("utf8")) as {
        predicateType?: unknown;
        subject?: Array<{ name?: unknown; digest?: { sha512?: unknown } }>;
        predicate?: { buildDefinition?: { externalParameters?: { workflow?: { repository?: unknown } } } };
      };
      if (statement.predicateType !== SLSA_PROVENANCE) return [];
      const repository = statement.predicate?.buildDefinition?.externalParameters?.workflow?.repository;
      return (statement.subject ?? []).flatMap((subject) => typeof subject.name === "string" && typeof subject.digest?.sha512 === "string" && typeof repository === "string"
        ? [{ subject: subject.name, sha512: subject.digest.sha512, repository, signer }] : []);
    } catch {
      return [];
    }
  });
}

async function checkPackage(fetchImpl: typeof fetch, version: string, identityOf: typeof certificateIdentity): Promise<CodexPackageMeta> {
  const doc = await getJson(fetchImpl, `${NPM_REGISTRY}${CODEX_PACKAGE}/${encodeURIComponent(version)}`) as {
    name?: unknown; version?: unknown; deprecated?: unknown; dist?: { integrity?: unknown; attestations?: { url?: unknown; provenance?: { predicateType?: unknown } } };
  };
  if (doc.name !== CODEX_PACKAGE || doc.version !== version) throw new CodexReleaseRefused(`the registry answered ${String(doc.name)}@${String(doc.version)} for ${CODEX_PACKAGE}@${version}`);
  if (typeof doc.deprecated === "string" && doc.deprecated) throw new Error(`${CODEX_PACKAGE}@${version} is deprecated`);
  const integrity = doc.dist?.integrity;
  if (typeof integrity !== "string" || !INTEGRITY.test(integrity)) throw new CodexReleaseRefused(`${CODEX_PACKAGE}@${version} has no sha512 integrity`);
  const url = doc.dist?.attestations?.url;
  if (typeof url !== "string" || !url.startsWith(`${NPM_REGISTRY}-/npm/v1/attestations/`) || doc.dist?.attestations?.provenance?.predicateType !== SLSA_PROVENANCE) {
    throw new CodexReleaseRefused(`${CODEX_PACKAGE}@${version} has no provenance`);
  }
  const subject = `pkg:npm/%40openai/codex@${version}`;
  const statements = provenanceOf(await getJson(fetchImpl, url), identityOf).filter((statement) => statement.subject === subject);
  if (!statements.length) throw new CodexReleaseRefused(`${CODEX_PACKAGE}@${version}'s provenance does not name it`);
  if (!statements.some((statement) => statement.sha512 === hexOf(integrity))) throw new CodexReleaseRefused(`${CODEX_PACKAGE}@${version}'s provenance is for another tarball`);
  if (!statements.every((statement) => statement.repository === SOURCE_REPOSITORY)) throw new CodexReleaseRefused(`${CODEX_PACKAGE}@${version} was not built from ${SOURCE_REPOSITORY}`);
  if (!statements.every((statement) => statement.signer?.startsWith(`${SOURCE_REPOSITORY}/.github/workflows/`))) {
    throw new CodexReleaseRefused(`${CODEX_PACKAGE}@${version}'s provenance was not signed by a ${SOURCE_REPOSITORY} workflow`);
  }
  return { name: CODEX_PACKAGE, version, integrity };
}

/** Throws CodexReleaseRefused for a release that must never be installed, any other error for one to try again later. */
export async function checkCodexRelease(version: string, options: { fetch?: typeof fetch; platform?: string | null; identityOf?: typeof certificateIdentity } = {}): Promise<CheckedCodexRelease> {
  if (!VERSION.test(version)) throw new CodexReleaseRefused(`not a release version: ${version}`);
  const platform = options.platform === undefined ? codexPlatformSuffix() : options.platform;
  if (!platform) throw new Error("Codex publishes no build for this platform");
  const fetchImpl = options.fetch ?? fetch;
  const identityOf = options.identityOf ?? certificateIdentity;
  const [launcher, build] = await Promise.all([checkPackage(fetchImpl, version, identityOf), checkPackage(fetchImpl, `${version}-${platform}`, identityOf)]);
  return { version, platform, launcher, build };
}
