import CryptoKit
import Foundation
import Testing
@testable import DuskKit

@Suite("Whole computer")
struct DesktopTests {
  static func u16(_ v: Int) -> Data { Data([UInt8((v >> 8) & 0xFF), UInt8(v & 0xFF)]) }
  static func s32(_ v: Int32) -> Data { RfbMessages.u32(UInt32(bitPattern: v)) }
  static let version = Data("RFB 003.008\n".utf8)
  /// 4x2, a 32bpp pixel format, named "bot".
  static let serverInit = Data([0, 4, 0, 2, 32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0]) + s32(3) + Data("bot".utf8)

  static func rect(_ x: Int, _ y: Int, _ w: Int, _ h: Int, _ encoding: Int32) -> Data { u16(x) + u16(y) + u16(w) + u16(h) + s32(encoding) }
  static func update(_ rects: [Data]) -> Data { Data([0, 0]) + u16(rects.count) + rects.reduce(Data(), +) }
  /// A little-endian 32bpp pixel: blue, green, red, unused.
  static func pixel(_ rgb: UInt32) -> Data { Data([UInt8(rgb & 0xFF), UInt8((rgb >> 8) & 0xFF), UInt8((rgb >> 16) & 0xFF), 0]) }

  /// The whole server side of a session with security None: handshake, a raw update, a copy, a bell, a clipboard and
  /// a resize.
  static let session: Data = {
    var data = Data()
    data.append(version)
    data.append(Data([1, 1]))
    data.append(s32(0))
    data.append(serverInit)
    let raw: Data = rect(0, 0, 2, 1, 0) + pixel(0x112233) + pixel(0x445566)
    let copy: Data = rect(1, 1, 2, 1, 1) + u16(0) + u16(0)
    data.append(update([raw, copy]))
    data.append(Data([2]))
    data.append(Data([3, 0, 0, 0]))
    data.append(s32(5))
    data.append(Data("hello".utf8))
    data.append(update([rect(0, 0, 6, 3, -223)]))
    return data
  }()

  static func sent(_ outputs: [RfbOutput]) -> [Data] { outputs.compactMap { if case .send(let data) = $0 { data } else { nil } } }

  @Test func handshakeAnswersVersionSecurityAndAsksForTheScreen() {
    let rfb = RfbClient(password: nil)
    #expect(Self.sent(rfb.feed(Self.version)) == [Data("RFB 003.008\n".utf8)])
    #expect(Self.sent(rfb.feed(Data([1, 1]))) == [Data([1])])
    #expect(Self.sent(rfb.feed(Self.s32(0))) == [Data([1])])
    let out = rfb.feed(Self.serverInit)
    #expect(out.contains(.ready(width: 4, height: 2, name: "bot")))
    #expect(Self.sent(out) == [RfbMessages.pixelFormat(), RfbMessages.encodings(), RfbMessages.updateRequest(incremental: false, x: 0, y: 0, w: 4, h: 2)])
  }

  @Test func aWholeSessionDrawsAndAnyByteSplitReadsTheSame() {
    let whole = RfbClient(password: nil)
    let all = whole.feed(Self.session)
    let split = RfbClient(password: nil)
    var pieces: [RfbOutput] = []
    for byte in Self.session { pieces += split.feed(Data([byte])) }
    #expect(all == pieces)
    #expect(all.filter { $0 == .update }.count == 2)
    #expect(all.contains(.clipboard("hello")))
    #expect(all.contains(.resize(width: 6, height: 3)))
    let fb = whole.framebuffer
    #expect(fb.width == 6 && fb.height == 3)
    #expect(fb.pixels[0] == 0xFF11_2233 && fb.pixels[1] == 0xFF44_5566)
    // the copy put row 0's first two pixels at (1, 1), and the resize kept them
    #expect(fb.pixels[6 + 1] == 0xFF11_2233 && fb.pixels[6 + 2] == 0xFF44_5566)
    #expect(whole.requestUpdate() == RfbMessages.updateRequest(incremental: true, x: 0, y: 0, w: 6, h: 3))
    #expect(fb.image()?.width == 6)
  }

