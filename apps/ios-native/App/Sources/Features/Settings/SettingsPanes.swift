import AVFAudio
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

/// Text size (design-spec 2.12 sub-pages): a sample bubble drawn at the chosen size, "Same as this phone", and when
/// that's off a four-step slider that ticks at each step.
struct TextSizePane: View {
  @AppStorage(TextSizeChoice.key) private var textSize = TextSizeChoice.system.rawValue

  private var choice: TextSizeChoice { TextSizeChoice(rawValue: textSize) ?? .system }
  private static let steps: [TextSizeChoice] = [.small, .default, .large, .larger]

  var body: some View {
    Form {
      Section {
        sample
          .listRowBackground(Color.clear)
          .listRowInsets(EdgeInsets(top: 8, leading: 0, bottom: 8, trailing: 0))
      }
      Section {
        Toggle(isOn: Binding(get: { choice == .system }, set: { same in
          Haptics.play(.selection)
          withAnimation(.easeOut(duration: 0.2)) { textSize = (same ? TextSizeChoice.system : .default).rawValue }
        })) {
          SettingsRowLabel(title: "Same as this phone", detail: choice == .system ? "Follows the text size in your iPhone settings." : nil)
        }
        .tint(DuskColor.success)
        if choice != .system {
          VStack(spacing: 10) {
            HStack(spacing: 14) {
              Text("A").font(.system(size: 13, weight: .medium)).foregroundStyle(DuskColor.inkSecondary).accessibilityHidden(true)
              Slider(value: Binding(get: { Double(Self.steps.firstIndex(of: choice) ?? 1) }, set: { value in
                let next = Self.steps[Int(value.rounded())]
                guard next != choice else { return }
                Haptics.play(.selection)
                withAnimation(.easeOut(duration: 0.2)) { textSize = next.rawValue }
              }), in: 0...Double(Self.steps.count - 1), step: 1) {
                Text("Text size")
              }
              .tint(DuskColor.ink)
              .accessibilityValue(choice.label)
              Text("A").font(.system(size: 21, weight: .medium)).foregroundStyle(DuskColor.inkSecondary).accessibilityHidden(true)
            }
            Text(choice.label)
              .font(DuskFont.geist(14, relativeTo: .footnote))
              .foregroundStyle(DuskColor.inkSecondary)
              .contentTransition(.opacity)
          }
          .padding(.vertical, 6)
          .transition(.opacity)
        }
      }
    }
    .readableForm()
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
    bubble.dynamicTypeSize(choice.range)
  }
}

// MARK: models

/// The place's AI engines and their models, read-only: which engines answer now and each one's default model.
struct ModelsPane: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.dynamicTypeSize) private var typeSize

  private var headerLayout: AnyLayout {
    typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
      : AnyLayout(HStackLayout(spacing: 6))
  }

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
          headerLayout {
            SettingsSectionTitle(instance.displayName)
              .frame(maxWidth: .infinity, alignment: .leading)
            Text(instance.isAvailable ? "Connected" : "Not connected")
              .font(.footnote)
              .foregroundStyle(instance.isAvailable ? DuskColor.success : DuskColor.inkTertiary)
              .textCase(nil)
          }
        }
      }
    }
    .readableForm()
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
      Haptics.play(.selection)
      liveActivity = value
      if !value { LiveActivityCenter.turnOff(client: session.client) }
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

// MARK: notifications pane

/// Notifications: permission or the test, then Live activity (design-spec 2.15).
struct NotificationsPane: View {
  var body: some View {
    Form {
      Section {
        NotificationRows()
      }
    }
    .readableForm()
    .navigationTitle("Notifications")
    .navigationBarTitleDisplayMode(.inline)
  }
}

// MARK: account

/// A person's initials on a tonal disc.
struct AccountAvatar: View {
  /// Nil draws a person glyph (not signed in).
  let initials: String?
  var size: CGFloat = 56
  /// A signed-in account draws its face: the head it picked, or its sign-in photo.
  var account: AccountProfile?

