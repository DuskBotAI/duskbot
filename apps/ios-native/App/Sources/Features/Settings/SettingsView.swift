import DuskKit
import SwiftUI

/// Placeholder settings: the place, its models, unpair.
struct SettingsView: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    Form {
      Section("Place") {
        Text(session.place?.label ?? "")
        Button("Unpair this phone", role: .destructive) { Task { await session.forgetPlace() } }
      }
      Section("Models") {
        ForEach(session.models.instances) { instance in
          LabeledContent(instance.displayName, value: instance.isAvailable ? "Connected" : "Disconnected")
        }
      }
    }
    .navigationTitle("Settings")
    .task { await session.models.load() }
  }
}