  @Test func refusalsAndBadPicturesEndTheSession() {
    let refused = RfbClient(password: nil)
    _ = refused.feed(Self.version)
    #expect(refused.feed(Data([0]) + Self.s32(9) + Data("Go away  ".utf8)).contains(.failure("Go away")))
    let outside = RfbClient(password: nil)
    let out = outside.feed(Self.version + Data([1, 1]) + Self.s32(0) + Self.serverInit + Self.update([Self.rect(3, 0, 2, 1, 0)]))
    #expect(out.contains(.failure("The computer sent a picture outside its screen.")))
    #expect(outside.feed(Data([0])).isEmpty)
    let notVnc = RfbClient(password: nil)
    #expect(notVnc.feed(Data("HTTP/1.1 200\n".utf8)) == [.failure("This isn't a VNC desktop.")])
    let huge = RfbClient(password: nil)
    let init9000 = Data([0x23, 0x28, 0, 2]) + Data(count: 16) + Self.s32(0)
    #expect(huge.feed(Self.version + Data([1, 1]) + Self.s32(0) + init9000).contains(.failure("The computer's screen is too big to show on this phone.")))
  }

  @Test func vncAuthIsDesWithBitReversedKeyBytes() {
    // FIPS 81 vector: key 133457799BBCDFF1 encrypts 0123456789ABCDEF to 85E813540F0AB405; VNC reverses each key byte
    let key: [UInt8] = [0x13, 0x34, 0x57, 0x79, 0x9B, 0xBC, 0xDF, 0xF1]
    let password = String(key.map { Character(Unicode.Scalar(VncAuth.reversed($0))) })
    let block = Data([0x01, 0x23, 0x45, 0x67, 0x89, 0xAB, 0xCD, 0xEF])
    let answer = VncAuth.response(password: password, challenge: block + block)
    #expect(answer == Data([0x85, 0xE8, 0x13, 0x54, 0x0F, 0x0A, 0xB4, 0x05, 0x85, 0xE8, 0x13, 0x54, 0x0F, 0x0A, 0xB4, 0x05]))
    #expect(VncAuth.reversed(0b0000_0001) == 0b1000_0000)
  }

  @Test func vncAuthIsChosenWhenThereIsAPassword() {
    let rfb = RfbClient(password: "secret")
    _ = rfb.feed(Self.version)
    #expect(Self.sent(rfb.feed(Data([2, 1, 2]))) == [Data([2])])
    let answer = Self.sent(rfb.feed(Data(count: 16)))
    #expect(answer.count == 1 && answer[0].count == 16)
    #expect(Self.sent(rfb.feed(Self.s32(0))) == [Data([1])])
  }

  @Test func pointerBracketsMovesWithTheMaskAndTurnsWheels() {
    var pointer = RfbPointer()
    let down = pointer.encode(.mouse(type: "mousePressed", x: 10, y: 900, button: "left"), width: 100, height: 50)
    #expect(down == [Data([5, 1, 0, 10, 0, 49])])
    #expect(pointer.encode(.mouse(type: "mouseMoved", x: -5, y: 5), width: 100, height: 50) == [Data([5, 1, 0, 0, 0, 5])])
    #expect(pointer.encode(.mouse(type: "mouseReleased", x: 1, y: 1, button: "left"), width: 100, height: 50) == [Data([5, 0, 0, 1, 0, 1])])
    let wheel = pointer.encode(.wheel(x: 2, y: 2, deltaX: 0, deltaY: 160), width: 100, height: 50)
    #expect(wheel == [Data([5, 16, 0, 2, 0, 2]), Data([5, 0, 0, 2, 0, 2]), Data([5, 16, 0, 2, 0, 2]), Data([5, 0, 0, 2, 0, 2])])
    #expect(pointer.encode(.wheel(x: 0, y: 0, deltaX: -1, deltaY: 0), width: 100, height: 50).first == Data([5, 32, 0, 0, 0, 0]))
  }

  @Test func keysymsAndMessages() {
    #expect(Keysyms.forScalar("a") == 0x61)
    #expect(Keysyms.forScalar("\n") == Keysyms.returnKey)
    #expect(Keysyms.forScalar("é") == 0xE9)
    #expect(Keysyms.forScalar("€") == 0x0100_20AC)
    #expect(RfbMessages.key(down: true, keysym: 0xFF0D) == Data([4, 1, 0, 0, 0, 0, 0xFF, 0x0D]))
    #expect(RfbMessages.cutText("hé€") == Data([6, 0, 0, 0, 0, 0, 0, 3, 0x68, 0xE9, 0x3F]))
  }

