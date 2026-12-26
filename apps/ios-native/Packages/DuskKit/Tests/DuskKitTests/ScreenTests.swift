import Foundation
import Testing
@testable import DuskKit

private let page = Extent(1280, 800)
private let portrait = Extent(402, 640)
private let landscape = Extent(874, 360)

private func near(_ expected: Double, _ actual: Double, _ eps: Double = 0.01) -> Bool { abs(expected - actual) <= eps }

@Suite struct ScreenGeometryTests {
  @Test func `portrait letterboxes top and bottom, landscape left and right`() {
    let tall = ScreenGeometry.fit(page, in: portrait)
    #expect(near(402.0 / 1280, tall.scale) && near(0, tall.left) && near((640 - 800 * tall.scale) / 2, tall.top))
    let wide = ScreenGeometry.fit(page, in: landscape)
    #expect(near(360.0 / 800, wide.scale) && near(0, wide.top) && near((874 - 1280 * wide.scale) / 2, wide.left))
  }

  @Test(arguments: [portrait, landscape])
  func `touch and draw are inverse, zoomed or not`(frame: Extent) throws {
    let fit = ScreenGeometry.fit(page, in: frame)
    let zoomed = ScreenGeometry.zoom(.fit, factor: 2.5, cx: frame.width * 0.4, cy: frame.height * 0.6, dx: 0, dy: 0, fit: fit, frame: frame)
    for view in [ScreenView.fit, zoomed] {
      for r in [ScreenPoint(0, 0), ScreenPoint(640, 400), ScreenPoint(1279, 799), ScreenPoint(37.5, 512.25)] {
        let s = ScreenGeometry.toScreen(r.x, r.y, fit: fit, view: view)
        guard s.x >= 0, s.y >= 0, s.x <= frame.width, s.y <= frame.height else { continue }
        let back = try #require(ScreenGeometry.toRemote(s.x, s.y, fit: fit, view: view, remote: page))
        #expect(near(r.x, back.x) && near(r.y, back.y))
      }
    }
  }

  @Test func `the letterbox bar is outside the picture`() throws {
    let fit = ScreenGeometry.fit(page, in: portrait)
    #expect(ScreenGeometry.toRemote(200, fit.top - 20, fit: fit, view: .fit, remote: page, clamp: false) == nil)
    #expect(try #require(ScreenGeometry.toRemote(200, fit.top - 20, fit: fit, view: .fit, remote: page)).y == 0)
  }

  @Test func `a pinch keeps the point under the fingers`() throws {
    let fit = ScreenGeometry.fit(page, in: portrait)
    let before = try #require(ScreenGeometry.toRemote(200, 320, fit: fit, view: .fit, remote: page))
    let view = ScreenGeometry.zoom(.fit, factor: 2, cx: 200, cy: 320, dx: 0, dy: 0, fit: fit, frame: portrait)
    let after = try #require(ScreenGeometry.toRemote(200, 320, fit: fit, view: view, remote: page))
    #expect(near(before.x, after.x, 0.5) && near(before.y, after.y, 0.5))
  }

  @Test func `a zoomed view never shows past the picture and an unfilled axis stays centred`() {
    let fit = ScreenGeometry.fit(page, in: portrait)
    let view = ScreenGeometry.clamp(ScreenView(scale: 2, x: 5000, y: 5000), fit: fit, frame: portrait)
    #expect(near(0, view.x + fit.left * view.scale))
    #expect(near((640 - fit.height * 2) / 2, view.y + fit.top * 2))
    #expect(ScreenGeometry.clamp(ScreenView(scale: 9), fit: fit, frame: portrait).scale == ScreenGeometry.maxZoom)
    #expect(ScreenGeometry.clamp(ScreenView(scale: 0.3, x: 99, y: 99), fit: fit, frame: portrait) == .fit)
  }

  @Test func `the trackpad moves one to one on the glass`() {
    let fit = ScreenGeometry.fit(page, in: portrait)
    let view = ScreenView(scale: 2, x: -100, y: -50)
    let c = ScreenGeometry.moveCursor(ScreenPoint(500, 400), dx: 30, dy: -12, fit: fit, view: view, remote: page)
    let a = ScreenGeometry.toScreen(500, 400, fit: fit, view: view), b = ScreenGeometry.toScreen(c.x, c.y, fit: fit, view: view)
    #expect(near(30, b.x - a.x) && near(-12, b.y - a.y))
  }

  @Test func `a window-sized frame size is corrected by the picture`() {
    #expect(ScreenGeometry.browserFrameSize(imageWidth: 1280, imageHeight: 800, width: 1280, height: 800) == Extent(1280, 800))
    #expect(ScreenGeometry.browserFrameSize(imageWidth: 1280, imageHeight: 577, width: 1280, height: 720) == Extent(1280, 577))
    #expect(ScreenGeometry.browserFrameSize(imageWidth: 640, imageHeight: 400, width: 1280, height: 800) == Extent(1280, 800))
  }

