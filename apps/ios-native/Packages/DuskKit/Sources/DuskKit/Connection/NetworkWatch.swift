import Foundation
import Network

/// Tells when the phone moves to another network (Wi-Fi to cellular, back from none). The first answer is the starting
/// point and says nothing.
final class NetworkWatch: Sendable {
  private let monitor = NWPathMonitor()

  init(onChange: @escaping @Sendable () -> Void) {
    let last = Locked<String?>(nil)
    monitor.pathUpdateHandler = { path in
      let now = path.status == .satisfied ? path.availableInterfaces.first?.name ?? "any" : "none"
      let before = last.withLock { seen in
        defer { seen = now }
        return seen
      }
      if let before, before != now, now != "none" { onChange() }
    }
    monitor.start(queue: DispatchQueue(label: "bot.dusk.network", qos: .utility))
  }

  deinit { monitor.cancel() }
}
