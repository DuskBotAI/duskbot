import DuskKit
import SwiftUI

/// Where the app is: the pushed screens of the list column and, on a wide screen, the chat shown beside it.
@Observable
final class Navigator {
  /// Screens pushed over the list (a narrow screen pushes chats here too).
  var path: [Route] = []
  /// The chat beside the list on a wide screen.
  var selectedBotId: String?
  /// The room beside the list on a wide screen, in the chat's place.
  var selectedRoomId: String?
  /// List and chat sit side by side.
  private(set) var isSplit = false

  /// The thread a link or notification named for the chat beside the list.
  var selectedThreadId: String?

  /// The chat on screen, wherever it is shown.
  var openBotId: String? {
    if isSplit { return selectedBotId }
    return path.last?.botId
  }

  /// The app has just opened on the chat it was closed on.
  private(set) var comingBack = false

  func comeBack(_ open: () -> Void) {
    comingBack = true
    var quiet = Transaction()
    quiet.disablesAnimations = true
    withTransaction(quiet, open)
    Task {
      try? await Task.sleep(for: .seconds(2))
      comingBack = false
    }
  }

  /// The chat or room on screen, to come back to.
  var openNow: OpenChat? {
    if isSplit { return selectedBotId.map { .bot(id: $0, threadId: selectedThreadId) } ?? selectedRoomId.map { .room(id: $0) } }
    return switch path.last {
    case .chat(let botId, let threadId)?: .bot(id: botId, threadId: threadId)
    case .room(let groupId)?: .room(id: groupId)
    case nil: nil
    }
  }

  /// A message the next chat opened should land on (a search hit).
  var focusMessageId: String?

  /// The bot whose chat has a voice call running; leaving that chat ends the call, so it is asked first.
  var callBotId: String?
  /// The running voice call. It lives here, above the narrow and wide layouts, so the chat's screen being rebuilt when
  /// the iPhone Duo folds or opens never ends it.
  var call: VoiceCall? { didSet { AppModel.shared.call = call } }
  /// A chat waiting on "End the call?".
  var leavingCall: Route?

  /// A message's file read as text, kept here so the iPhone Duo folding or opening (which rebuilds the message rows)
  /// leaves it open.
  var textFile: ChatTextFile?
  /// A message's code block or table over the whole screen, kept here for the same reason.
  var block: ChatBlock?

  /// Hears a chat about to open, before its screen is built (the session starts loading it there).
  @ObservationIgnored var willOpen: ((String) -> Void)?

  @ObservationIgnored private var presentations: [String: ChatPresentations] = [:]

  /// What a bot's chat has open over it. Kept here, above the narrow and wide layouts, so the chat's screen being
  /// rebuilt when the iPhone Duo folds or opens keeps its sheets, alerts and held sends.
  func presentations(for botId: String) -> ChatPresentations {
    if let held = presentations[botId] { return held }
    let made = ChatPresentations(botId: botId)
    presentations[botId] = made
    return made
  }

  /// Opens a chat. One chat at a time: a chat opened from another chat takes its place rather than stacking on it
  /// (every chat reads the one open thread of the session).
  func openChat(_ botId: String, threadId: String? = nil) {
    if let callBotId, callBotId != botId, openBotId == callBotId {
      leavingCall = .chat(botId: botId, threadId: threadId)
      return
    }
    if isSplit {
      if selectedBotId != botId { willOpen?(botId) }
      selectedBotId = botId
      selectedRoomId = nil
      selectedThreadId = threadId
    } else if openBotId != botId || threadId != nil {
      if openBotId != botId { willOpen?(botId) }
      let route = Route.chat(botId: botId, threadId: threadId)
      if path.last != nil {
        path[path.count - 1] = route
      } else {
        path.append(route)
      }
    }
  }

  /// Opens a room where a chat would open: beside the list on a wide screen, over it on a narrow one.
  func openRoom(_ groupId: String) {
    if isSplit {
      selectedBotId = nil
      selectedThreadId = nil
      selectedRoomId = groupId
      return
    }
    let route = Route.room(groupId: groupId)
    if path.last != nil { path[path.count - 1] = route } else { path.append(route) }
  }

  /// "End call" on the question `leavingCall` asked: the call's chat goes, the asked-for chat opens.
  func endCallAndOpen() {
    guard case .chat(let botId, let threadId)? = leavingCall else { return }
    leavingCall = nil
    callBotId = nil
    openChat(botId, threadId: threadId)
  }

