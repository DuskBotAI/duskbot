import CryptoKit
import Foundation
import Testing
@testable import DuskKit

/// Vectors made by running the phone app's, the link agent's and the server's own TypeScript and Node crypto
/// (Scripts/make-vectors.ts); DuskKit must match them byte for byte.
struct Vectors {
  let raw: JSONValue

  init() throws {
    let url = try #require(Bundle.module.url(forResource: "vectors", withExtension: "json", subdirectory: "Resources"))
    raw = try JSONDecoder().decode(JSONValue.self, from: Data(contentsOf: url))
  }

  subscript(_ key: String) -> JSONValue { raw[key] ?? .null }
  var now: Double { raw["now"]?.doubleValue ?? 0 }
}

func b64(_ value: JSONValue?) -> Data { Data(base64URL: value?.stringValue ?? "") ?? Data() }

@Suite struct RelayVectorTests {
  let v: Vectors
  init() throws { v = try Vectors() }

  @Test func `sha256 hex matches link-crypto`() {
    for item in v["sha256"].arrayValue ?? [] {
      #expect(LinkCrypto.sha256hex(item["input"]?.stringValue ?? "") == item["hex"]?.stringValue)
    }
  }

  @Test func `typed code lookup id and seal key match the phone and the server`() {
    let items = v["codeKeys"].arrayValue ?? []
    #expect(items.count == 3)
    for item in items {
      let (lookupId, key) = PairingLink.codeKeys(item["code"]?.stringValue ?? "")
      #expect(lookupId == item["lookupId"]?.stringValue)
      #expect(key.withUnsafeBytes { Data($0) } == b64(item["key"]))
    }
  }

  @Test func `a lookup sealed by the server opens to its payload`() throws {
    let lookup = v["lookup"]
    let payload = try PairingLink.openLookup(sealed: lookup["sealed"]?.stringValue ?? "", code: lookup["code"]?.stringValue ?? "")
    #expect(payload.grant.id == lookup["payload"]?["grant"]?["id"]?.stringValue)
    #expect(payload.workspace.environmentId == "env_vectors")
    #expect(payload.via.first?.kind == "relay")
  }

  @Test func `device channel key equals the phone's and the agent's derivation`() throws {
    let d = v["deviceKey"]
    let key = try LinkCrypto.deviceChannelKey(priv: d["phonePriv"]?.stringValue ?? "", agentPub: d["agentPub"]?.stringValue ?? "", channel: d["channel"]?.stringValue ?? "")
    #expect(key.withUnsafeBytes { Data($0) } == b64(d["key"]))
    let secrets = RelaySecrets(priv: d["phonePriv"]?.stringValue ?? "", pub: d["phonePub"]?.stringValue ?? "", token: d["phoneToken"]?.stringValue ?? "")
    #expect(secrets.announcement["verifier"]?.stringValue == d["verifier"]?.stringValue)
    let raw = try #require(LinkCrypto.rawPrivateKey(pkcs8: b64(d["phonePriv"])))
    #expect(raw == b64(v["pkcs8"]["raw"]))
    #expect(try Curve25519.KeyAgreement.PrivateKey(rawRepresentation: raw).publicKey.rawRepresentation == b64(d["phonePub"]))
  }

  @Test func `generated relay secrets use the PKCS#8 encoding the app stores`() throws {
    let secrets = RelaySecrets.generate()
    let pkcs8 = b64(.string(secrets.priv))
    #expect(pkcs8.count == 48)
    #expect(pkcs8.prefix(16) == LinkCrypto.pkcs8Prefix)
    let raw = try #require(LinkCrypto.rawPrivateKey(pkcs8: pkcs8))
    #expect(try Curve25519.KeyAgreement.PrivateKey(rawRepresentation: raw).publicKey.rawRepresentation == b64(.string(secrets.pub)))
    #expect(b64(.string(secrets.token)).count == 32)
  }

  @Test func `AES-GCM seal is byte for byte the web crypto one`() throws {
    let items = v["seals"].arrayValue ?? []
    #expect(items.count == 4)
    for item in items {
      let key = SymmetricKey(data: b64(item["key"]))
      let aad = item["aad"]?.stringValue ?? ""
      let sealed = try LinkCrypto.seal(b64(item["plain"]), key: key, aad: aad, iv: b64(item["iv"]))
      #expect(sealed.base64URLEncoded == item["sealed"]?.stringValue)
      if b64(item["plain"]).isEmpty {
        // link-crypto refuses anything under 29 bytes, so an empty frame never opens on either side
        #expect(throws: DuskError.self) { try LinkCrypto.open(b64(item["sealed"]), key: key, aad: aad) }
        continue
      }
      #expect(try LinkCrypto.open(b64(item["sealed"]), key: key, aad: aad) == b64(item["plain"]))
      #expect(throws: DuskError.self) { try LinkCrypto.open(b64(item["sealed"]), key: key, aad: aad + "x") }
    }
  }

