import Foundation
import Security

/// What the share extension hands the app, and the bots it offers, in the keychain group the two already share (an
/// app group would need its own capability on both App IDs). Readable after the first unlock, this device only.
enum ShareHandoff {
    struct Bot: Codable, Hashable {
        let place: String
        let placeName: String
        let id: String
        let name: String
    }

    struct Pending: Codable {
        let place: String?
        let botId: String?
        let text: String
        let images: Int
        let at: Date
    }

    static let maxImages = 4
    /// a share older than this was given up on (the app never opened): it is dropped rather than turning up later
    static let keptFor: TimeInterval = 30 * 60

    private static let service = "bot.dusk.share"
    private static var group: String? { Bundle.main.object(forInfoDictionaryKey: "DuskKeychainGroup") as? String }

    private static func query(_ account: String) -> [String: Any] {
        var query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account]
        if let group, !group.hasPrefix("$(") { query[kSecAttrAccessGroup as String] = group }
        return query
    }

    private static func write(_ data: Data, _ account: String) {
        let update: [String: Any] = [kSecValueData as String: data]
        if SecItemUpdate(query(account) as CFDictionary, update as CFDictionary) == errSecItemNotFound {
            var item = query(account)
            item[kSecValueData as String] = data
            item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            SecItemAdd(item as CFDictionary, nil)
        }
    }

    private static func read(_ account: String) -> Data? {
        var item = query(account)
        item[kSecReturnData as String] = true
        item[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(item as CFDictionary, &out) == errSecSuccess else { return nil }
        return out as? Data
    }

    private static func delete(_ account: String) {
        SecItemDelete(query(account) as CFDictionary)
    }

    static func saveBots(_ bots: [Bot]) {
        if bots.isEmpty { delete("bots") } else if let data = try? JSONEncoder().encode(bots) { write(data, "bots") }
    }

    static func bots() -> [Bot] {
        guard let data = read("bots"), let bots = try? JSONDecoder().decode([Bot].self, from: data) else { return [] }
        return bots
    }

    /// replaces any share still waiting; each image is its own item
    static func hand(text: String, images: [Data], to bot: Bot?) {
        clear()
        let kept = Array(images.prefix(maxImages))
        for (index, image) in kept.enumerated() { write(image, "pending.image.\(index)") }
        let pending = Pending(place: bot?.place, botId: bot?.id, text: text, images: kept.count, at: Date())
        if let data = try? JSONEncoder().encode(pending) { write(data, "pending") }
    }

    /// the waiting share, once
    static func take() -> (pending: Pending, images: [Data])? {
        guard let data = read("pending") else { return nil }
        defer { clear() }
        guard let pending = try? JSONDecoder().decode(Pending.self, from: data), Date().timeIntervalSince(pending.at) < keptFor else { return nil }
        let images = (0..<min(pending.images, maxImages)).compactMap { read("pending.image.\($0)") }
        return (pending, images)
    }

    private static func clear() {
        delete("pending")
        for index in 0..<maxImages { delete("pending.image.\(index)") }
    }
}