  var body: some View {
    ZStack {
      Circle().fill(DuskColor.ink.opacity(0.06))
      if let account {
        UserFaceView(face: UserAvatar.face(accountId: account.id, avatarUrl: account.avatarUrl, avatar: account.avatar), size: size, seed: account.id)
      } else if let initials {
        Text(initials)
          .font(.system(size: size * 0.375, weight: .semibold))
          .foregroundStyle(DuskColor.inkSecondary)
      } else {
        Image(systemName: "person.fill")
          .font(.system(size: size * 0.4, weight: .medium))
          .foregroundStyle(DuskColor.inkTertiary)
      }
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }

  static func initials(name: String?, email: String?, fallback: String?) -> String {
    let source = name?.trimmingCharacters(in: .whitespaces) ?? ""
    let base = source.isEmpty ? (email.map { String($0.prefix { $0 != "@" }) } ?? fallback ?? "") : source
    let words = base.split(whereSeparator: { !$0.isLetter && !$0.isNumber })
    let letters = words.prefix(2).compactMap(\.first).map { String($0).uppercased() }.joined()
    return letters.isEmpty ? "D" : letters
  }
}

// MARK: a place's settings

/// One place's settings: how it's doing and what fixes it, what it runs on and how this phone reaches it, opening it
/// here, and removing it from this phone.
struct PlaceDetailPane: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.dismiss) private var dismiss
  let placeId: String
  @State private var confirmRemove = false
  @State private var opening = false
  @State private var problem: String?
  @State private var renaming = false
  @State private var newName = ""
  private var watch: PlaceWatch { .shared }

  private var place: PlaceRecord? {
    session.places.first { $0.id == placeId } ?? (session.place?.id == placeId ? session.place : nil)
  }

  var body: some View {
    Form {
      if let place {
        let facts = watch.facts(place, in: session)
        Section {
          VStack(alignment: .leading, spacing: 10) {
            PlaceHeader(facts: facts)
            if facts.isActive { PlaceStatusAction(facts: facts) }
          }
        }
        Section {
          if facts.isActive, let route = watch.route(in: session) {
            LabeledContent("Connected over", value: route)
          }
          if facts.isActive, let version = watch.environments[place.id]?.version {
            LabeledContent("dusk bot version", value: version)
          }
        }
        if !facts.isActive {
          Section {
            Button {
              Task { await open(place) }
            } label: {
              HStack {
                Text(opening ? "Opening…" : "Open on this phone").foregroundStyle(DuskColor.ink)
                Spacer()
                if opening { WorkingDots().foregroundStyle(DuskColor.inkSecondary) }
              }
            }
            .disabled(opening)
            if let problem {
              Text(problem).font(DuskFont.geist(14, relativeTo: .footnote)).foregroundStyle(DuskColor.danger)
            }
          }
        }
        Section {
          Button {
            newName = place.label
            renaming = true
          } label: {
            LabeledContent { Text(place.label).foregroundStyle(DuskColor.inkSecondary) } label: { Text("Name").foregroundStyle(DuskColor.ink) }
          }
          .accessibilityHint("Renames it")
          if let problem, facts.isActive {
            Text(problem).font(DuskFont.geist(14, relativeTo: .footnote)).foregroundStyle(DuskColor.danger)
          }
        }
        Section {
          Button("Remove from this phone", role: .destructive) { confirmRemove = true }
        } footer: {
          Text(place.transport == "https"
               ? "Your dusk cloud stays on your account and can be opened here again any time."
               : "Your bots and files stay on the computer. Link it again with its QR or code.")
        }
      }
    }
    .readableForm()
    .navigationTitle(place?.label ?? "")
    .navigationBarTitleDisplayMode(.inline)
    .task { await watch.learn(session) }
    .alert("Rename", isPresented: $renaming) {
      TextField("Name this computer", text: $newName)
        .textInputAutocapitalization(.words)
      Button("Save") { rename() }
      Button("Cancel", role: .cancel) {}
    }
    .alert(place.map { $0.id == session.place?.id ? "Remove \($0.label) from this phone?" : "Remove \($0.label)?" } ?? "",
           isPresented: $confirmRemove, presenting: place) { place in
      Button("Remove", role: .destructive) { Task { await remove(place) } }
      Button("Cancel", role: .cancel) {}
    } message: { place in
      Text(place.transport == "https"
           ? "This phone disconnects from \(place.label), and the chats saved here are cleared. Your dusk cloud stays on your account and can be opened again anytime."
           : "This phone stops reaching \(place.label), and the chats saved here are cleared. You can link it again with its QR or code.")
    }
  }

  private func rename() {
    let name = newName.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !name.isEmpty, let place, name != place.label else { return }
    problem = nil
    Task {
      do throws(AccountError) {
        try await session.renamePlace(place.id, to: name)
        Haptics.play(.success)
      } catch {
        problem = "Renamed on this phone. Couldn't rename it on your account. Check your connection and try again."
      }
    }
  }

  private func open(_ place: PlaceRecord) async {
    Haptics.play(.selection)
    problem = nil
    let before = watch.state(of: place, in: session)
    opening = true
    await session.switchPlace(place.id)
    opening = false
    if case .unreachable = session.phase {
      Haptics.play(.error)
      problem = PlaceState.cantOpen(place.label, was: before)
    }
  }

  /// The open place unpairs through the session; another one is forgotten here with everything kept for it.
  private func remove(_ place: PlaceRecord) async {
    if place.id == session.place?.id {
      await session.forgetPlace()
    } else {
      await session.forget(placeIds: [place.id])
    }
    dismiss()
  }
}

