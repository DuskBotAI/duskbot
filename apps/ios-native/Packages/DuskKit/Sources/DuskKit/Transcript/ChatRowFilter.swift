import Foundation

/// Which stored rows the chat draws: a port of `hiddenChatRow` (src/components/ChatView.tsx:766-797) and the helpers it
/// calls. Digest rows, reactions, quiet runs, auto summaries, cancelled rows, silent lines, helper follow-ups, settled
/// cards and tool activity are hidden (the chat shows no tool chips).
public enum ChatRowFilter {
  /// The rows of `messages` the chat shows, in order.
  public static func visible(_ messages: [WireMessage], botId: String, showToolCalls: Bool = false, compactions: Bool = false) -> [WireMessage] {
    messages.filter { !isHidden($0, botId: botId, showToolCalls: showToolCalls, compactions: compactions) }
  }

  /// `hiddenChatRow`.
  public static func isHidden(_ m: WireMessage, botId: String, showToolCalls: Bool = false, compactions: Bool = false) -> Bool {
    let raw = m.raw
    if raw["reaction"].isTruthy || raw["quietRun"].isTruthy || isAutoSummaryRow(m) || isCancelledTranscriptRow(m) || m.tool?.newSession == true {
      return true
    }
    if m.isBot && m.kind == "text" && m.attachments.isEmpty && (m.text ?? "").wholeMatch(of: silentLine) != nil { return true }
    switch richRowKind(m) {
    case "activity":
      return raw["peerResume"].isTruthy || (!raw["dataResult"].isTruthy && !isStatusActivity(m) && quietRow(m, showToolCalls: showToolCalls))
    case "compaction":
      return !compactions && !compactionShown(m)
    case "digest":
      return true
    case "screen":
      return !showToolCalls
    case "secret":
      return !raw["secret"].isTruthy
    case "signin":
      return !raw["signIn"].isTruthy
    case "connector":
      return !raw["connector"].isTruthy
    case "call":
      return !raw["call"].isTruthy
    case "options":
      return raw["helperFollowup"].isTruthy || (settledCardGoes(m) && !showsSettledChange(m.card))
    case "widget", "app", "routine.run":
      return false
    default:
      if raw["publishedPage"].isTruthy || raw["document"].isTruthy || raw["artifact"].isTruthy { return false }
      if m.isUser && !isPeerLine(m) && !isPeerRequest(m, botId: botId) { return routineStartName(m) != nil }
      return m.attachments.isEmpty && isPureLeakedBotText(m.text)
    }
  }