  static func frame(_ object: JSONValue) -> RelayFrame {
    RelayFrame(t: object["t"]?.stringValue ?? "", r: object["r"]?.stringValue ?? "", method: object["method"]?.stringValue, path: object["path"]?.stringValue,
               headers: object["headers"]?.objectValue?.compactMapValues(\.stringValue), end: object["end"]?.boolValue, d: object["d"]?.stringValue,
               op: object["op"]?.stringValue, data: object["data"])
  }

  @Test func `frames to the place seal exactly as the app's relay client does`() throws {
    let key = SymmetricKey(data: b64(v["deviceKey"]["key"]))
    let channel = v["deviceKey"]["channel"]?.stringValue ?? ""
    let items = v["toVps"].arrayValue ?? []
    #expect(items.count == 5)
    for item in items {
      let frame = Self.frame(item["frame"] ?? .null)
      let plain = item["plain"]?.stringValue ?? ""
      if frame.t == "ctl" {
        // the control op's nested object keeps JavaScript insertion order, which a dictionary does not; compare values
        let ours = try JSONDecoder().decode(JSONValue.self, from: Data(frame.json(ts: v.now).utf8))
        #expect(ours == (try JSONDecoder().decode(JSONValue.self, from: Data(plain.utf8))))
        continue
      }
      #expect(frame.json(ts: v.now) == plain)
      #expect(try frame.sealed(key: key, channel: channel, direction: "to-vps", ts: v.now, iv: b64(item["iv"])) == item["sealed"]?.stringValue)
    }
  }

  @Test func `frames the link agent sealed open, once, inside the time window`() throws {
    let key = SymmetricKey(data: b64(v["deviceKey"]["key"]))
    let channel = v["deviceKey"]["channel"]?.stringValue ?? ""
    let now = v.now
    let guardNow = FrameGuard(now: { now })
    let items = v["toApp"].arrayValue ?? []
    #expect(items.count == 6)
    for item in items {
      let sealed = item["sealed"]?.stringValue ?? ""
      let expected = item["frame"] ?? .null
      let frame = try #require(try RelayFrame.open(sealed, key: key, channel: channel, direction: "to-app", guard: guardNow))
      #expect(frame.t == expected["t"]?.stringValue)
      #expect(frame.r == expected["r"]?.stringValue)
      #expect(frame.ts == now)
      switch frame.t {
      case "head":
        #expect(frame.status == 200)
        #expect(frame.headers?["x-dusk-cloud-power"] == "awake")
        #expect(frame.since == now - 5000)
      case "data": #expect(Data(base64URL: frame.d ?? "") == Data("{\"ok\":true}".utf8))
      case "end": #expect(frame.n == 11)
      case "err": #expect(frame.message == "upstream closed")
      case "ctl": #expect(frame.ok == true && frame.data?["type"]?.stringValue == "answer")
      case "bytes": #expect(frame.b == b64(expected["b"]))
      default: Issue.record("unexpected frame \(frame.t)")
      }
      #expect(try RelayFrame.open(sealed, key: key, channel: channel, direction: "to-app", guard: guardNow) == nil, "a replay is refused")
      #expect(throws: DuskError.self) { try RelayFrame.open(sealed, key: key, channel: channel, direction: "to-vps", guard: FrameGuard(now: { now })) }
    }
    let late = try RelayFrame.open(items[0]["sealed"]?.stringValue ?? "", key: key, channel: channel, direction: "to-app", guard: FrameGuard(now: { now + 5 * 60_000 + 1 }))
    #expect(late == nil, "a frame more than five minutes off is refused")
  }

  @Test func `push previews and done lines sealed by the server open with the phone key`() throws {
    let p = v["preview"]
    let key = try Curve25519.KeyAgreement.PrivateKey(rawRepresentation: b64(p["priv"]))
    #expect(key.publicKey.rawRepresentation == b64(p["pub"]))
    #expect(SealedText.open(p["sealed"]?.stringValue ?? "", key: key, salt: SealedText.pushPreviewSalt) == p["text"]?.stringValue)
    #expect(SealedText.open(p["turnLine"]?.stringValue ?? "", key: key, salt: SealedText.turnLineSalt) == p["turnLineText"]?.stringValue)
    #expect(SealedText.open(p["sealed"]?.stringValue ?? "", key: key, salt: SealedText.turnLineSalt) == nil)
  }

  @Test func `frame JSON escapes like JSON.stringify`() {
    #expect(JSText.quoted("a/b\"c\\\n\u{01}é") == "\"a/b\\\"c\\\\\\n\\u0001é\"")
    #expect(JSText.number(1_796_653_866_000) == "1796653866000")
  }

  @Test func `relay clock follows the link service when it is 3 s or more off`() {
    let clock = RelayClock(system: { 1_000_000_000_000 })
    clock.note(dateHeader: "Sun, 09 Sep 2001 01:46:41 GMT")
    #expect(clock.now == 1_000_000_000_000)
    clock.note(dateHeader: "Sun, 09 Sep 2001 01:47:40 GMT")
    #expect(clock.now == 1_000_000_060_000 + 500)
  }
}
