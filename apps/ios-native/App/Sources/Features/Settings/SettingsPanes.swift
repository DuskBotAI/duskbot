import DuskKit
import SwiftUI
import UIKit

/// A grouped-list section title (design-spec 1.2: 13/18 semibold, ink 56%, never upper-cased).
struct SettingsSectionTitle: View {
  let text: String
  init(_ text: String) { self.text = text }

  var body: some View {
    Text(text)
      .font(.footnote.weight(.semibold))
      .foregroundStyle(DuskColor.ink.opacity(0.56))
      .textCase(nil)
  }
}

/// A row label with an optional 13pt secondary detail under it.
struct SettingsRowLabel: View {
  let title: String
  var detail: String?
  var detailColor: Color = DuskColor.inkSecondary

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(title).foregroundStyle(DuskColor.ink)
      if let detail {
        Text(detail).font(.footnote).foregroundStyle(detailColor)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
    .padding(.vertical, detail == nil ? 0 : 2)
  }
}

// MARK: text size

/// Text size (design-spec 2.12 sub-pages): a sample bubble drawn at the chosen size, then the five choices.
struct TextSizePane: View {
  @AppStorage(TextSizeChoice.key) private var textSize = TextSizeChoice.system.rawValue

  private var choice: TextSizeChoice { TextSizeChoice(rawValue: textSize) ?? .system }

  var body: some View {
    Form {
      Section {
        sample
          .listRowBackground(Color.clear)
          .listRowInsets(EdgeInsets(top: 8, leading: 0, bottom: 8, trailing: 0))
      }
      Section {
        ForEach(TextSizeChoice.allCases) { option in
          Button {
            guard option != choice else { return }
            FirstRunHaptics.play(.selection)
            withAnimation(.easeOut(duration: 0.2)) { textSize = option.rawValue }
          } label: {
            HStack {
              Text(option.label).foregroundStyle(DuskColor.ink)
              Spacer()
              if option == choice {
                Image(systemName: "checkmark").font(.body.weight(.semibold)).foregroundStyle(DuskColor.accent)
              }
            }
            .contentShape(Rectangle())
          }
          .accessibilityAddTraits(option == choice ? .isSelected : [])
        }
      }
    }
    .navigationTitle("Text size")
    .navigationBarTitleDisplayMode(.inline)
  }

  @ViewBuilder private var sample: some View {
    let bubble = Text("Morning. Three things need you today, and the first is in your inbox.")
      .font(DuskFont.geist(17, relativeTo: .body))
      .lineSpacing(5)
      .foregroundStyle(DuskColor.ink)
      .padding(.horizontal, 14)
      .padding(.vertical, 8)
      .background(RoundedRectangle(cornerRadius: 19, style: .continuous).fill(DuskColor.ink.opacity(0.05)))
      .frame(maxWidth: .infinity, alignment: .leading)
    if let fixed = choice.fixed {
      bubble.dynamicTypeSize(fixed)
    } else {
      bubble.dynamicTypeSize(DynamicTypeSize.medium ... DynamicTypeSize.xxxLarge)
    }
  }
}

// MARK: models

/// The place's AI engines and their models, read-only: which engines answer now and each one's default model.
struct ModelsPane: View {
  @Environment(DuskSession.self) private var session

  var body: some View {
    Form {
      if session.models.instances.isEmpty {
        Section {
          if session.models.isLoading {
            HStack { Spacer(); ProgressView(); Spacer() }
          } else if session.models.error != nil {
            SettingsRowLabel(title: "Couldn't load your models", detail: "Your computer didn't answer in time. Check it's online, then try again.")
            Button("Try again") { Task { await session.models.load(fresh: true) } }
          } else {
            SettingsRowLabel(title: "No models yet", detail: "Connect an AI on your computer and it shows up here.")
          }
        }
      }
      ForEach(session.models.instances) { instance in
        Section {
          ForEach(instance.models, id: \.id) { option in
            HStack {
              Text(option.label ?? option.id).foregroundStyle(instance.isAvailable ? DuskColor.ink : DuskColor.inkTertiary)
              Spacer()
              if option.id == instance.defaultModel {
                Image(systemName: "checkmark").font(.body.weight(.semibold)).foregroundStyle(DuskColor.accent)
                  .accessibilityLabel("Default")
              }
            }
          }
        } header: {
          HStack(spacing: 6) {
            SettingsSectionTitle(instance.displayName)
            Spacer()
            Text(instance.isAvailable ? "Connected" : "Not connected")
              .font(.footnote)
              .foregroundStyle(instance.isAvailable ? DuskColor.success : DuskColor.inkTertiary)
              .textCase(nil)
          }
        }
      }
    }
    .navigationTitle("Models")
    .navigationBarTitleDisplayMode(.inline)
    .task { await session.models.load() }
    .refreshable { await session.models.load(fresh: true) }
  }
}

// MARK: notifications

/// Notification rows (design-spec 2.15).
struct NotificationRows: View {
  @Environment(DuskSession.self) private var session
  @AppStorage("dusk.mobile.liveActivity") private var liveActivity = true
  private var push: PushCenter { .shared }

  private var allowed: Bool {
    [.authorized, .provisional, .ephemeral].contains(push.authorization)
  }

  var body: some View {
    if !allowed {
      Button {
        if push.authorization == .denied {
          if let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) }
        } else {
          Task { await push.requestPermissionAndRegister(session: session) }
        }
      } label: {
        SettingsRowLabel(
          title: "Turn on notifications",
          detail: push.enrollmentFailed
            ? "Couldn't open notification permissions. Try again or turn them on in your phone settings."
            : push.authorization == .denied ? "Notifications are off for dusk bot. Turn them on in settings." : "Get a notification when a bot replies.",
          detailColor: push.enrollmentFailed ? DuskColor.danger : DuskColor.inkSecondary
        )
      }
    } else {
      Button {
        Task { await push.sendTest(session: session) }
      } label: {
        SettingsRowLabel(title: "Send a test notification", detail: push.test?.line,
                         detailColor: [.sent, .sending, nil].contains(push.test) ? DuskColor.inkSecondary : DuskColor.danger)
      }
      .disabled(push.test == .sending)
    }
    Toggle(isOn: Binding(get: { liveActivity }, set: { value in
      FirstRunHaptics.play(.selection)
      liveActivity = value
    })) {
      SettingsRowLabel(title: "Live activity", detail: "Shows a bot's progress on the lock screen. Reply notifications still come when it's off.")
    }
    .tint(DuskColor.success)
    if push.notPaired {
      problemCard(title: "Notifications can't reach this phone",
                  body: "This phone signed in with a link but isn't paired, so the server can't send it notifications.",
                  action: "Try again") { push.registerIfPossible(session: session) }
    } else if allowed && push.delivering == false {
      problemCard(title: "The server can't send notifications",
                  body: "This phone is paired, but its server has no way to send notifications yet. On the server, duskbot push says why.",
                  action: "Try again") { Task { await push.sendTest(session: session) } }
    }
  }

  private func problemCard(title: String, body: String, action: String, run: @escaping () -> Void) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(DuskColor.ink)
      Text(body).font(.subheadline).foregroundStyle(DuskColor.inkSecondary).fixedSize(horizontal: false, vertical: true)
      Button(action, action: run)
        .font(.subheadline.weight(.semibold))
        .buttonStyle(.borderless)
        .foregroundStyle(DuskColor.accentText)
        .frame(minHeight: 44, alignment: .leading)
    }
    .padding(.vertical, 4)
  }
}
