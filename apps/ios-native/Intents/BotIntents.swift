import AppIntents
import CoreSpotlight
import Foundation

/// A bot from the saved list: what Siri, Spotlight, Shortcuts, the Action button, controls and widgets offer.
struct BotEntity: AppEntity, IndexedEntity {
  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Bot", numericFormat: "\(placeholder: .int) bots")
  static let defaultQuery = BotQuery()

  let id: String
  let name: String
  let color: String
  let mascot: String?
  let face: String?
  let environmentId: String
  /// Shown under the name only when bots come from more than one place.
  let placeLabel: String?

  init(_ bot: ShelfBot, placeShown: Bool) {
    id = bot.id
    name = bot.name
    color = bot.color
    mascot = bot.mascot
    face = bot.face
    environmentId = bot.environmentId
    placeLabel = placeShown && !bot.placeLabel.isEmpty ? bot.placeLabel : nil
  }

  var displayRepresentation: DisplayRepresentation {
    let initial = name.first.map { String($0).uppercased() } ?? "?"
    let image = SystemLook.avatarPNG(initial: initial, color: color, mascot: mascot, face: face).map { DisplayRepresentation.Image(data: $0, isTemplate: false) }
    return DisplayRepresentation(title: "\(name)", subtitle: placeLabel.map { "\($0)" }, image: image)
  }

  static func all() -> [BotEntity] {
    let bots = SystemShelf.bots()
    let spans = SystemShelf.spansPlaces(bots)
    return bots.map { BotEntity($0, placeShown: spans) }
  }

  /// The most recently active bot, the one an action with no bot chosen goes to.
  static var recent: BotEntity? { all().first }
}

struct BotQuery: EntityStringQuery {
  func entities(for identifiers: [BotEntity.ID]) async throws -> [BotEntity] {
    let all = BotEntity.all()
    return identifiers.compactMap { id in all.first { $0.id == id } }
  }

  func entities(matching string: String) async throws -> [BotEntity] {
    let needle = string.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !needle.isEmpty else { return BotEntity.all() }
    return BotEntity.all().filter { $0.name.localizedStandardContains(needle) }
  }

  func suggestedEntities() async throws -> [BotEntity] {
    BotEntity.all()
  }
}

/// What an intent asks the app to do once it is in front.
enum BotAction: Sendable, Hashable {
  case open
  case call
  /// Sends these words as a message.
  case send(String)
}

/// Opens a bot's chat; with a message, sends it there.
struct MessageBotIntent: AppIntent {
  static let title: LocalizedStringResource = "Message bot"
  static let description = IntentDescription("Opens a bot's chat in dusk bot. With a message, sends it to the bot.")
  static let openAppWhenRun = true

  @Parameter(title: "Bot")
  var bot: BotEntity?

  @Parameter(title: "Message", inputOptions: String.IntentInputOptions(multiline: true))
  var message: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Message \(\.$bot)") {
      \.$message
    }
  }

  init() {}

  init(bot: BotEntity?) {
    self.bot = bot
  }

  func perform() async throws -> some IntentResult {
    let words = message?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    await BotRoute.go(bot ?? BotEntity.recent, words.isEmpty ? .open : .send(words))
    return .result()
  }
}

/// Starts a voice call with a bot.
struct CallBotIntent: AppIntent {
  static let title: LocalizedStringResource = "Call bot"
  static let description = IntentDescription("Starts a voice call with a bot in dusk bot.")
  static let openAppWhenRun = true

  @Parameter(title: "Bot")
  var bot: BotEntity?

  static var parameterSummary: some ParameterSummary {
    Summary("Call \(\.$bot)")
  }

  init() {}

  init(bot: BotEntity?) {
    self.bot = bot
  }

  func perform() async throws -> some IntentResult {
    await BotRoute.go(bot ?? BotEntity.recent, .call)
    return .result()
  }
}

/// Opens a bot's chat.
struct OpenBotIntent: OpenIntent {
  static let title: LocalizedStringResource = "Open bot"
  static let description = IntentDescription("Opens a bot's chat in dusk bot.")

  @Parameter(title: "Bot")
  var target: BotEntity

  init() {}

  init(target: BotEntity) {
    self.target = target
  }

  func perform() async throws -> some IntentResult {
    await BotRoute.go(target, .open)
    return .result()
  }
}

/// Hands an intent's action to the app. The extensions compile the intents so widgets and controls can name them, but
/// every one of these runs in the app (`openAppWhenRun`, `OpenIntent`), so the extension side has nothing to do.
enum BotRoute {
  @MainActor
  static func go(_ bot: BotEntity?, _ action: BotAction) async {
    #if !DUSK_EXTENSION
    SystemInbox.shared.post(botId: bot?.id, environmentId: bot?.environmentId, action: action)
    #endif
  }
}
