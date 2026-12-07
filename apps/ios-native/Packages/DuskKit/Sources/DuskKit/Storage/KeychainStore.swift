import Foundation
import Security

/// Where secrets (session tokens, relay keys) live.
public protocol SecretStore: Sendable {
  /// The secret, or nil when none is stored. Throws when the store is locked or failing: never treat that as "none"
  /// (an iOS Keychain read before first unlock is not a missing secret; ConnectionGate.tsx:111-115).
  func read(_ key: String) throws(DuskError) -> Data?
  func write(_ key: String, _ value: Data) throws(DuskError)
  func delete(_ key: String) throws(DuskError)
}

extension SecretStore {
  public func readString(_ key: String) throws(DuskError) -> String? {
    try read(key).map { String(decoding: $0, as: UTF8.self) }
  }

  public func writeString(_ key: String, _ value: String) throws(DuskError) {
    try write(key, Data(value.utf8))
  }
}

/// Generic-password Keychain items, readable after the first unlock and never copied off this device (a backup restored
/// on another phone must not carry its session tokens, relay keys or account grant), one service, optional shared access
/// group (so the watch handoff and extensions can read them).
public struct KeychainStore: SecretStore {
  public let service: String
  public let accessGroup: String?

  public init(service: String = "bot.dusk.native", accessGroup: String? = nil) {
    self.service = service
    self.accessGroup = accessGroup
  }

  private func query(_ key: String) -> [CFString: Any] {
    var query: [CFString: Any] = [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: service,
      kSecAttrAccount: key,
      kSecUseDataProtectionKeychain: true,
    ]
    if let accessGroup { query[kSecAttrAccessGroup] = accessGroup }
    return query
  }

  public func read(_ key: String) throws(DuskError) -> Data? {
    var q = query(key)
    q[kSecReturnData] = true
    q[kSecMatchLimit] = kSecMatchLimitOne
    var result: CFTypeRef?
    let status = SecItemCopyMatching(q as CFDictionary, &result)
    switch status {
    case errSecSuccess: return result as? Data
    case errSecItemNotFound: return nil
    default: throw .keychain(status: status)
    }
  }

  public func write(_ key: String, _ value: Data) throws(DuskError) {
    let attributes: [CFString: Any] = [kSecValueData: value, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    var status = SecItemUpdate(query(key) as CFDictionary, attributes as CFDictionary)
    if status == errSecItemNotFound {
      var add = query(key)
      add.merge(attributes) { $1 }
      status = SecItemAdd(add as CFDictionary, nil)
    }
    guard status == errSecSuccess else { throw .keychain(status: status) }
  }

  public func delete(_ key: String) throws(DuskError) {
    let status = SecItemDelete(query(key) as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else { throw .keychain(status: status) }
  }

  /// Rewrites every item of this service that an earlier version saved as movable to this device only. Safe to run on
  /// every launch; throws while the Keychain is locked so it can run again later.
  public func keepOnThisDeviceOnly() throws(DuskError) {
    var all: [CFString: Any] = [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: service,
      kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlock,
      kSecUseDataProtectionKeychain: true,
    ]
    if let accessGroup { all[kSecAttrAccessGroup] = accessGroup }
    let status = SecItemUpdate(all as CFDictionary, [kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly] as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else { throw .keychain(status: status) }
  }
}

/// A process-local secret store for tests, previews and simulator launch arguments.
public final class MemorySecretStore: SecretStore {
  private let items = Locked<[String: Data]>([:])

  public init(_ items: [String: Data] = [:]) {
    self.items.withLock { $0 = items }
  }

  public func read(_ key: String) throws(DuskError) -> Data? { items.value[key] }
  public func write(_ key: String, _ value: Data) throws(DuskError) { items.withLock { $0[key] = value } }
  public func delete(_ key: String) throws(DuskError) { items.withLock { $0[key] = nil } }
}
