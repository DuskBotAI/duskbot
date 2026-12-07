import SwiftUI

/// Where the app is: the pushed screens of the list column and, on a wide screen, the chat shown beside it.
@Observable
final class Navigator {
  /// Screens pushed over the list (a narrow screen pushes chats here too).
  var path: [Route] = []
  /// The chat beside the list on a wide screen.
  var selectedBotId: String?
  /// List and chat sit side by side.
  private(set) var isSplit = false

  /// The chat on screen, wherever it is shown.
  var openBotId: String? {
    if isSplit { return selectedBotId }
    if case .chat(let botId) = path.last { return botId }
    return nil
  }

  /// Hears a chat about to open, before its screen is built (the session starts loading it there).
  @ObservationIgnored var willOpen: ((String) -> Void)?

  func openChat(_ botId: String) {
    Haptics.play(.light)
    if isSplit {
      if selectedBotId != botId { willOpen?(botId) }
      selectedBotId = botId
    } else if openBotId != botId {
      willOpen?(botId)
      path.append(.chat(botId: botId))
    }
  }

  /// Settings opens as a sheet over everything.
  var showSettings = false

  func openSettings() {
    showSettings = true
  }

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
      if let last = path.lastIndex(where: { if case .chat = $0 { true } else { false } }), case .chat(let botId) = path[last] {
        selectedBotId = botId
        path.remove(at: last)
      }
    } else if let selectedBotId {
      path.append(.chat(botId: selectedBotId))
    }
    isSplit = split
  }
}

extension EnvironmentValues {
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