  @Test func `reads a jpeg's size`() {
    let bytes = Data([0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xC0, 0, 17, 8, 0x03, 0x20, 0x05, 0x00, 3, 0, 0, 0, 0, 0])
    let size = ScreenGeometry.jpegSize(bytes)
    #expect(size?.width == 1280 && size?.height == 800)
  }
}

@Suite struct ScreenPadTests {
  var pad: ScreenPad

  init() {
    pad = ScreenPad()
    pad.setFrame(landscape)
    pad.setRemote(page)
  }

  private func mice(_ out: PadOutput) -> [(type: String, x: Double, y: Double, button: String, count: Int)] {
    out.events.compactMap { if case .mouse(let t, let x, let y, let b, let c) = $0 { (t, x, y, b, c) } else { nil } }
  }

  @Test mutating func `a direct tap clicks the drawn pixel`() {
    let target = ScreenGeometry.toScreen(753, 216, fit: pad.fit, view: pad.view)
    _ = pad.down(0, target.x, target.y, at: 0)
    let out = pad.up(0, at: 90)
    let m = mice(out)
    #expect(m.map(\.type) == ["mouseMoved", "mousePressed", "mouseReleased"])
    #expect(m.allSatisfy { near(753, $0.x) && near(216, $0.y) })
    #expect(m[1].button == "left" && m[1].count == 1 && out.feedback == .light)
  }

  @Test mutating func `a tap on the letterbox does nothing`() {
    _ = pad.down(0, pad.fit.left - 20, 100, at: 0)
    #expect(pad.up(0, at: 50).events.isEmpty)
  }

  @Test mutating func `a second tap nearby double-clicks`() {
    let p = ScreenGeometry.toScreen(300, 300, fit: pad.fit, view: pad.view)
    _ = pad.down(0, p.x, p.y, at: 0)
    _ = pad.up(0, at: 60)
    _ = pad.down(1, p.x + 2, p.y, at: 200)
    #expect(mice(pad.up(1, at: 260))[1].count == 2)
    _ = pad.down(2, p.x, p.y, at: 2000)
    #expect(mice(pad.up(2, at: 2050))[1].count == 1)
  }

  @Test mutating func `a direct drag presses at the start and lets go at the end`() {
    let p = ScreenGeometry.toScreen(200, 200, fit: pad.fit, view: pad.view)
    _ = pad.down(0, p.x, p.y, at: 0)
    let start = mice(pad.move(0, p.x + 30, p.y, at: 30))
    #expect(start[1].type == "mousePressed" && near(200, start[1].x))
    #expect(near(200 + 30 / pad.fit.scale, start[2].x))
    #expect(mice(pad.up(0, at: 120)).map(\.type) == ["mouseReleased"])
  }

  @Test mutating func `a still hold right-clicks`() {
    let p = ScreenGeometry.toScreen(640, 400, fit: pad.fit, view: pad.view)
    _ = pad.down(0, p.x, p.y, at: 0)
    #expect(pad.holdDueAt == 420)
    let out = pad.hold(at: 420)
    #expect(mice(out)[1].button == "right" && out.feedback == .medium)
    #expect(pad.up(0, at: 600).events.isEmpty)
  }

  @Test mutating func `two fingers scroll naturally and a two-finger tap right-clicks`() {
    let p = ScreenGeometry.toScreen(640, 400, fit: pad.fit, view: pad.view)
    _ = pad.down(0, p.x - 30, p.y, at: 0)
    _ = pad.down(1, p.x + 30, p.y, at: 10)
    _ = pad.up(0, at: 100)
    #expect(mice(pad.up(1, at: 120))[1].button == "right")

    _ = pad.down(0, p.x - 30, p.y, at: 1000)
    _ = pad.down(1, p.x + 30, p.y, at: 1010)
    var wheel: [RemoteEvent] = []
    for step in 1...10 {
      wheel += pad.move(0, p.x - 30, p.y - Double(step) * 6, at: 1010 + Int64(step) * 16).events
      wheel += pad.move(1, p.x + 30, p.y - Double(step) * 6, at: 1012 + Int64(step) * 16).events
    }
    let deltas = wheel.compactMap { if case .wheel(_, _, _, let dy) = $0 { dy } else { nil } }
    #expect(!deltas.isEmpty && deltas.allSatisfy { $0 > 0 })
  }

  @Test mutating func `the trackpad moves the cursor with the finger and taps click at it`() {
    _ = pad.setMode(.trackpad)
    let c0 = pad.cursor!
    _ = pad.down(0, 100, 100, at: 0)
    _ = pad.move(0, 112, 100, at: 20)
    _ = pad.move(0, 140, 90, at: 40)
    _ = pad.up(0, at: 60)
    let c1 = pad.cursor!
    #expect(near(40 / pad.fit.scale, c1.x - c0.x) && near(-10 / pad.fit.scale, c1.y - c0.y))
    _ = pad.down(1, 10, 10, at: 1000)
    let m = mice(pad.up(1, at: 1050))
    #expect(m.map(\.type) == ["mouseMoved", "mousePressed", "mouseReleased"] && near(c1.x, m[1].x))
  }

