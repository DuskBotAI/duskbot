import Foundation
import Observation

/// The AI engines and models of the place, and the open chat's model (protocol.md 2.9).
@MainActor
@Observable
public final class ModelStore {
  public private(set) var instances: [EngineInstance] = []
  public private(set) var isLoading = false
  public private(set) var error: DuskError?

  @ObservationIgnored var client: APIClient?
  @ObservationIgnored weak var home: HomeStore?

  init() {}

  /// Instances that can run a turn now.
  public var available: [EngineInstance] { instances.filter(\.isAvailable) }

  /// Reads the instance list; `fresh` asks the place to re-check each engine.
  public func load(fresh: Bool = false) async {
    guard let client else { return }
    isLoading = true
    defer { isLoading = false }
    do throws(DuskError) {
      instances = try await client.instances(fresh: fresh)
      error = nil
    } catch {
      self.error = error
    }
  }

  /// The model a thread runs on: its own selection, else the bot's.
  public func selection(botId: String, threadId: String) -> ModelSelection? {
    guard let bot = home?.bot(botId) else { return nil }
    return bot.tasks.first { $0.threadId == threadId }?.modelSelection ?? bot.modelSelection
  }

  /// Sets a chat's model and the bot's default. While a turn runs it applies from the next turn.
  public func select(_ selection: ModelSelection, botId: String, threadId: String) async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    let busy = home?.bot(botId)?.busy ?? false
    let (bot, _) = try await client.setModel(botId: botId, threadId: threadId, selection, updateBotDefault: true, nextTurn: busy)
    home?.replace(bot)
  }
}
