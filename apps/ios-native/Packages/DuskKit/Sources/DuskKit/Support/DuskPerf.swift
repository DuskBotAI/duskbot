import Foundation
import os

/// Timing marks for speed work. A `DUSK_PERF` build also appends each mark with its absolute time to
/// `tmp/perfmarks.log` and posts it, so a scripted run can wait on it; every other build only emits a signpost event
/// in debug, and nothing in release.
public enum DuskPerf {
  public static let markPosted = Notification.Name("DuskPerfMark")

  #if DUSK_PERF || DEBUG
  private static let signposter = OSSignposter(subsystem: "bot.dusk.mobile", category: "speed")
  #endif

  #if DUSK_PERF
  private static let file = Locked<FileHandle?>({
    let url = FileManager.default.temporaryDirectory.appending(path: "perfmarks.log")
    if !FileManager.default.fileExists(atPath: url.path) { FileManager.default.createFile(atPath: url.path, contents: nil) }
    let handle = try? FileHandle(forWritingTo: url)
    _ = try? handle?.seekToEnd()
    return handle
  }())
  #endif

  public static func mark(_ name: @autoclosure () -> String) {
    #if DUSK_PERF
    let text = name()
    let line = String(format: "m %.6f %@\n", CFAbsoluteTimeGetCurrent(), text)
    file.withLock { try? $0?.write(contentsOf: Data(line.utf8)) }
    signposter.emitEvent("mark", "\(text, privacy: .public)")
    NotificationCenter.default.post(name: markPosted, object: text)
    #elseif DEBUG
    let text = name()
    signposter.emitEvent("mark", "\(text, privacy: .public)")
    #endif
  }
}