  @Test mutating func `a trackpad hold drags, and switching modes lets go`() {
    _ = pad.setMode(.trackpad)
    _ = pad.down(0, 100, 100, at: 0)
    #expect(mice(pad.hold(at: 420)).map(\.type) == ["mouseMoved", "mousePressed"])
    #expect(mice(pad.move(0, 130, 100, at: 450))[0].button == "left")
    #expect(mice(pad.setMode(.direct)).map(\.type) == ["mouseReleased"])
  }
}

@Suite struct BrowserLiveTests {
  @Test func `the queue merges moves and wheel turns and keeps presses`() {
    var q = InputQueue()
    q.push(BrowserLive.body(.mouse(type: "mouseMoved", x: 1, y: 1)))
    q.push(BrowserLive.body(.mouse(type: "mouseMoved", x: 2, y: 2)))
    q.push(BrowserLive.body(.wheel(x: 2, y: 2, deltaX: 0, deltaY: 80)))
    q.push(BrowserLive.body(.wheel(x: 2, y: 2, deltaX: 0, deltaY: 80)))
    q.push(BrowserLive.body(.mouse(type: "mousePressed", x: 2, y: 2, button: "left", clickCount: 1)))
    #expect(q.items.count == 3)
    #expect(q.items[1]["deltaY"]?.doubleValue == 160)
    #expect(q.take(limit: 2).count == 2)
  }

  @Test func `a failed request keeps only what lets go`() {
    var q = InputQueue()
    q.push(BrowserLive.body(.mouse(type: "mousePressed", x: 2, y: 2, button: "left", clickCount: 1)))
    q.push(BrowserLive.body(.mouse(type: "mouseReleased", x: 2, y: 2, button: "left", clickCount: 1)))
    q.dropAllButReleases()
    #expect(q.items.map { $0["eventType"]?.stringValue } == ["mouseReleased"])
  }

  @Test func `a frame event arrives decoded with its sizes`() throws {
    let jpeg = Data([0xFF, 0xD8, 0xFF, 0xC0, 0, 17, 8, 0x02, 0x41, 0x05, 0x00, 3, 0, 0, 0, 0, 0])
    let event = SSEEvent(id: nil, event: "frame", data: #"{"seq":7,"data":"\#(jpeg.base64EncodedString())","metadata":{"deviceWidth":1280,"deviceHeight":720}}"#)
    guard case .frame(let seq, let bytes, let image, let device) = try #require(BrowserLive.parse(event)) else { Issue.record("not a frame"); return }
    #expect(seq == 7 && bytes == jpeg && image?.width == 1280 && image?.height == 577 && device?.height == 720)
  }

  @Test func `the computer key shows for the bot's browser only`() throws {
    func bot(_ fields: String) throws -> WireBot { try JSONDecoder().decode(WireBot.self, from: Data(#"{"id":"b1"\#(fields)}"#.utf8)) }
    #expect(try bot("").opensBrowser(cloudHome: false))
    #expect(try !bot(#","browser":false"#).opensBrowser(cloudHome: false))
    #expect(try !bot(#","computer":"off""#).opensBrowser(cloudHome: false))
    #expect(try !bot(#","computer":"vm""#).opensBrowser(cloudHome: false))
    #expect(try !bot("").opensBrowser(cloudHome: true))
    #expect(try bot(#","computer":"browser""#).opensBrowser(cloudHome: true))
  }
}

@MainActor
@Suite(.serialized) struct BrowserLiveRefusalTests {
  let host = "browser-refused.example.com"

  private func open(engine: String) async throws -> (events: [BrowserLiveEvent], live: BrowserLive) {
    StubProtocol.reset(host: host, ["GET /api/bots/b1/browser/live": (503, #"{"error":"Install the browser first."}"#),
                                    "GET /api/config": (200, engine)])
    let client = try APIClient(baseURL: URL(string: "https://\(host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    var events: [BrowserLiveEvent] = []
    let live = BrowserLive(client: client, botId: "b1") { events.append($0) }
    live.start()
    try await Task.sleep(for: .milliseconds(600))
    return (events, live)
  }

  @Test func `a place with no browser is told once at the first refusal, with no retry offered`() async throws {
    let (events, live) = try await open(engine: #"{"browserEngine":{"kind":"unavailable","installable":true}}"#)
    defer { live.stop() }
    let gone = events.compactMap { event -> (String?, Bool)? in
      if case .gone(let reason, let canRetry) = event { return (reason, canRetry) }
      return nil
    }
    #expect(gone.count == 1)
    #expect(gone.first?.1 == false)
    #expect(gone.first?.0?.contains("isn't set up yet") == true)
    #expect(StubProtocol.seen(host: host).filter { $0.url.path == "/api/bots/b1/browser/live" }.count == 1)
  }

  @Test func `a refusal while the place has a browser keeps retrying`() async throws {
    let (events, live) = try await open(engine: #"{"browserEngine":{"kind":"engine"}}"#)
    defer { live.stop() }
    #expect(!events.contains { if case .gone = $0 { true } else { false } })
  }
}
