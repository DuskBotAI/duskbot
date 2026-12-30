import CryptoKit
import Foundation

/// The phone's relay keys for one place (`relay.<placeId>` in the secret store): its X25519 pair and the channel token
/// whose sha256 hex the place holds as `verifier` (src/mobile/transport/link-crypto.ts `RelaySecrets`). `priv` is
/// base64url PKCS#8 (RFC 8410), as WebCrypto exports it, so keys written by the Capacitor app read here unchanged.
public struct RelaySecrets: Sendable, Hashable, Codable {
  public var priv: String
  public var pub: String
  public var token: String

  public init(priv: String, pub: String, token: String) {
    self.priv = priv
    self.pub = pub
    self.token = token
  }

  /// A fresh key pair and a random 32-byte token.
  public static func generate() -> RelaySecrets {
    let key = Curve25519.KeyAgreement.PrivateKey()
    return RelaySecrets(priv: LinkCrypto.pkcs8(key.rawRepresentation).base64URLEncoded,
                        pub: key.publicKey.rawRepresentation.base64URLEncoded,
                        token: LinkCrypto.randomBytes(32).base64URLEncoded)
  }

  /// What redeem and `POST /api/mobile/relay` send: the public key and the token's sha256 hex.
  public var announcement: JSONObject {
    ["pub": .string(pub), "verifier": .string(LinkCrypto.sha256hex(token))]
  }
}

/// The relay's crypto, byte for byte as the phone app (link-crypto.ts) and the link agent (vps-link-protocol.mjs) do it.
public enum LinkCrypto {
  static let pkcs8Prefix = Data([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x04, 0x22, 0x04, 0x20])

  public static func sha256hex(_ text: String) -> String {
    SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
  }

  static func randomBytes(_ count: Int) -> Data {
    Data(SymmetricKey(size: SymmetricKeySize(bitCount: count * 8)).withUnsafeBytes { Data($0) })
  }

  /// HKDF-SHA256 with string salt and info.
  public static func hkdf(_ ikm: Data, salt: String, info: String, count: Int) -> Data {
    HKDF<SHA256>.deriveKey(inputKeyMaterial: SymmetricKey(data: ikm), salt: Data(salt.utf8), info: Data(info.utf8), outputByteCount: count)
      .withUnsafeBytes { Data($0) }
  }

  /// RFC 8410 PKCS#8 of a raw X25519 private key.
  static func pkcs8(_ raw: Data) -> Data { pkcs8Prefix + raw }

  /// The raw private key inside a PKCS#8 X25519 key; nil for any other shape.
  static func rawPrivateKey(pkcs8: Data) -> Data? {
    guard pkcs8.count == pkcs8Prefix.count + 32, pkcs8.prefix(pkcs8Prefix.count) == pkcs8Prefix else { return nil }
    return pkcs8.suffix(32)
  }

  /// A device channel's key: HKDF-SHA256(X25519(phonePriv, agentPub), salt "omb-link-v1|<channel>", info "seal", 32).
  public static func deviceChannelKey(priv: String, agentPub: String, channel: String) throws(DuskError) -> SymmetricKey {
    guard let pkcs8 = Data(base64URL: priv), let raw = rawPrivateKey(pkcs8: pkcs8), let pub = Data(base64URL: agentPub), pub.count == 32 else {
      throw .invalidInput("bad relay keys")
    }
    do {
      let shared = try Curve25519.KeyAgreement.PrivateKey(rawRepresentation: raw)
        .sharedSecretFromKeyAgreement(with: Curve25519.KeyAgreement.PublicKey(rawRepresentation: pub))
      return SymmetricKey(data: hkdf(shared.withUnsafeBytes { Data($0) }, salt: "omb-link-v1|\(channel)", info: "seal", count: 32))
    } catch {
      throw .invalidInput("bad relay keys")
    }
  }

  /// AES-256-GCM: `iv(12) | ciphertext | tag(16)`. `iv` is random unless given (tests).
  public static func seal(_ plain: Data, key: SymmetricKey, aad: String, iv: Data? = nil) throws(DuskError) -> Data {
    do {
      let nonce = try iv.map { try AES.GCM.Nonce(data: $0) } ?? AES.GCM.Nonce()
      let box = try AES.GCM.seal(plain, using: key, nonce: nonce, authenticating: Data(aad.utf8))
      return Data(nonce) + box.ciphertext + box.tag
    } catch {
      throw .invalidInput("seal failed")
    }
  }

