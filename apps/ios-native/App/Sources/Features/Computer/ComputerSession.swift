import CoreGraphics
import DuskKit
import ImageIO
import SwiftUI
import UIKit

/// One open view of a bot's browser: the stream, the hand on it and the hold. Frames are decoded off the main thread
/// and swapped into the canvas whole, then acknowledged, so the server never runs ahead of what is drawn.
@Observable
final class ComputerSession {
  let botId: String
  private(set) var connected = false
  private(set) var gone = false
  /// Why the view is gone, said once in the middle of the screen.
  private(set) var goneReason: String?
  /// Reconnect can bring the view back (false when the place has no browser).
  private(set) var canReconnect = true
  private(set) var painted = false
  private(set) var alert: String?
  private(set) var toast: String?
  private(set) var controller: Controller = .unclaimed
  private(set) var tabs: [BrowserTab] = []
  private(set) var url = ""
  private(set) var trackpad = false
  private(set) var finishing = false
  private(set) var typing = false

  @ObservationIgnored private(set) var pad = ScreenPad()
  @ObservationIgnored weak var canvas: ScreenCanvasView?
  /// The picture on screen, for a canvas made after it arrived (the phone turned and the layout changed).
  @ObservationIgnored private(set) var lastFrame: CGImage?
  @ObservationIgnored private var live: BrowserLive?
  @ObservationIgnored private var toastTask: Task<Void, Never>?
  @ObservationIgnored private var holdTask: Task<Void, Never>?
  @ObservationIgnored private var copyAsked = false
  @ObservationIgnored private let client: APIClient?

  init(botId: String, client: APIClient?) {
    self.botId = botId
    self.client = client
  }

  func open() {
    guard live == nil else { return }
    guard let client else {
      gone = true
      goneReason = "Your computer didn't answer. Check that it's online, then try again."
      return
    }
    let live = BrowserLive(client: client, botId: botId) { [weak self] event in self?.hear(event) }
    self.live = live
    live.start()
  }

  func reconnect() {
    gone = false
    goneReason = nil
    canReconnect = true
    alert = nil
    if let live { live.reconnect() } else { open() }
  }

  func close() {
    holdTask?.cancel()
    live?.stop()
    live = nil
  }

  /// Hands the browser back to the bot, then runs `then`.
  func handBack(then: @escaping () -> Void) {
    guard !finishing else { return }
    finishing = true
    let current = live
    Task {
      await current?.release()
      finishing = false
      close()
      then()
    }
  }

  func takeControl() { live?.take() }

  private func hear(_ event: BrowserLiveEvent) {
    switch event {
    case .connected(let on):
      connected = on
      if on {
        gone = false
        goneReason = nil
        alert = nil
      }
    case .frame(let seq, let jpeg, let viewport):
      Task {
        guard let frame = await FrameDecoder.decode(jpeg) else { return }
        pad.setRemote(viewport)
        lastFrame = frame.image
        canvas?.show(frame.image)
        painted = true
        live?.ack(seq)
      }
    case .viewport(let size):
      pad.setRemote(size)
      canvas?.redraw()
    case .control(let next):
      controller = next
    case .tabs(let list):
      tabs = list
      if let active = list.first(where: \.active) { url = active.url }
    case .url(let next):
      url = next
    case .clipboard(let text):
      let asked = copyAsked
      copyAsked = false
      if text.isEmpty {
        if asked { say("Nothing selected to copy") }
      } else {
        UIPasteboard.general.string = text
        Haptics.play(.success)
        say("Copied to phone")
      }
    case .notice(let message):
      if message != "asleep", !gone { alert = message }
    case .gone(let reason, let canRetry):
      connected = false
      gone = true
      painted = false
      lastFrame = nil
      canvas?.clear()
      goneReason = reason
      canReconnect = canRetry
      alert = nil
    }
  }

  // MARK: the hand

