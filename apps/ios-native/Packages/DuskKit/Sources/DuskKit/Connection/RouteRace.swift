import Foundation

/// What one route said in a race.
enum RouteOutcome<T: Sendable>: Sendable {
  case ok(T)
  /// This route failed; try the others.
  case failed(DuskError)
  /// This answer settles the race for every route (refused, expired, …).
  case final(DuskError)
}

private enum RaceEvent<T: Sendable>: Sendable {
  case outcome(Int, RouteOutcome<T>)
  case tick(Int)
}

/// Tries routes in order, each starting once the one before it failed or had its head start, and settles on the first
/// that works; the rest are cancelled (route-order.ts `raceRoutes`). With none working it throws the most telling error.
func raceRoutes<R: Sendable, T: Sendable>(
  _ routes: [R],
  headStart: @escaping @Sendable (R) -> Duration,
  attempt: @escaping @Sendable (R) async -> RouteOutcome<T>
) async throws(DuskError) -> (route: R, value: T) {
  guard !routes.isEmpty else { throw .pairing(.unreachable) }
  let result: Result<(R, T), DuskError> = await withTaskGroup(of: RaceEvent<T>.self) { group in
    var next = 0, running = 0
    var failures: [DuskError] = []
    func startNext() {
      // the app going to the background ends a walk: its unfinished route must not hand over to the next one
      guard next < routes.count, !Task.isCancelled else { return }
      let index = next, route = routes[index]
      group.addTask { .outcome(index, await attempt(route)) }
      group.addTask {
        try? await Task.sleep(for: headStart(route))
        return .tick(index)
      }
      next += 1
      running += 1
    }
    startNext()
    while let event = await group.next() {
      switch event {
      case .tick(let index):
        if next == index + 1 { startNext() }
      case .outcome(let index, .ok(let value)):
        group.cancelAll()
        return .success((routes[index], value))
      case .outcome(_, .final(let error)):
        group.cancelAll()
        return .failure(error)
      case .outcome(let index, .failed(let error)):
        failures.append(error)
        running -= 1
        if next == index + 1 { startNext() }
        if running == 0 && (next >= routes.count || Task.isCancelled) {
          group.cancelAll()
          return .failure(failures.first { !$0.isTransient } ?? failures.last ?? .pairing(.unreachable))
        }
      }
    }
    return .failure(failures.last ?? .pairing(.unreachable))
  }
  return try result.get()
}

/// `routeOrder` (route-order.ts:18-31) for iOS: where a relay exists, companions go first; the route that worked last
/// jumps to the front.
public func routeOrder(_ routes: [MobileTransport], last: String?) -> [MobileTransport] {
  let relayed = routes.contains { $0.kind == "relay" }
  let ordered = relayed ? routes.filter { $0.kind == "companion" } + routes.filter { $0.kind != "companion" } : routes
  guard let last, let known = ordered.first(where: { $0.key == last }) else { return ordered }
  return [known] + ordered.filter { $0 != known }
}

/// How long a route has the walk to itself before the next one starts beside it.
func routeHeadStart(_ route: MobileTransport) -> Duration {
  route.kind == "companion" ? .milliseconds(300) : .seconds(1)
}

/// How long one route gets (`routeTimeout`): briefly when a relay could carry the phone, else `full`.
func routeTimeout(_ route: MobileTransport, in routes: [MobileTransport], full: TimeInterval = 15) -> TimeInterval {
  let relayed = routes.contains { $0.kind == "relay" }
  if relayed && route.kind == "https" { return min(5, full) }
  if relayed && route.kind == "companion" { return 2.5 }
  return full
}
