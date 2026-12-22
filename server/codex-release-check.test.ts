import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { certificateIdentity, checkCodexRelease, codexPlatformSuffix, CodexReleaseRefused, provenanceOf } from "./codex-release-check.ts";

const integrityOf = (seed: string) => `sha512-${Buffer.alloc(64, seed).toString("base64")}`;
const hexOf = (seed: string) => Buffer.alloc(64, seed).toString("hex");

const SIGNER = "https://github.com/openai/codex/.github/workflows/rust-release.yml@refs/tags/rust-v0.177.3";
/** Stands in for reading a Fulcio certificate: the test's "certificate" is `sigstore:<uri>` or `other:<uri>`. */
const identityOf = (raw: string) => ({ uri: raw.slice(raw.indexOf(":") + 1), sigstore: raw.startsWith("sigstore:") });

function bundle(subject: string, sha512: string, repository = "https://github.com/openai/codex", certificate = `sigstore:${SIGNER}`) {
  const statement = { predicateType: "https://slsa.dev/provenance/v1", subject: [{ name: subject, digest: { sha512 } }],
    predicate: { buildDefinition: { externalParameters: { workflow: { ref: "refs/tags/rust-v0.177.3", repository, path: ".github/workflows/rust-release.yml" } } } } };
  return { attestations: [{ predicateType: "https://slsa.dev/provenance/v1", bundle: { dsseEnvelope: { payload: Buffer.from(JSON.stringify(statement)).toString("base64") }, verificationMaterial: { certificate: { rawBytes: certificate } } } }] };
}

/** The registry for 0.177.3 and its darwin-arm64 build, as it answered on 2026-12-12, with `edit` changing one answer. */
function registry(edit: (url: string, body: any) => any = (_url, body) => body): typeof fetch {
  return (async (input: string) => {
    const url = String(input);
    const docs: Record<string, unknown> = {};
    for (const [version, seed] of [["0.177.3", "a"], ["0.177.3-darwin-arm64", "b"]] as const) {
      const attestations = `https://registry.npmjs.org/-/npm/v1/attestations/@openai%2fcodex@${version}`;
      docs[`https://registry.npmjs.org/@openai/codex/${encodeURIComponent(version)}`] = { name: "@openai/codex", version,
        dist: { integrity: integrityOf(seed), attestations: { url: attestations, provenance: { predicateType: "https://slsa.dev/provenance/v1" } } } };
      docs[attestations] = bundle(`pkg:npm/%40openai/codex@${version}`, hexOf(seed));
    }
    const body = edit(url, structuredClone(docs[url]));
    return body === undefined ? new Response("not found", { status: 404 }) : Response.json(body);
  }) as typeof fetch;
}

describe("checkCodexRelease", () => {
  it("passes a release whose launcher and platform build both carry provenance from openai/codex for their exact tarball", async () => {
    await expect(checkCodexRelease("0.177.3", { fetch: registry(), platform: "darwin-arm64", identityOf })).resolves.toEqual({
      version: "0.177.3", platform: "darwin-arm64",
      launcher: { name: "@openai/codex", version: "0.177.3", integrity: integrityOf("a") },
      build: { name: "@openai/codex", version: "0.177.3-darwin-arm64", integrity: integrityOf("b") },
    });
  });

  it.each([
    ["the platform build has no provenance", (url: string, body: any) => { if (url.endsWith("darwin-arm64") && body?.dist) delete body.dist.attestations; return body; }, "has no provenance"],
    ["the provenance names another repository", (url: string, body: any) => url.includes("attestations") && url.endsWith("0.177.3") ? bundle("pkg:npm/%40openai/codex@0.177.3", hexOf("a"), "https://github.com/someone/codex") : body, "was not built from"],
    ["the provenance is for another tarball", (url: string, body: any) => url.includes("attestations") && url.endsWith("darwin-arm64") ? bundle("pkg:npm/%40openai/codex@0.177.3-darwin-arm64", hexOf("c")) : body, "for another tarball"],
    ["the provenance names another package", (url: string, body: any) => url.includes("attestations") && url.endsWith("0.177.3") ? bundle("pkg:npm/%40openai/other@0.177.3", hexOf("a")) : body, "does not name it"],
    ["the claim says openai/codex but another repository's workflow signed it", (url: string, body: any) => url.includes("attestations") && url.endsWith("0.177.3")
      ? bundle("pkg:npm/%40openai/codex@0.177.3", hexOf("a"), "https://github.com/openai/codex", "sigstore:https://github.com/someone/codex/.github/workflows/x.yml@refs/heads/main") : body, "not signed by"],
    ["the certificate is not Sigstore's", (url: string, body: any) => url.includes("attestations") && url.endsWith("darwin-arm64")
      ? bundle("pkg:npm/%40openai/codex@0.177.3-darwin-arm64", hexOf("b"), "https://github.com/openai/codex", `other:${SIGNER}`) : body, "not signed by"],
    ["the attestations live off the registry", (_url: string, body: any) => { if (body?.dist) body.dist.attestations.url = "https://evil.test/a"; return body; }, "has no provenance"],
    ["the registry answers another version", (_url: string, body: any) => body?.dist ? { ...body, version: "0.177.2" } : body, "answered"],
  ])("refuses for good when %s", async (_name, edit, said) => {
    await expect(checkCodexRelease("0.177.3", { fetch: registry(edit), platform: "darwin-arm64", identityOf }))
      .rejects.toSatisfy((error: Error) => error instanceof CodexReleaseRefused && error.message.includes(said));
  });

  it("only waits for a deprecated release, a registry error, or a platform Codex has no build for", async () => {
    const deprecated = registry((url, body) => body?.dist && !url.endsWith("arm64") ? { ...body, deprecated: "use 0.177.4" } : body);
    for (const attempt of [
      checkCodexRelease("0.177.3", { fetch: deprecated, platform: "darwin-arm64", identityOf }),
      checkCodexRelease("0.177.3", { fetch: registry(() => undefined), platform: "darwin-arm64", identityOf }),
      checkCodexRelease("0.177.3", { fetch: registry(), platform: null, identityOf }),
    ]) await expect(attempt).rejects.toSatisfy((error: Error) => !(error instanceof CodexReleaseRefused));
  });

  it("reads the workflow identity from the real 0.177.3 darwin-arm64 provenance certificate", () => {
    const raw = readFileSync(new URL("./testing/fixtures/codex-0.177.3-darwin-arm64-provenance-cert.b64", import.meta.url), "utf8").trim();
    expect(certificateIdentity(raw)).toEqual({ uri: SIGNER, sigstore: true });
    expect(certificateIdentity("bm90IGEgY2VydA==")).toBeNull();
  });

  it("knows Codex's platform builds", () => {
    expect(codexPlatformSuffix("darwin", "arm64")).toBe("darwin-arm64");
    expect(codexPlatformSuffix("win32", "x64")).toBe("win32-x64");
    expect(codexPlatformSuffix("freebsd", "x64")).toBeNull();
    expect(provenanceOf({ attestations: [{ predicateType: "https://github.com/npm/attestation/tree/main/specs/publish/v0.1" }] })).toEqual([]);
  });
});
