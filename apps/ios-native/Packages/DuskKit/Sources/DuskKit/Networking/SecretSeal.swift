import CryptoKit
import Foundation

/// Seals what the person types into a secret card for the place that keeps it (HPKE, P-256, AES-256-GCM), as
/// src/lib/card-seal.ts does: whatever carries the request (a tunnel, a cloud's proxy) never reads it. Security: a key is
/// sealed for only once the place's long-term identity signed it.
struct SecretSeal {
  struct Key: Decodable, Equatable {
    var keyId: String
    var x: String
    var y: String
    var identity: String?
    var signature: String?
  }

  /// The place's key wasn't signed by the identity it names; nothing was sealed.
  struct Untrusted: Error {}

  let key: Key
  private let recipient: P256.KeyAgreement.PublicKey

  init(_ key: Key) throws {
    guard let identity = key.identity, let signature = key.signature.flatMap({ Data(base64URL: $0) }) else { throw Untrusted() }
    let parts = identity.split(separator: ".", omittingEmptySubsequences: false).map(String.init)
    guard parts.count == 2, let signer = Self.point(parts[0], parts[1]), let signed = try? P256.Signing.ECDSASignature(rawRepresentation: signature),
          let verifier = try? P256.Signing.PublicKey(x963Representation: signer),
          verifier.isValidSignature(signed, for: Data(["openmausbot-seal-key-v1", identity, key.keyId, key.x, key.y].joined(separator: "\n").utf8)),
          let point = Self.point(key.x, key.y), let recipient = try? P256.KeyAgreement.PublicKey(x963Representation: point) else { throw Untrusted() }
    self.key = key
    self.recipient = recipient
  }

  private static func point(_ x: String, _ y: String) -> Data? {
    guard let x = Data(base64URL: x), let y = Data(base64URL: y), x.count == 32, y.count == 32 else { return nil }
    return Data([4]) + x + y
  }

  /// One card's value, bound to the bot, conversation, card and choice.
  func card(_ value: String, botId: String, threadId: String, messageId: String, requestKey: String, remember: Bool) throws -> JSONValue {
    let bound = ["openmausbot-card-secret-v1", key.keyId, botId, threadId, messageId, requestKey, remember ? "save" : "once"].joined(separator: "\n")
    return try seal(Data(value.utf8), info: "dusk bot card secret v1", bound: Data(bound.utf8))
  }

  /// Named values for one purpose and target.
  func values(_ values: [String: String], purpose: String, target: [String]) throws -> JSONValue {
    let encoder = JSONEncoder()
    encoder.outputFormatting = .withoutEscapingSlashes
    let bound = try encoder.encode([JSONValue.string("openmausbot-sealed-value-v1"), .string(key.keyId), .string(purpose), .array(target.map(JSONValue.string))])
    return try seal(encoder.encode(["values": values]), info: "dusk bot sealed value v1", bound: bound)
  }

  private func seal(_ plain: Data, info: String, bound: Data) throws -> JSONValue {
    var sender = try HPKE.Sender(recipientKey: recipient, ciphersuite: .P256_SHA256_AES_GCM_256, info: Data(info.utf8))
    let sealed = try sender.seal(plain, authenticating: bound)
    return .object(["keyId": .string(key.keyId), "encapsulatedKey": .string(sender.encapsulatedKey.base64URLEncoded), "ciphertext": .string(sealed.base64URLEncoded)])
  }
}
