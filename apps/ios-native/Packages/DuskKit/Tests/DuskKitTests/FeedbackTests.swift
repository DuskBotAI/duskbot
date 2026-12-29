import Foundation
import Testing
@testable import DuskKit

@Suite(.serialized) struct FeedbackTests {
  let place = "feedback-place.test"
  let team = "feedback-team.test"

  private func sender(direct: Bool = true) -> FeedbackSender {
    FeedbackSender(app: .init(version: "2.0.0", build: "2612291200", system: "27.2"), install: "1f3c5e7a-9b2d-4c6e-8f00-123456789abc",
                   origin: direct ? URL(string: "https://\(team)")! : nil, network: StubProtocol.session())
  }

  private func client() throws -> APIClient {
    try APIClient(baseURL: URL(string: "https://\(place)")!, token: "dusk_sess_x", session: StubProtocol.session())
  }

  private func routes(place answer: (Int, String), team other: (Int, String) = (201, #"{"id":"dr-1"}"#)) {
    StubProtocol.reset(host: place, ["POST /api/feedback": answer])
    StubProtocol.reset(host: team, ["POST /api/bug-reports": other])
  }

  @Test func `through the place it names the iPhone app's version`() async throws {
    routes(place: (201, #"{"id":"dr-0"}"#))
    try await sender().send("  It froze ", images: [], email: nil, place: client())
    #expect(StubProtocol.seen(host: place).first?.body?["text"]?.stringValue == "It froze\n\nSent from the iPhone app 2.0.0 (2612291200), iOS 27.2")
    #expect(StubProtocol.seen(host: team).isEmpty)
  }

  @Test func `the longest message still carries the version`() async throws {
    routes(place: (201, #"{"id":"dr-0"}"#))
    try await sender().send(String(repeating: "a", count: 6000), images: [], email: nil, place: client())
    let text = try #require(StubProtocol.seen(host: place).first?.body?["text"]?.stringValue)
    #expect(text.count == 5000 && text.hasSuffix("iOS 27.2"))
  }

  @Test(arguments: [404, 500, 502, 503]) func `a computer that can't pass it on does not stop it`(status: Int) async throws {
    routes(place: (status, #"{"error":"no"}"#))
    try await sender().send("It froze", images: [Data([1, 2, 3])], email: "dana@qa.dusk.test", place: client())
    let body = try #require(StubProtocol.seen(host: team).first?.body)
    #expect(body["source"]?.stringValue == "feedback" && body["description"]?.stringValue == "It froze")
    #expect(body["appVersion"]?.stringValue == "2.0.0" && body["platform"]?.stringValue == "ios 27.2, app 2612291200")
    #expect(body["contactEmail"]?.stringValue == "dana@qa.dusk.test")
    #expect(body["images"]?.arrayValue?.first?["data"]?.stringValue == "AQID")
  }

  @Test func `with no computer it goes straight to the team`() async throws {
    routes(place: (201, "{}"))
    try await sender().send("Can't pair, token: dusk_sess_\(String(repeating: "A", count: 43))", images: [], email: nil, place: nil)
    #expect(StubProtocol.seen(host: place).isEmpty)
    #expect(StubProtocol.seen(host: team).first?.body?["description"]?.stringValue?.contains("dusk_sess_") == false)
  }

  @Test(arguments: [400, 413, 429]) func `what the computer read and refused is not sent around it`(status: Int) async throws {
    routes(place: (status, #"{"error":"no"}"#))
    await #expect(throws: DuskError.self) { try await sender().send("It froze", images: [], email: nil, place: client()) }
    #expect(StubProtocol.seen(host: team).isEmpty)
  }

  @Test func `when neither answers it says so`() async throws {
    routes(place: (502, "{}"), team: (503, "{}"))
    await #expect(throws: DuskError.http(status: 503, code: nil, message: nil)) { try await sender().send("It froze", images: [], email: nil, place: client()) }
  }
}