#if DEBUG
/// A `-duskDemoPlaces` row's pane: its header only.
struct PlaceDemoPane: View {
  let facts: PlaceFacts

  var body: some View {
    Form { Section { PlaceHeader(facts: facts) } }
      .readableForm()
      .navigationTitle(facts.name)
      .navigationBarTitleDisplayMode(.inline)
  }
}
#else
struct PlaceDemoPane: View {
  let facts: PlaceFacts
  var body: some View { EmptyView() }
}
#endif

// MARK: voice

/// Shown only once this phone has read a reply aloud in its own voice and that voice is a compact one: replies sound
/// much more natural with an enhanced or premium voice, which the system downloads from Spoken Content.
struct VoiceHintRow: View {
  @Environment(\.openURL) private var openURL
  @AppStorage(Self.usedKey) private var used = false
  @State private var needed = BestVoice.needsBetterVoice

  static let usedKey = "dusk.voice.phoneVoiceUsed"
  static var phoneVoiceUsed: Bool {
    get { UserDefaults.standard.bool(forKey: usedKey) }
    set { if newValue != phoneVoiceUsed { UserDefaults.standard.set(newValue, forKey: usedKey) } }
  }

  var body: some View {
    Group {
      if used && needed {
        Button {
          if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
        } label: {
          SettingsRowLabel(title: "A more natural voice", detail: "Download one in Settings › Accessibility › Spoken content.")
        }
        .accessibilityHint("Opens Settings")
      }
    }
    .onReceive(NotificationCenter.default.publisher(for: AVSpeechSynthesizer.availableVoicesDidChangeNotification)) { _ in
      BestVoice.reloadVoices()
      needed = BestVoice.needsBetterVoice
    }
  }
}

/// A person's face: their drawn head (16 by 16 cells on its tile), or their sign-in photo, in a circle.
struct UserFaceView: View {
  let face: UserAvatar.Face
  let size: CGFloat
  /// The head drawn while a photo loads or when it can't; none leaves the place empty.
  var seed: String?

  var body: some View {
    Group {
      switch face {
      case .drawn(let seed): UserHeadView(drawing: UserAvatar.draw(seed: seed))
      case .photo(let url):
        AsyncImage(url: url) { image in image.resizable().scaledToFill() } placeholder: {
          if let seed { UserHeadView(drawing: UserAvatar.draw(seed: seed)) } else { Color.clear }
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(.circle)
    .accessibilityHidden(true)
  }
}

/// A drawn head as flat cells, crisp at any size.
struct UserHeadView: View {
  let drawing: UserAvatar.Drawing

  var body: some View {
    Canvas { context, canvas in
      let side = min(canvas.width, canvas.height)
      let cell = side / CGFloat(drawing.size)
      context.fill(Path(CGRect(origin: .zero, size: canvas)), with: .color(Self.color(drawing.tile)))
      for (index, value) in drawing.cells.enumerated() where value != drawing.tile {
        let x = CGFloat(index % drawing.size) * cell, y = CGFloat(index / drawing.size) * cell
        context.fill(Path(CGRect(x: x, y: y, width: cell + 0.5, height: cell + 0.5)), with: .color(Self.color(value)))
      }
    }
  }

  static func color(_ rgb: UInt32) -> Color {
    Color(red: Double((rgb >> 16) & 0xFF) / 255, green: Double((rgb >> 8) & 0xFF) / 255, blue: Double(rgb & 0xFF) / 255)
  }
}
