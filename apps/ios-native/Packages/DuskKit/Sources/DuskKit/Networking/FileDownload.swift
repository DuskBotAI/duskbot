import Foundation

extension APIClient {
  /// `POST /api/threads/:t/messages/:m/file {path}` streamed to `destination` as raw bytes, over either route.
  /// `progress` hears the share written (0...1) when the size is known from the answer or `expectedBytes`. The file only
  /// appears at `destination` once every byte is in; a failed or cancelled download leaves nothing behind.
  public func downloadFile(threadId: String, messageId: String, path: String, to destination: URL, expectedBytes: Int? = nil,
                           progress: (@Sendable (Double) -> Void)? = nil) async throws(DuskError) {
    var request = APIRequest.json("POST", "/api/threads/\(try pathId(threadId))/messages/\(try pathId(messageId))/file", ["path": .string(path)])
    request.timeout = 120
    try await download(request, to: destination, expectedBytes: expectedBytes, progress: progress)
  }

  /// `GET /api/attachments/<basename>` (a stored picture) streamed to `destination`, like `downloadFile`.
  public func downloadAttachment(basename: String, to destination: URL, expectedBytes: Int? = nil,
                                 progress: (@Sendable (Double) -> Void)? = nil) async throws(DuskError) {
    guard basename.wholeMatch(of: /[A-Za-z0-9-]+\.(png|jpg|gif|webp)/) != nil else { throw .invalidInput("bad attachment name") }
    try await download(APIRequest("GET", "/api/attachments/\(basename)", timeout: 120), to: destination, expectedBytes: expectedBytes, progress: progress)
  }

  func download(_ request: APIRequest, to destination: URL, expectedBytes: Int?, progress: (@Sendable (Double) -> Void)?) async throws(DuskError) {
    let (head, body) = try await open(try urlRequest(request))
    let partial = destination.deletingLastPathComponent().appendingPathComponent(".\(UUID().uuidString).part")
    do {
      try FileManager.default.createDirectory(at: destination.deletingLastPathComponent(), withIntermediateDirectories: true)
      guard (200..<300).contains(head.statusCode) else {
        var answer = Data()
        for try await chunk in body where answer.count < 64 * 1024 { answer.append(chunk) }
        try Self.check(head, body: answer)
        return
      }
      let length = head.expectedContentLength > 0 ? Int(head.expectedContentLength) : expectedBytes
      guard FileManager.default.createFile(atPath: partial.path, contents: nil) else { throw DuskError.decoding("could not write the file") }
      let handle = try FileHandle(forWritingTo: partial)
      defer { try? handle.close() }
      var written = 0, reported = -1.0
      // the stream hands over small pieces (it splits on newlines), so they are written in larger runs
      var pending = Data()
      pending.reserveCapacity(256 * 1024)
      progress?(0)
      for try await chunk in body {
        if Task.isCancelled { throw DuskError.cancelled }
        pending.append(chunk)
        written += chunk.count
        if pending.count >= 256 * 1024 {
          try handle.write(contentsOf: pending)
          pending.removeAll(keepingCapacity: true)
        }
        if let length, length > 0 {
          let share = min(1, Double(written) / Double(length))
          if share - reported >= 0.01 {
            reported = share
            progress?(share)
          }
        }
      }
      if !pending.isEmpty { try handle.write(contentsOf: pending) }
      try handle.synchronize()
      if FileManager.default.fileExists(atPath: destination.path) { try FileManager.default.removeItem(at: destination) }
      try FileManager.default.moveItem(at: partial, to: destination)
      progress?(1)
    } catch {
      try? FileManager.default.removeItem(at: partial)
      throw Self.map(error)
    }
  }
}
