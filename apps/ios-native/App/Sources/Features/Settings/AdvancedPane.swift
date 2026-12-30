import DuskKit
import SwiftUI

/// Advanced switches (`features.*` on the place, shared/advanced-features.ts): what chats show and the extra controls.
/// The top switch turns its set on or off at once; each one can still be changed on its own.
struct AdvancedPane: View {
  struct Feature: Identifiable {
    let key: String
    let title: String
    let hint: String
    let group: String
    var inSet = true
    var needs: String?
    var id: String { key }
  }

  static let features: [Feature] = [
    Feature(key: "advancedSteps", title: "Every step", hint: "Each command, file change and search, with its output and time.", group: "What you see"),
    Feature(key: "advancedContext", title: "Context size", hint: "How many tokens a working bot is holding.", group: "What you see", needs: "advancedSteps"),
    Feature(key: "advancedCompactions", title: "Context summaries", hint: "A row each time a chat is summarized to make room.", group: "What you see"),
    Feature(key: "advancedModelName", title: "Model on replies", hint: "The model that wrote each reply.", group: "What you see"),
    Feature(key: "advancedTurnUsage", title: "Tokens and cost", hint: "What each turn used, where the AI reports it.", group: "What you see"),
    Feature(key: "advancedStopStep", title: "Stop one step", hint: "Stop a running step without stopping the bot.", group: "Controls", needs: "advancedSteps"),
    Feature(key: "advancedStopInComposer", title: "Stop while working", hint: "Stop takes the call button's place while a bot works.", group: "Controls"),
    Feature(key: "advancedTrace", title: "View trace", hint: "A link to the full trace on each finished turn.", group: "Developer", needs: "advancedSteps"),
    Feature(key: "advancedTurnTiming", title: "Turn timing", hint: "How long until the first words, and the whole turn.", group: "Developer"),
    Feature(key: "acpPlanLines", title: "Agent plans as steps", hint: "An agent that plans its work shows the plan as a step.", group: "Developer", inSet: false, needs: "advancedSteps"),
  ]

  @Environment(DuskSession.self) private var session
  @State private var saving: String?
  @State private var problem: String?

  private var stored: JSONObject { session.settings.config["features"]?.objectValue ?? [:] }

  var body: some View {
    ProfileScroll {
      ProfileGroup(footnote: "Turns on everything below at once. Each one can still be changed on its own.") {
        ProfileSwitchRow(title: "Advanced mode", isOn: Binding(get: { stored["advancedMode"]?.boolValue == true }, set: { on in
          var patch: [String: Bool] = ["advancedMode": on]
          for feature in Self.features where feature.inSet { patch[feature.key] = on }
          save(patch, key: "advancedMode")
        }), disabled: saving != nil)
      }
      ForEach(["What you see", "Controls", "Developer"], id: \.self) { group in
        ProfileGroup(label: group) {
          ForEach(Self.features.filter { $0.group == group }) { feature in
            ProfileSwitchRow(title: feature.title, hint: hint(feature), isOn: Binding(get: { isOn(feature) }, set: { on in
              var patch = [feature.key: on]
              if on, let needs = feature.needs { patch[needs] = true }
              save(patch, key: feature.key)
            }), disabled: saving != nil)
          }
        }
      }
      ProfileProblem(text: problem)
    }
    .profilePage("Advanced")
    .task { if session.settings.config.isEmpty { await session.settings.load() } }
    .animation(.easeOut(duration: 0.2), value: problem)
  }

  private func hint(_ feature: Feature) -> String {
    guard let needs = feature.needs, !isOn(feature), let name = Self.features.first(where: { $0.key == needs })?.title, !on(needs) else { return feature.hint }
    return "\(feature.hint) Needs \(name), so turning this on turns it on too."
  }

  private func isOn(_ feature: Feature) -> Bool { on(feature.key) }

  /// Its own value, else on with Advanced mode when it is in the set.
  private func on(_ key: String) -> Bool {
    if let own = stored[key]?.boolValue { return own }
    let inSet = Self.features.first { $0.key == key }?.inSet ?? false
    return inSet && stored["advancedMode"]?.boolValue == true
  }

  private func save(_ patch: [String: Bool], key: String) {
    guard let client = session.client else { return }
    Haptics.play(.selection)
    saving = key
    problem = nil
    Task {
      defer { saving = nil }
      do throws(DuskError) {
        let answer = try await client.setFeatures(patch)
        let kept = answer["features"]?.objectValue ?? [:]
        if patch.contains(where: { kept[$0.key]?.boolValue != $0.value }) {
          problem = "This place runs an older dusk bot that can't keep this yet. It will once it updates."
        }
        await session.settings.load()
      } catch {
        problem = "Could not save this setting."
      }
    }
  }
}