  /// Opens `iv | ciphertext | tag`; throws on a short value or a failed tag.
  public static func open(_ raw: Data, key: SymmetricKey, aad: String) throws(DuskError) -> Data {
    guard raw.count >= 29 else { throw .decoding("sealed value too short") }
    let bytes = Data(raw)
    do {
      let box = try AES.GCM.SealedBox(nonce: AES.GCM.Nonce(data: bytes.prefix(12)), ciphertext: bytes.dropFirst(12).dropLast(16), tag: bytes.suffix(16))
      return try AES.GCM.open(box, using: key, authenticating: Data(aad.utf8))
    } catch {
      throw .decoding("sealed value did not open")
    }
  }
}

/// Text sealed to one X25519 key of this phone: `ephemeralPub(32) | iv(12) | ciphertext | tag(16)` base64url, the AES
/// key HKDF-SHA256(X25519, salt, info "seal", 32) (shared/phone-activity.ts `PUSH_PREVIEW_SEAL`, `TURN_LINE_SEAL`).
public enum SealedText {
  public static let pushPreviewSalt = "dusk-push-preview-v1"
  public static let turnLineSalt = "dusk-turn-line-v1"

  /// The text, or nil when it does not open with `key`.
  public static func open(_ sealed: String, key: Curve25519.KeyAgreement.PrivateKey, salt: String) -> String? {
    guard let raw = Data(base64URL: sealed), raw.count > 60 else { return nil }
    do {
      let ephemeral = try Curve25519.KeyAgreement.PublicKey(rawRepresentation: raw.prefix(32))
      let shared = try key.sharedSecretFromKeyAgreement(with: ephemeral)
      let symmetric = shared.hkdfDerivedSymmetricKey(using: SHA256.self, salt: Data(salt.utf8), sharedInfo: Data("seal".utf8), outputByteCount: 32)
      let bytes = Data(raw)
      let box = try AES.GCM.SealedBox(nonce: AES.GCM.Nonce(data: bytes.subdata(in: 32..<44)), ciphertext: bytes.subdata(in: 44..<(bytes.count - 16)), tag: bytes.suffix(16))
      return String(data: try AES.GCM.open(box, using: symmetric), encoding: .utf8)
    } catch {
      return nil
    }
  }
}

/// The X25519 key push previews and Live Activity "done" lines are sealed to. It is the shipped app's item (service
/// `bot.dusk.turn-line`, account `line-key`, apps/mobile/ios/App/Shared/TurnLineKey.swift) in the keychain group the app
/// and its Notification Service Extension share, readable after first unlock on this device only, so an update keeps it.
public struct PushPreviewKey: Sendable {
  public static let service = "bot.dusk.turn-line"
  public static let account = "line-key"
  /// The shared group, `$(AppIdentifierPrefix)bot.dusk.shared` (Info.plist `DuskKeychainGroup`); nil uses the default.
  public let accessGroup: String?

  public init(accessGroup: String? = Bundle.main.object(forInfoDictionaryKey: "DuskKeychainGroup") as? String) {
    self.accessGroup = accessGroup.flatMap { $0.hasPrefix("$(") ? nil : $0 }
  }

  private func query() -> [CFString: Any] {
    var query: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: Self.service, kSecAttrAccount: Self.account]
    if let accessGroup { query[kSecAttrAccessGroup] = accessGroup }
    return query
  }

  /// The stored key; nil when there is none or the Keychain cannot be read now.
  public func stored() -> Curve25519.KeyAgreement.PrivateKey? {
    var item = query()
    item[kSecReturnData] = true
    item[kSecMatchLimit] = kSecMatchLimitOne
    var out: CFTypeRef?
    guard SecItemCopyMatching(item as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
    return try? Curve25519.KeyAgreement.PrivateKey(rawRepresentation: data)
  }

  /// The stored key, made and saved the first time.
  public func storedOrNew() -> Curve25519.KeyAgreement.PrivateKey? {
    if let key = stored() { return key }
    let key = Curve25519.KeyAgreement.PrivateKey()
    var item = query()
    item[kSecValueData] = key.rawRepresentation
    item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    return SecItemAdd(item as CFDictionary, nil) == errSecSuccess ? key : nil
  }

  /// The public half, base64url, for `registerPush(previewKey:)` and Live Activity registrations.
  public func publicKey() -> String? {
    storedOrNew()?.publicKey.rawRepresentation.base64URLEncoded
  }

  /// A sealed push preview (`dusk.sealed`) or done line, in clear.
  public func open(_ sealed: String, salt: String = SealedText.pushPreviewSalt) -> String? {
    guard let key = stored() else { return nil }
    return SealedText.open(sealed, key: key, salt: salt)
  }
}
