import Foundation
import Synchronization
import Testing
@testable import DuskKit

struct UploadTests {
  static let host = "uploads.test"

  @Test func `an upload with progress ends at full and carries its bytes`() async throws {
    StubProtocol.reset(host: Self.host, [
      "POST /api/attachments": (200, #"{"path":"uploads/a.png","mime":"image/png","bytes":4}"#),
      "POST /api/files": (200, #"{"path":"files/n.txt","name":"n.txt","bytes":3}"#),
    ])
    let client = try APIClient(baseURL: URL(string: "https://\(Self.host)")!, token: "t", session: StubProtocol.session()).gated(by: .open)
    let heard = Mutex<[Double]>([])
    let png = OutgoingAttachment(id: "up-1", data: Data([0x89, 0x50, 0x4E, 0x47]), mime: "image/png", name: "a.png")
    let image = try await client.upload(png) { fraction in heard.withLock { $0.append(fraction) } }
    #expect(image == UploadedAttachment(path: "uploads/a.png", name: "a.png", isImage: true))
    #expect(heard.withLock { $0.last } == 1)
    let seen = try #require(StubProtocol.seen(host: Self.host).last)
    #expect(seen.url.query()?.contains("uploadId=up-1") == true)

    let text = OutgoingAttachment(data: Data("n\"<".utf8), mime: "text/plain", name: "n.txt")
    let file = try await client.upload(text)
    #expect(file.isImage == false)
    #expect(file.tag == #"<attached-file path="files/n.txt" name="n.txt" />"#)
  }

  @Test func `tags escape the names they carry`() {
    let tag = UploadedAttachment(path: "a\"b", name: "<x>&\n", isImage: true).tag
    #expect(tag == #"<attached-image path="a&quot;b" name="&lt;x&gt;&amp;&#10;" />"#)
  }
}
