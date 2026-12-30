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
        /// the text was over `maxTextBytes`: the app says so and adds nothing
        var tooLong: Bool?
        var slot: Int?
    }

    struct Item {
        let data: Data
        var tag: Data?
    }

    struct Failure: Error {}

    static let maxImages = 4
    /// SHORTCUT_TEXT_MAX_BYTES in src/mobile/shortcuts.ts: a share extension is killed near 120 MB, and it holds several
    /// copies of the text
    static let maxTextBytes = 4 * 1024 * 1024
    /// a share older than this was given up on (the app never opened): it is dropped rather than turning up later
    static let keptFor: TimeInterval = 30 * 60

    private static let service = "bot.dusk.share"
    private static var group: String? { Bundle.main.object(forInfoDictionaryKey: "DuskKeychainGroup") as? String }

    private static func query(_ account: String) -> [String: Any] {
        var query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account]
        if let group, !group.hasPrefix("$(") { query[kSecAttrAccessGroup as String] = group }
        return query
    }

    @discardableResult
    private static func write(_ value: Item, _ account: String) -> Bool {
        var update: [String: Any] = [kSecValueData as String: value.data]
        if let tag = value.tag { update[kSecAttrGeneric as String] = tag }
        let status = SecItemUpdate(query(account) as CFDictionary, update as CFDictionary)
        if status == errSecItemNotFound {
            var item = query(account).merging(update) { _, new in new }
            item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            return SecItemAdd(item as CFDictionary, nil) == errSecSuccess
        }
        return status == errSecSuccess
    }

    private static func read(_ account: String) throws -> Item? {
        var item = query(account)
        item[kSecReturnData as String] = true
        item[kSecReturnAttributes as String] = true
        item[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        let status = SecItemCopyMatching(item as CFDictionary, &out)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let fields = out as? [String: Any],
              let data = fields[kSecValueData as String] as? Data else { throw Failure() }
        return Item(data: data, tag: fields[kSecAttrGeneric as String] as? Data)
    }

    @discardableResult
    private static func remove(_ account: String, _ tag: Data?) -> Bool {
        var item = query(account)
        if let tag { item[kSecAttrGeneric as String] = tag }
        return SecItemDelete(item as CFDictionary) == errSecSuccess
    }

    static func saveBots(_ bots: [Bot]) {
        if bots.isEmpty { remove("bots", nil) } else if let data = try? JSONEncoder().encode(bots) { write(Item(data: data), "bots") }
    }

    static func bots() -> [Bot] {
        guard let item = try? read("bots"), let bots = try? JSONDecoder().decode([Bot].self, from: item.data) else { return [] }
        return bots
    }

    static var inbox: Inbox { Inbox(read: read, write: write, remove: remove) }

    struct Inbox {
        let read: (String) throws -> Item?
        let write: (Item, String) -> Bool
        let remove: (String, Data?) -> Bool

        /// Replaces the waiting share only after every picture is stored. Nil text means it exceeded `maxTextBytes`.
        func hand(text: String?, images: [Data], to bot: Bot?) throws {
            let text = text.flatMap { $0.utf8.count <= maxTextBytes ? $0 : nil }
            let pictures = text == nil ? [] : images
            guard pictures.count <= maxImages, !pictures.contains(where: \.isEmpty),
                  text?.isEmpty != true || !pictures.isEmpty else { throw Failure() }
            let previous = try read("pending")
            let waiting = previous.flatMap { try? JSONDecoder().decode(Pending.self, from: $0.data) }
            let slot = (waiting?.slot ?? 0) == 0 ? 1 : 0
            let tag = Data(UUID().uuidString.utf8)
            let pending = Pending(place: bot?.place, botId: bot?.id, text: text ?? "", images: pictures.count,
                                  at: Date(), tooLong: text == nil ? true : nil, slot: slot)
            let data = try JSONEncoder().encode(pending)
            guard pictures.enumerated().allSatisfy({ write(Item(data: $1, tag: tag), imageAccount($0, slot)) }),
                  write(Item(data: data, tag: tag), "pending") else {
                discardImages(slot, tag)
                throw Failure()
            }
            if let previous { discardImages(1 - slot, previous.tag) }
        }

        /// The waiting share, once. A reused slot must never supply another share's pictures.
        func take() throws -> (pending: Pending, images: [Data])? {
            guard let item = try read("pending") else { return nil }
            guard remove("pending", item.tag) else { throw Failure() }
            guard let pending = try? JSONDecoder().decode(Pending.self, from: item.data), (0...1).contains(pending.slot ?? 0) else {
                discardImages(0, item.tag)
                if item.tag != nil { discardImages(1, item.tag) }
                throw Failure()
            }
            let slot = pending.slot ?? 0
            defer { discardImages(slot, item.tag) }
            guard Date().timeIntervalSince(pending.at) < keptFor else { return nil }
            guard (0...maxImages).contains(pending.images) else { throw Failure() }
            if pending.tooLong == true || pending.text.utf8.count > maxTextBytes {
                return (Pending(place: pending.place, botId: pending.botId, text: "", images: 0, at: pending.at, tooLong: true), [])
            }
            let images = try (0..<pending.images).map { index in
                guard let image = try read(imageAccount(index, slot)), image.tag == item.tag, !image.data.isEmpty else { throw Failure() }
                return image.data
            }
            guard !pending.text.isEmpty || !images.isEmpty else { throw Failure() }
            return (pending, images)
        }

        private func imageAccount(_ index: Int, _ slot: Int) -> String {
            slot == 0 ? "pending.image.\(index)" : "pending.image.\(slot).\(index)"
        }

        private func discardImages(_ slot: Int, _ tag: Data?) {
            for index in 0..<maxImages { _ = remove(imageAccount(index, slot), tag) }
        }
    }
}
