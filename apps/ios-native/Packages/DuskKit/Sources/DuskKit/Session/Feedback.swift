import Foundation

/// Give feedback (src/lib/feedback-sheet.ts): through the place, whose route passes it to the dusk bot team, else
/// straight to the team's own endpoint, so it still goes when the computer is off, asleep or can't pass it on.
public struct FeedbackSender: Sendable {
  /// The iPhone app and system it is written in: a place only names its own version.
  public struct App: Sendable, Hashable {
    public var version: String
    public var build: String
    public var system: String

    public init(version: String, build: String, system: String) {
      self.version = version
      self.build = build
      self.system = system
    }

    var line: String { "Sent from the iPhone app \(version) (\(build)), iOS \(system)" }
  }

  /// `POST /api/feedback` takes this many characters, the version line included.
  static let maxText = 5000

  let app: App
  let install: String
  /// The account service the team's endpoint lives on; nil keeps a test run away from the real one.
  let origin: URL?
  let network: URLSession

  public init(app: App, install: String, origin: URL?, network: URLSession = .dusk) {
    self.app = app
    self.install = install
    self.origin = origin
    self.network = network
  }

  /// `place` is nil when nothing answers there. Throws the place's error when it read the feedback and refused it, else
  /// the last one.
  public func send(_ text: String, images: [Data], email: String?, place: APIClient?) async throws(DuskError) {
    let line = "\n\n" + app.line
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    var failure = DuskError.network(code: URLError.notConnectedToInternet.rawValue, description: "no place")
    if let place {
      do throws(DuskError) {
        return try await place.sendFeedback(text: words.prefix(Self.maxText - line.count) + line, images: images)
      } catch {
        if [400, 413, 429].contains(error.status) { throw error }
        failure = error
      }
    }
    guard let origin else { throw failure }
    try await sendDirect(words, images: images, email: email, to: origin)
  }

  private func sendDirect(_ words: String, images: [Data], email: String?, to origin: URL) async throws(DuskError) {
    var body: JSONObject = [
      "installId": .string(install), "source": .string("feedback"), "description": .string(SecretMask.masked(String(words.prefix(Self.maxText)))),
      "appVersion": .string(app.version), "platform": .string(String("ios \(app.system), app \(app.build)".prefix(40))), "diagnostics": .string(""),
    ]
    if let email { body["contactEmail"] = .string(email) }
    if !images.isEmpty { body["images"] = .array(images.prefix(3).map { .object(["data": .string($0.base64EncodedString())]) }) }
    var request = URLRequest(url: origin.appending(path: "api/bug-reports"), timeoutInterval: 30)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    let status: Int
    do {
      request.httpBody = try JSONEncoder().encode(body)
      status = (try await network.data(for: request).1 as? HTTPURLResponse)?.statusCode ?? 0
    } catch {
      throw .network(code: (error as? URLError)?.errorCode ?? 0, description: error.localizedDescription)
    }
    guard status == 201 else { throw .http(status: status, code: nil, message: nil) }
  }
}

/// Takes the shapes that are unmistakably a credential out of words leaving the phone (shared/redact.ts, the common
/// ones).
enum SecretMask {
  nonisolated(unsafe) private static let shapes: [Regex<Substring>] = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/,
    /\b(?:dusk|omb)_(?:sess|tick|pair)_[A-Za-z0-9_\-]{32,}/,
    /\bom[cdg]_[A-Za-z0-9_\-]{43}/,
    /\b(?:sk|rk|csk|xai)[\-_][A-Za-z0-9_\-]{16,}/,
    /\b(?:gsk|hf|npm|whsec|gh[opusr]|github_pat)_[A-Za-z0-9_\-]{20,}/,
    /\bxox[abeposr]-[A-Za-z0-9\-]{20,}/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\bAIza[0-9A-Za-z_\-]{30,}/,
    /\beyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}/,
  ]
  nonisolated(unsafe) private static let named = /(?i)(\b(?:api[_\-]?key|secret|token|password|passwd|bearer|authorization)s?["']?\s*[=:\s]\s*["']?)([A-Za-z0-9._~+\/=\-]{12,})/
  nonisolated(unsafe) private static let pairLink = /(?i)((?:duskbot:\/\/pair\?|https:\/\/dusk\.bot\/m\/pair#))\S+/

  static func masked(_ text: String) -> String {
    var out = text.replacing(pairLink) { "\($0.1)\(mark)" }
    for shape in shapes { out = out.replacing(shape, with: mark) }
    return out.replacing(named) { "\($0.1)\(mark)" }
  }

  private static let mark = "«redacted»"
}