  /// `SILENT_LINE` (shared/routine-run.ts:69).
  nonisolated(unsafe) static let silentLine = /(?i)[\s*_`"'.!-]*(?:nothing new|\(pass\))[\s*_`"'.!-]*/

  /// `richRowKind` (RichMessageRow.tsx:14-22).
  static func richRowKind(_ m: WireMessage) -> String {
    let raw = m.raw
    if raw["helperFollowup"].isTruthy { return "options" }
    if raw["setupSuggestion"].isTruthy || raw["offer"].isTruthy || (m.kind == "goal.run" && raw["goalRun"].isTruthy) { return "widget" }
    if m.kind == "widget" && raw["products"].isTruthy { return "widget" }
    if m.kind == "widget" && !raw["widget"].isTruthy { return "text" }
    if m.kind == "app" && !raw["app"].isTruthy { return "text" }
    return m.kind
  }

  static let warmSummaryLine = "Summarized this conversation while it was idle; the latest messages carry on word for word"

  /// `isAutoSummaryRow`; the tool-name fallback matches the English line only.
  static func isAutoSummaryRow(_ m: WireMessage) -> Bool {
    if m.raw["autoSummary"].isTruthy { return true }
    return m.kind == "activity" && m.tool?.name == warmSummaryLine
  }

  /// `isCancelledTranscriptRow` (shared/client-cancel.ts:64-82).
  static func isCancelledTranscriptRow(_ m: WireMessage) -> Bool {
    if m.isUser { return false }
    if m.kind == "text" { return m.attachments.isEmpty && isClientCancellation(m.text ?? "") }
    if m.kind == "activity", let name = m.tool?.name {
      return name.hasPrefix("stopped:") || isClientCancellation(failedTurnCause(name) ?? "")
    }
    return false
  }

  nonisolated(unsafe) static let clientCancel: [Regex<Substring>] = [
    /(?i)context\s+canceled\.?/,
    /(?i)(?:context\s+canceled)?\s*the\s+request\s+was\s+cancell?ed\s+by\s+the\s+client\.?/,
    /(?i)(?:(?:the|this)\s+)?operation\s+was\s+aborted\.?/,
    /(?i)(?:the\s+)?request\s+was\s+aborted\.?/,
    /(?i)the\s+user\s+aborted\s+a\s+request\.?/,
  ]

  nonisolated(unsafe) static let providerWrapper = /(?i)provider returned a(?: streaming)? completion error:\s*/
  nonisolated(unsafe) static let peerLineHead = /(?i)\[(?:From @([^·\]]+?) \(bot\) · (message|assignment) · |(Message from|Delegated by|Thread opened by) @([^,\]]+), another bot in this dusk bot workspace)[^\]]*\]\s*/
  nonisolated(unsafe) static let routineStartHead = /\[(?:Scheduled routine|Routine) ("(?:[^"\\]|\\.)*"), do this now:\]/
  nonisolated(unsafe) static let systemMarker = /(?i)<SYSTEM_(?:MESSAGE|NOTIFICATION)>/
  nonisolated(unsafe) static let systemBlock = /(?is)(?:(?:The following is a|Notice: This is a)\s*)?<SYSTEM_(MESSAGE|NOTIFICATION)>.*?<\/SYSTEM_\1>/
  nonisolated(unsafe) static let earlierTurnRecap = /(?m)[ \t]*\[What [^\]\n]{1,80} did in an earlier turn:(?:[^\n]*\](?=\s|$)|[^\n]*$)[ \t]*\n?/

  /// `isClientCancellation`: the whole text is a client abort sentence, optionally behind the harness wrapper.
  static func isClientCancellation(_ text: String) -> Bool {
    var body = text.trimmingCharacters(in: .whitespacesAndNewlines)
    if let wrapper = body.prefixMatch(of: providerWrapper) {
      body = String(body[wrapper.range.upperBound...])
    }
    body = body.trimmingCharacters(in: .whitespacesAndNewlines)
    return !body.isEmpty && clientCancel.contains { body.wholeMatch(of: $0) != nil }
  }

  /// `failedTurnCause` (shared/failed-turn.ts:119).
  static func failedTurnCause(_ name: String) -> String? {
    name.hasPrefix("error:") ? String(name.dropFirst("error:".count)).trimmingCharacters(in: .whitespaces) : nil
  }

  /// `isStatusActivity`: `recovery:`, `notice:` and `stopped:` activity rows.
  public static func isStatusActivity(_ m: WireMessage) -> Bool {
    guard m.kind == "activity", let name = m.tool?.name else { return false }
    return name.hasPrefix("recovery:") || name.hasPrefix("notice:") || name.hasPrefix("stopped:")
  }

  /// `quietRow` (chat-bubble.ts:83-93).
  static func quietRow(_ m: WireMessage, showToolCalls: Bool) -> Bool {
    let raw = m.raw
    if raw["reaction"].isTruthy || raw["helperFollowup"].isTruthy { return true }
    if m.kind == "digest" { return true }
    if m.kind != "activity" { return false }
    if let tool = m.tool, failedTurnCause(tool.name) != nil { return tool.partial != true }
    if showToolCalls { return false }
    if raw["dataResult"].isTruthy || raw["comm"].isTruthy || raw["threadRef"].isTruthy || raw["relay"].isTruthy || isStatusActivity(m) { return false }
    return true
  }

  /// `compactionShown`: one the person asked for, or the time-based fresh start.
  static func compactionShown(_ m: WireMessage) -> Bool {
    guard let compaction = m.raw["compaction"] else { return false }
    let by = compaction["by"]?.stringValue
    if by == "person" { return true }
    return by == "harness" && (compaction["awayHours"] != nil || compaction["fresh"] != nil)
  }

  /// `settledCardGoes` (OptionsCardRow.tsx:25-27).
  static func settledCardGoes(_ m: WireMessage) -> Bool {
    guard let card = m.card, !m.raw["helperIntro"].isTruthy else { return false }
    return (card["answered"].isTruthy || card["dismissed"].isTruthy) && !settledCardStays(card)
  }

  /// `settledCardStays` (OptionsCardRow.tsx:16-21).
  static func settledCardStays(_ card: JSONValue) -> Bool {
    if card["stopped"].isTruthy || showsSettledChange(card) { return false }
    if card["requestType"]?.stringValue == "question" {
      return !card["expired"].isTruthy && (card["answered"]?.stringValue == "answer" || card["dismissed"]?.boolValue == true || card["answeredText"].isTruthy)
    }
    return card["requestId"].isTruthy && card["tool"].isTruthy && !card["dismissed"].isTruthy
  }

  /// `showsSettledChange` (ApprovalCard.tsx:430): an allowed card whose request applied a change the chat shows as one
  /// event line. Approximated by the request kinds `appliedEvent` knows; it does not re-derive the line's words.
  static func showsSettledChange(_ card: JSONValue?) -> Bool {
    guard let card, card["answered"]?.stringValue == "allow", !card["held"].isTruthy, !card["expired"].isTruthy, card["requestId"].isTruthy else { return false }
    let kinds = ["routineRequest", "waitRequest", "webhookRequest", "skillRequest", "profileRequest", "modelRequest", "teamMemoryRequest"]
    if kinds.contains(where: { card[$0].isTruthy }) { return true }
    let setup = card["teamSetupRequest"]
    return setup?["deletion"].isTruthy == true || setup?["result"].isTruthy == true
  }

  /// `peerLine`: a peer bot's words arriving as a user-role line.
  static func isPeerLine(_ m: WireMessage) -> Bool {
    guard m.isUser else { return false }
    if m.raw["peerAsk"]?["name"]?.stringValue != nil { return true }
    let text = m.text ?? ""
    return text.prefixMatch(of: peerLineHead) != nil
  }

  /// `peerRequest`: a room request from another bot.
  static func isPeerRequest(_ m: WireMessage, botId: String) -> Bool {
    guard m.isBot, m.raw["roomRequest"]?["phase"]?.stringValue == "request", let from = m.from, from["name"]?.stringValue != nil else { return false }
    return from["botId"]?.stringValue != botId
  }

  /// `routineStartName`: a routine run's opening prompt, never shown.
  static func routineStartName(_ m: WireMessage) -> String? {
    guard m.isUser else { return nil }
    if let name = m.raw["routineStart"]?["name"]?.stringValue { return name }
    guard let text = m.text, let head = text.prefixMatch(of: routineStartHead) else { return nil }
    return (try? JSONDecoder().decode(String.self, from: Data(head.1.utf8)))
  }

  /// `isPureLeakedBotText`: nothing left of a bot reply once leaked harness blocks and earlier-turn recaps go.
  static func isPureLeakedBotText(_ text: String?) -> Bool {
    guard let text, !text.isEmpty else { return false }
    let hasMarkers = text.firstMatch(of: systemMarker) != nil
    let recap = text.contains(" did in an earlier turn:")
    guard hasMarkers || recap else { return false }
    var stripped = text.replacing(systemBlock, with: "")
    stripped = stripped.replacing(earlierTurnRecap, with: "")
    return stripped.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }
}