  /// A chat's screen went away. Its call ends unless the same chat is on screen again once the layout settles (a fold
  /// or unfold rebuilds the screen; a back swipe or another chat does not bring it back).
  func chatDisappeared(_ botId: String) {
    Task { @MainActor in
      guard let call, call.botId == botId, openBotId != botId else { return }
      endCall(call)
    }
  }

  private func endCall(_ call: VoiceCall) {
    call.hangUp()
    if self.call === call { self.call = nil }
    if callBotId == call.botId { callBotId = nil }
  }

  /// The place changed: nothing open belongs to it.
  func reset() {
    if let call { endCall(call) }
    path = []
    selectedBotId = nil
    selectedThreadId = nil
    selectedRoomId = nil
    profileBotId = nil
    computerBotId = nil
    leavingCall = nil
    callBotId = nil
    textFile = nil
    block = nil
    presentations = [:]
  }

  /// Settings opens as a sheet over everything.
  var showSettings = false

  func openSettings() {
    showSettings = true
  }

  /// The place sheet from Home's place pill, kept here so the iPhone Duo folding or opening (which rebuilds Home's bar)
  /// leaves it open.
  var showPlace = false

  /// The bot whose browser is open full screen.
  var computerBotId: String?

  /// The bot whose profile sheet is open over its chat.
  var profileBotId: String?

  var showProfile: Bool {
    get { profileBotId != nil }
    set { if !newValue { profileBotId = nil } }
  }

  /// Carries the open chat across a width change (the iPhone Duo opening or closing).
  func setSplit(_ split: Bool) {
    guard split != isSplit else { return }
    if split {
      switch path.last {
      case .chat(let botId, let threadId)?:
        selectedBotId = botId
        selectedThreadId = threadId
        selectedRoomId = nil
        path.removeLast()
      case .room(let groupId)?:
        selectedBotId = nil
        selectedThreadId = nil
        selectedRoomId = groupId
        path.removeLast()
      case nil:
        break
      }
    } else if let selectedBotId {
      path.append(.chat(botId: selectedBotId, threadId: selectedThreadId))
    } else if let selectedRoomId {
      path.append(.room(groupId: selectedRoomId))
      self.selectedRoomId = nil
    }
    isSplit = split
  }
}

/// A chat's sheets and alerts, and the sends waiting on "Before you chat".
@Observable
final class ChatPresentations {
  let botId: String
  var sheet: ChatSheet?
  let consent = ConsentHold()
  let actions = ChatActions()
  /// Answers to the bot's permissions and questions.
  let asks = AskDesk()
  let steps = WaitDesk()
  /// Starts a new conversation the way the chat's own key does; the chat sets it each time its screen appears.
  @ObservationIgnored var startConversation: () -> Void = {}

  init(botId: String) {
    self.botId = botId
  }
}

/// The bot a profile sheet shows; the sheet keeps its bot while it slides away.
struct ProfileSheetItem: Identifiable {
  let id: String
}

/// A message's file text and full-screen blocks, presented from above the narrow and wide layouts.
struct ChatViewersHost: ViewModifier {
  @Bindable var navigator: Navigator

  func body(content: Content) -> some View {
    content
      .sheet(item: $navigator.textFile) { ChatTextFileSheet(file: $0) }
      .fullScreenCover(item: $navigator.block) { ChatBlockViewer(block: $0) }
  }
}

extension EnvironmentValues {
  /// Where a message's code block or table opens full screen; nil inside a sheet, which opens it over itself.
  @Entry var chatBlocks: Navigator?
  /// Rows mark their avatar as the zoom source for the chat they open.
  @Entry var chatZoom: Namespace.ID?
  /// Buttons mark themselves as the source a sheet grows out of.
  @Entry var sheetZoom: Namespace.ID?
}

extension View {
  /// A button a sheet grows out of; nothing under Reduce Motion (no namespace).
  @ViewBuilder
  func sheetZoomSource(_ id: String, in namespace: Namespace.ID?) -> some View {
    if let namespace {
      matchedTransitionSource(id: id, in: namespace)
    } else {
      self
    }
  }

  /// A sheet that grows out of the button marked with the same id.
  @ViewBuilder
  func sheetZoom(_ id: String, in namespace: Namespace.ID?) -> some View {
    if let namespace {
      navigationTransition(.zoom(sourceID: id, in: namespace))
    } else {
      self
    }
  }

  /// The row avatar a chat zooms out of; nothing when there is no zoom namespace.
  @ViewBuilder
  func chatZoomSource(_ botId: String, in namespace: Namespace.ID?) -> some View {
    if let namespace {
      matchedTransitionSource(id: botId, in: namespace)
    } else {
      self
    }
  }
}
