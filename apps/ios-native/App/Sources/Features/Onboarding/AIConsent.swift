import DuskKit
import Observation
import SwiftUI

/// What the person answered about sending to the AI, per account and per linked place
/// (`dusk.mobile.ai-consent.v1.<account>.<place>`, src/mobile/consent/ai-consent.ts).
@MainActor
@Observable
final class AIConsentStore {
  static let shared = AIConsentStore()

  enum Answer: Equatable { case allowed(providers: [String]), declined }

  private var revision = 0
  /// Filled by reads, so it is not observed: observed, every view that reads an answer would invalidate itself.
  @ObservationIgnored private var answers: [String: Answer?] = [:]

  private func key(_ placeId: String) -> String {
    "dusk.mobile.ai-consent.v1.\(AppModel.shared.session.account.profile?.id ?? "none").\(placeId)"
  }

  func answer(for placeId: String) -> Answer? {
    _ = revision
    let key = key(placeId)
    if let cached = answers[key] { return cached }
    var answer: Answer?
    if let raw = UserDefaults.standard.data(forKey: key), let object = try? JSONDecoder().decode(JSONObject.self, from: raw) {
      answer = switch object["answer"]?.stringValue {
      case "declined": .declined
      case "allowed": .allowed(providers: object["providers"]?.arrayValue?.compactMap(\.stringValue) ?? [])
      default: nil
      }
    }
    answers[key] = .some(answer)
    return answer
  }

  /// Allowed for every AI the bots use now; one the person never saw named asks again.
  func covers(placeId: String, providers: [String]) -> Bool {
    guard case .allowed(let seen) = answer(for: placeId) else { return false }
    return providers.allSatisfy(seen.contains)
  }

  /// Whether what is typed or said on this phone may go to the AI of the place `session` uses.
  func allows(_ session: DuskSession) -> Bool {
    #if DEBUG
    if UserDefaults.standard.bool(forKey: "duskAIAllowed") { return true }
    #endif
    return covers(placeId: session.place?.id ?? "none", providers: Self.providers(bots: session.home.bots, instances: session.models.instances))
  }

  func allow(placeId: String, providers: [String]) {
    save(placeId, .allowed(providers: providers), ["answer": .string("allowed"), "providers": .array(providers.map(JSONValue.string))])
  }

  func decline(placeId: String) {
    save(placeId, .declined, ["answer": .string("declined")])
  }

  private func save(_ placeId: String, _ answer: Answer, _ object: JSONObject) {
    var object = object
    object["at"] = .number((Date().timeIntervalSince1970 * 1000).rounded())
    let key = key(placeId)
    answers[key] = .some(answer)
    UserDefaults.standard.set(try? JSONEncoder().encode(object), forKey: key)
    revision += 1
    AppModel.shared.handOffToWatch()
  }

  /// The AI services the bots use, by the names the place gives them.
  static func providers(bots: [WireBot], instances: [EngineInstance]) -> [String] {
    var names = Set<String>()
    for bot in bots {
      guard let id = bot.modelSelection?.instanceId,
            let name = instances.first(where: { $0.instanceId == id })?.displayName.trimmingCharacters(in: .whitespaces), !name.isEmpty else { continue }
      names.insert(String(name.prefix(60)))
    }
    return names.sorted()
  }
}

