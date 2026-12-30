import Foundation

final class Memory {
    var items: [String: ShareHandoff.Item] = [:]
    var unreadable: String?
    var rejectWrite: ((String, Data) -> Bool)?
    var beforeImageRead: (() throws -> Void)?
    var inbox: ShareHandoff.Inbox { .init(read: read, write: write, remove: remove) }

    func read(_ key: String) throws -> ShareHandoff.Item? {
        if key == unreadable { throw CocoaError(.fileReadUnknown) }
        if key.hasPrefix("pending.image."), let beforeImageRead {
            self.beforeImageRead = nil
            try beforeImageRead()
        }
        return items[key]
    }

    func write(_ item: ShareHandoff.Item, _ key: String) -> Bool {
        guard rejectWrite?(key, item.data) != true else { return false }
        items[key] = item
        return true
    }

    func remove(_ key: String, _ tag: Data?) -> Bool {
        guard tag == nil || items[key]?.tag == tag else { return false }
        return items.removeValue(forKey: key) != nil
    }

    func legacy(images: Int = 1, at: Date = Date()) throws {
        let pending = ShareHandoff.Pending(place: nil, botId: nil, text: "a", images: images, at: at)
        items["pending"] = .init(data: try JSONEncoder().encode(pending))
        items["pending.image.0"] = .init(data: Data([1]))
    }
}

var checked = 0
var failed = 0
func check(_ name: String, _ run: (Memory) throws -> Bool) {
    checked += 1
    if (try? run(Memory())) != true { failed += 1; print("FAIL: \(name)") }
}
func rejected(_ run: () throws -> Void) -> Bool {
    do { try run(); return false } catch { return true }
}

let pictures = [Data([1]), Data([2]), Data([3]), Data([4])]
check("the exact UTF-8 limit, last instruction, bot and four images arrive once in order") { store in
    let text = String(repeating: "🟣", count: ShareHandoff.maxTextBytes / 4 - 1) + "last"
    let bot = ShareHandoff.Bot(place: "p", placeName: "P", id: "b", name: "B")
    try store.inbox.hand(text: text, images: pictures, to: bot)
    guard let (pending, images) = try store.inbox.take() else { return false }
    return try pending.text == text && pending.botId == bot.id && pending.place == bot.place && images == pictures
        && store.inbox.take() == nil && store.items.isEmpty
}
check("image-only shares need no bot") { store in
    try store.inbox.hand(text: "", images: pictures, to: nil)
    return try store.inbox.take()?.images == pictures
}
check("only over-limit text produces an empty tooLong marker") { store in
    try store.inbox.hand(text: nil, images: pictures, to: nil)
    guard let (pending, images) = try store.inbox.take() else { return false }
    return pending.tooLong == true && pending.text.isEmpty && images.isEmpty && store.items.isEmpty
}
check("an untagged inbox from the previous version remains readable") { store in
    try store.legacy()
    return try store.inbox.take()?.images == [Data([1])] && store.items.isEmpty
}
check("an expired inbox is silently discarded") { store in
    try store.legacy(at: Date(timeIntervalSinceNow: -ShareHandoff.keptFor - 1))
    return try store.inbox.take() == nil && store.items.isEmpty
}
check("a text-only replacement leaves no pictures") { store in
    try store.legacy()
    try store.inbox.hand(text: "b", images: [], to: nil)
    guard let (pending, images) = try store.inbox.take() else { return false }
    return pending.text == "b" && images.isEmpty && store.items.isEmpty
}
for failure in ["image", "pending", "read"] {
    check("failed \(failure) during replacement preserves the previous inbox and nothing else") { store in
        try store.legacy()
        store.rejectWrite = { key, data in failure == "image" ? data == Data([2]) : failure == key }
        if failure == "read" { store.unreadable = "pending" }
        guard rejected({ try store.inbox.hand(text: "b", images: pictures, to: nil) }) else { return false }
        store.unreadable = nil
        guard let (pending, images) = try store.inbox.take() else { return false }
        return pending.text == "a" && images == [Data([1])] && store.items.isEmpty
    }
}
for failure in ["missing", "unreadable", "empty", "stale"] {
    check("\(failure) picture: refuse the entire share, not just the picture") { store in
        try store.inbox.hand(text: "a", images: [Data([5])], to: nil)
        guard let stale = store.items.values.first(where: { $0.data == Data([5]) }) else { return false }
        try store.inbox.hand(text: "b", images: pictures, to: nil)
        guard let (key, item) = store.items.first(where: { $0.value.data == Data([2]) }) else { return false }
        switch failure {
        case "missing": store.items[key] = nil
        case "unreadable": store.unreadable = key
        case "empty": store.items[key] = .init(data: Data(), tag: item.tag)
        default: store.items[key] = stale
        }
        return try rejected { _ = try store.inbox.take() } && store.inbox.take() == nil
    }
}
check("a replacement during a read cannot be mixed into it or erased by it") { store in
    try store.inbox.hand(text: "a", images: pictures, to: nil)
    store.beforeImageRead = { try store.inbox.hand(text: "b", images: [Data([5])], to: nil) }
    if let (pending, images) = try? store.inbox.take(), pending.text != "a" || images != pictures { return false }
    guard let (pending, images) = try store.inbox.take() else { return false }
    return pending.text == "b" && images == [Data([5])]
}
check("an unavailable inbox is not mistaken for an empty one") { store in
    store.unreadable = "pending"
    return rejected { _ = try store.inbox.take() }
}
check("a corrupt pending record never reaches the composer or leaves its images") { store in
    try store.inbox.hand(text: "a", images: pictures, to: nil)
    store.items["pending"] = .init(data: Data([0]), tag: store.items["pending"]?.tag)
    return rejected { _ = try store.inbox.take() } && store.items.isEmpty
}
check("a count outside the attachment limit is not truncated") { store in
    try store.legacy(images: ShareHandoff.maxImages + 1)
    return rejected { _ = try store.inbox.take() }
}
check("over-limit image input is not truncated") { store in
    rejected { try store.inbox.hand(text: "a", images: pictures + [Data([5])], to: nil) } && store.items.isEmpty
}

print("\(checked - failed) passed, \(failed) failed")
if failed > 0 { exit(1) }