  /// Sends what a touch asked for and plays its haptic, then arms the hold for a finger that rests.
  func apply(_ out: PadOutput) {
    if let live { for event in out.events { live.input(event) } }
    switch out.feedback {
    case .light: Haptics.play(.light)
    case .medium: Haptics.play(.medium)
    case nil: break
    }
    canvas?.redraw()
    holdTask?.cancel()
    guard let due = pad.holdDueAt else { return }
    holdTask = Task {
      let now = Int64(ProcessInfo.processInfo.systemUptime * 1000)
      try? await Task.sleep(for: .milliseconds(max(0, due - now)))
      guard !Task.isCancelled else { return }
      apply(pad.hold(at: Int64(ProcessInfo.processInfo.systemUptime * 1000)))
    }
  }

  func down(_ id: Int, _ point: CGPoint, at: Int64) { apply(pad.down(id, point.x, point.y, at: at)) }
  func move(_ id: Int, _ point: CGPoint, at: Int64) { apply(pad.move(id, point.x, point.y, at: at)) }
  func up(_ id: Int, at: Int64) { apply(pad.up(id, at: at)) }
  func cancelTouches() { apply(pad.cancel()) }

  func frameChanged(_ size: CGSize) {
    pad.setFrame(Extent(size.width, size.height))
  }

  func useTrackpad(_ on: Bool) {
    trackpad = on
    apply(pad.setMode(on ? .trackpad : .direct))
  }

  func recenter() {
    pad.recenter()
    canvas?.redraw()
  }

  // MARK: typing and the toolbar

  func type(_ text: String) { live?.text(text) }
  func backspace() { live?.key("Backspace", code: "Backspace", keyCode: 8) }
  func enter() { live?.key("Enter", code: "Enter", keyCode: 13, text: "\r") }
  func tab() { live?.key("Tab", code: "Tab", keyCode: 9) }
  func escape() { live?.key("Escape", code: "Escape", keyCode: 27) }
  func arrow(_ name: String, keyCode: Int) { live?.key(name, code: name, keyCode: keyCode) }

  func setTyping(_ on: Bool) { typing = on }

  func toggleKeyboard() {
    guard let canvas else { return }
    if canvas.isFirstResponder { canvas.resignFirstResponder() } else { canvas.becomeFirstResponder() }
  }

  func command(_ type: String, _ extra: JSONObject = [:]) {
    var body = extra
    body["type"] = .string(type)
    live?.command(body)
  }

  func navigate(_ to: String) { command("navigate", ["url": .string(to)]) }

  func copyFromRemote() {
    copyAsked = true
    command("copy")
  }

  func pasteFromPhone() {
    guard let text = UIPasteboard.general.string, !text.isEmpty else {
      Haptics.play(.error)
      say("Nothing on your clipboard")
      return
    }
    type(text)
    Haptics.play(.success)
    say("Pasted")
  }

  func say(_ message: String) {
    toast = message
    toastTask?.cancel()
    toastTask = Task {
      try? await Task.sleep(for: .milliseconds(1800))
      guard !Task.isCancelled else { return }
      toast = nil
    }
  }

  func dismissAlert() { alert = nil }

  /// What the address field means: a url as typed, a bare host as https, anything else a search.
  nonisolated static func resolveAddress(_ raw: String) -> String? {
    let input = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if input.isEmpty || input.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }) { return nil }
    if input.wholeMatch(of: /(?i)https?:\/\/\S+/) != nil { return input }
    if !input.contains(" "), input.wholeMatch(of: /[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?/) != nil { return "https://" + input }
    var query = URLComponents(string: "https://www.google.com/search")!
    query.queryItems = [URLQueryItem(name: "q", value: input)]
    return query.url?.absoluteString
  }
}

/// A decoded frame; CGImage is immutable once made.
struct DecodedFrame: @unchecked Sendable {
  let image: CGImage
}

nonisolated enum FrameDecoder {
  /// Decodes the JPEG fully here, so the canvas never decodes on the main thread while drawing.
  @concurrent
  static func decode(_ data: Data) async -> DecodedFrame? {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary) else { return nil }
    return DecodedFrame(image: image)
  }
}