/// "Before you chat" (design-spec 2.6). Dismissing it without an answer counts as declining.
struct AIConsentSheet: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  @Environment(\.openURL) private var openURL
  var onAllow: () -> Void = {}

  @State private var answered = false
  @State private var tall = true
  /// The variant on screen when the person answered; the sheet must not swap it while it leaves.
  @State private var answeredAllowed: Bool?

  private var placeId: String { session.place?.id ?? "none" }
  private var providers: [String] { AIConsentStore.providers(bots: session.home.bots, instances: session.models.instances) }
  private var allowed: Bool { AIConsentStore.shared.covers(placeId: placeId, providers: providers) }
  private var shownAllowed: Bool { answeredAllowed ?? allowed }

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          if tall {
            PixelArtView(art: .key, size: 52).frame(maxWidth: .infinity)
          }
          Text("What you send your bots, your messages and the photos and files you attach, goes to:")
            .font(DuskFont.geist(16, relativeTo: .body))
            .lineSpacing(8)
            .foregroundStyle(DuskColor.ink)
          VStack(alignment: .leading, spacing: 10) {
            bullet("\(session.place?.label ?? "Your computer"), where your bots run")
            bullet(providers.isEmpty
                   ? "The AI your bots use, set up where your bots run. It reads what you send so it can reply."
                   : "\(ListFormatter.localizedString(byJoining: providers)), the AI your bots use, set up where your bots run. It reads what you send so it can reply.")
            bullet("Apps you connected to your bots, like email or a calendar, when a bot uses them for you")
            bullet("dusk bot's relay, only when your phone can't reach your bots directly. It's sealed, so we can't read it.")
          }
          VStack(alignment: .leading, spacing: 4) {
            Text(shownAllowed ? "You can turn this off any time. Sending then asks again." : "Nothing goes out until you allow it. Without it you can still read your chats and change settings.")
            Button("Privacy policy") { openURL(URL(string: "https://dusk.bot/privacy")!) }
              .underline()
              .foregroundStyle(DuskColor.ink)
              .frame(minHeight: 44, alignment: .leading)
          }
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
        }
        .padding(.horizontal, 20)
        .padding(.top, 4)
        .readableColumn()
      }
      .scrollBounceBehavior(.basedOnSize)
      .onGeometryChange(for: Bool.self) { $0.size.height > 560 } action: { tall = $0 }
      .safeAreaInset(edge: .bottom, spacing: 0) {
        VStack(spacing: 8) {
          if shownAllowed {
            Button("Done") { answered = true; answeredAllowed = allowed; dismiss() }.buttonStyle(.firstRunPrimary)
            Button("Turn off") {
              answered = true; answeredAllowed = allowed
              AIConsentStore.shared.decline(placeId: placeId)
              dismiss()
            }
            .buttonStyle(.firstRunQuietDanger)
          } else {
            Button("Allow") {
              answered = true; answeredAllowed = allowed
              AIConsentStore.shared.allow(placeId: placeId, providers: providers)
              Haptics.play(.success)
              onAllow()
              dismiss()
            }
            .buttonStyle(.firstRunPrimary)
            Button("Not now") {
              answered = true; answeredAllowed = allowed
              AIConsentStore.shared.decline(placeId: placeId)
              dismiss()
            }
            .buttonStyle(.firstRunQuiet)
          }
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 12)
        .readableColumn()
      }
      .navigationTitle("Before you chat")
      .navigationBarTitleDisplayMode(.inline)
    }
    .presentationDetents([.large])
    .presentationDragIndicator(.visible)
    .onDisappear {
      if !answered && !allowed { AIConsentStore.shared.decline(placeId: placeId) }
    }
  }

  private func bullet(_ text: String) -> some View {
    HStack(alignment: .firstTextBaseline, spacing: 10) {
      Circle().fill(DuskColor.ink.opacity(0.4)).frame(width: 6, height: 6).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 }
      Text(text)
        .font(DuskFont.geist(15, relativeTo: .subheadline))
        .lineSpacing(5)
        .foregroundStyle(DuskColor.inkSecondary)
    }
  }
}

extension View {
  /// Asks "Before you chat" when `hold` needs it, then goes on with what waited.
  func asksConsent(_ hold: ConsentHold) -> some View { modifier(ConsentAsker(hold: hold)) }
}

private struct ConsentAsker: ViewModifier {
  @Bindable var hold: ConsentHold
  @Environment(DuskSession.self) private var session

  func body(content: Content) -> some View {
    content.sheet(isPresented: $hold.asking, onDismiss: { hold.answered(allowed: AIConsentStore.shared.allows(session)) }) { AIConsentSheet() }
  }
}
