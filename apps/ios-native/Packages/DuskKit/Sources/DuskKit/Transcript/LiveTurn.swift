import Foundation

/// What a running turn is doing now, for the status line (src/state/turn-status.ts).
public enum LiveStatus: Sendable, Hashable {
  /// A tool step (`turn.progress`): writing, reading, searching, …
  case step(TurnProgress)
  /// Reasoning text is streaming.
  case thinking
  /// Reply text is streaming.
  case reply

  var itemId: String? {
    if case .step(let progress) = self { return progress.itemId }
    return nil
  }
}

/// One thread's live turn (`TurnLive`).
public struct TurnLive: Sendable, Hashable {
  public var turnId: String?
  /// The newest turn this thread showed has completed, failed or stopped.
  public var ended: Bool
  public var status: LiveStatus?
  /// The bot's own words for this phase (`set_status`), kept until replaced or the turn ends.
  public var label: String?

  public init(turnId: String? = nil, ended: Bool = false, status: LiveStatus? = nil, label: String? = nil) {
    self.turnId = turnId
    self.ended = ended
    self.status = status
    self.label = label
  }

  /// `noteTurnEvent` (turn-status.ts:46-82) for one thread; `current` is what the thread showed before.
  public static func next(_ current: TurnLive?, _ event: RuntimeEvent) -> TurnLive? {
    let sameTurn = current != nil && (event.turnId == nil || event.turnId == current?.turnId)
    let turnId = event.turnId ?? current?.turnId
    let live = sameTurn ? current! : TurnLive(turnId: turnId)
    switch event.type {
    case "turn.started":
      return TurnLive(turnId: turnId)
    case "turn.completed", "cap.exhausted", "session.exited":
      return TurnLive(turnId: turnId, ended: true)
    case "turn.progress":
      guard let progress = event.progress else { return live }
      let label = progress.label ?? live.label
      if progress.tool == "set_status" { return TurnLive(turnId: turnId, status: live.status, label: label) }
      return TurnLive(turnId: turnId, status: .step(progress), label: label)
    case "content.delta":
      return TurnLive(turnId: turnId, status: event.streamKind == "reasoning_text" ? .thinking : .reply, label: live.label)
    case "item.started":
      var next = live
      next.ended = false
      if !(live.status?.itemId != nil && live.status?.itemId == event.itemId) { next.status = nil }
      return next
    case "item.completed", "request.opened":
      var next = live
      next.status = nil
      return next
    default:
      return sameTurn ? current : live
    }
  }
}

/// The reply text a thread is streaming right now (src/state/live-reply.ts). It stays until the reply's message
/// lands; a turn that ends without one lets it go after `orphanDelay`.
public struct LiveReply: Sendable, Hashable {
  public var text: String
  public var startedAt: Date
  /// Stop was pressed: the text stays as it was at the press and nothing more streams into it.
  public var cut: Bool
  /// The turn ended without its message; clear once this passes.
  public var orphanedAt: Date?

  /// A turn that ended without its message lets its streamed text go after this long.
  public static let orphanDelay: Duration = .milliseconds(1500)

  public init(text: String, startedAt: Date, cut: Bool = false) {
    self.text = text
    self.startedAt = startedAt
    self.cut = cut
  }

  /// `noteReplyEvent` for one thread.
  public static func next(_ current: LiveReply?, _ event: RuntimeEvent, now: Date = Date()) -> LiveReply? {
    switch event.type {
    case "content.delta":
      guard event.streamKind == "assistant_text", let delta = event.delta, !delta.isEmpty else { return current }
      if current?.cut == true { return current }
      return LiveReply(text: (current?.text ?? "") + delta, startedAt: current?.startedAt ?? now)
    case "turn.started":
      return nil
    case "turn.completed", "cap.exhausted", "session.exited":
      guard var reply = current else { return nil }
      reply.orphanedAt = now
      return reply
    default:
      return current
    }
  }
}

/// The branch of a message tree that ends at `leafId`, oldest first (protocol.md 2.4). Rows whose ancestors are not
/// loaded yet end the walk, so a partial page still shows its newest stretch. Without a known leaf every row shows.
public func activeBranch(_ messages: [WireMessage], leafId: String?) -> [WireMessage] {
  guard let leafId else { return messages }
  var byId: [String: WireMessage] = [:]
  for message in messages { byId[message.id] = message }
  guard byId[leafId] != nil else { return messages }
  var path: [WireMessage] = []
  var seen = Set<String>()
  var cursor: String? = leafId
  while let id = cursor, let message = byId[id], seen.insert(id).inserted {
    path.append(message)
    cursor = message.parentId
  }
  return path.reversed()
}