  @Test func targetsNameTheProxyAndItsQuery() {
    #expect(DesktopTargets.local("bot:" + String(repeating: "a", count: 64)) == "local/bot-" + String(repeating: "a", count: 64))
    #expect(DesktopTargets.valid("vps/b1"))
    #expect(!DesktopTargets.valid("vps/../etc"))
    #expect(DesktopTargets.shared("local/pool-3"))
    #expect(DesktopTargets.query("vps/b1", botId: "b1", threadId: "t1", leaseId: "l", socket: true).map(\.name) == ["threadId", "rfb"])
    #expect(DesktopTargets.query("local/shared", botId: "b1", threadId: "t1", leaseId: "l", socket: true).isEmpty)
    #expect(DesktopTargets.query("local/bot-x", botId: "b1", threadId: nil, leaseId: "l", socket: false).map(\.name) == ["botId", "controlLeaseId"])
    var request = URLRequest(url: URL(string: "http://127.0.0.1:1/api/desktop-viewer/vps/b1/websockify?rfb=server")!)
    request.setValue("Bearer x", forHTTPHeaderField: "Authorization")
    let socket = DesktopTargets.socketURL(request)
    #expect(socket.url?.absoluteString == "ws://127.0.0.1:1/api/desktop-viewer/vps/b1/websockify?rfb=server")
    #expect(socket.value(forHTTPHeaderField: "Authorization") == "Bearer x")
    #expect(DesktopLive.newLeaseId().count == 36)
  }
}

@Suite("Whole computer requests", .serialized)
@MainActor
struct DesktopLiveRequestTests {
  static let host = "desktop.test"

  @Test func opensTheVpsTakesTheHoldAndAsksForItsPassword() async throws {
    StubProtocol.reset(host: Self.host, [
      "GET /api/bots/b1/computer": (200, #"{"surface":"cloud","state":"ready"}"#),
      "POST /api/bots/b1/computer/control": (200, #"{"held":true,"owned":true}"#),
      "POST /api/bots/b1/computer/join": (409, #"{"error":"Take control of this computer first"}"#),
    ])
    let client = try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "dusk_sess_x", session: StubProtocol.session()).gated(by: .open)
    var heard: [String] = []
    var goneReason: String?
    let live = DesktopLive(client: client, botId: "b1", threadId: "t1", computer: "cloud") { event in
      switch event {
      case .control(let who): heard.append("control \(who)")
      case .phase(let phase): heard.append("phase \(phase)")
      case .gone(let reason): goneReason = reason
      default: break
      }
    }
    live.start()
    for _ in 0..<100 where goneReason == nil { try await Task.sleep(for: .milliseconds(20)) }
    #expect(live.target == "vps/b1")
    #expect(live.controller == .you)
    #expect(heard.contains("control you"))
    #expect(goneReason == "Take control of this computer first")
    let seen = StubProtocol.seen(host: Self.host)
    let take = try #require(seen.first { $0.url.path == "/api/bots/b1/computer/control" })
    #expect(take.body?["action"]?.stringValue == "take")
    #expect(take.body?["controlLeaseId"]?.stringValue?.count == 36)
    #expect(seen.contains { $0.url.path == "/api/bots/b1/computer/join" && $0.url.query?.contains("viewer=proxy") == true })
    live.stop()
  }

  @Test func aRelayedPlaceIsRefusedUpFront() async throws {
    let relay = try RelayChannel(base: URL(string: "https://relay.test")!, channel: "abcdefghij", token: "t", key: SymmetricKey(size: .bits256), session: StubProtocol.session())
    let client = APIClient(relay: relay, token: "dusk_sess_x")
    var goneReason: String?
    let live = DesktopLive(client: client, botId: "b1", threadId: nil, computer: "cloud") { event in
      if case .gone(let reason) = event { goneReason = reason }
    }
    live.start()
    for _ in 0..<50 where goneReason == nil { try await Task.sleep(for: .milliseconds(10)) }
    #expect(goneReason == DesktopLive.relayed)
  }
}
