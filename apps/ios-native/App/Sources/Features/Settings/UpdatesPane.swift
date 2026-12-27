import DuskKit
import SwiftUI
import UIKit

/// Check for updates: this phone's version (the App Store updates it) and the server's, with the one thing that brings
/// the server up to date.
struct UpdatesPane: View {
  static let storeURL = URL(string: "https://apps.apple.com/app/id6834725640")!

  @Environment(DuskSession.self) private var session
  @Environment(\.openURL) private var openURL
  @State private var check: ServerUpdate?
  @State private var failed = false
  @State private var updating = false
  @State private var copied = false

  var body: some View {
    ProfileScroll {
      ProfileGroup(label: "This phone") {
        ProfileLinkRow(title: "dusk bot \(Self.appVersion)", hint: "Updates come from the App Store") { openURL(Self.storeURL) }
      }
      if session.place != nil {
        ProfileGroup(label: "Server") { serverRow }
      }
    }
    .profilePage("Check for updates")
    .task { await load() }
    .refreshable { await load() }
  }

  static var appVersion: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "" }

  @ViewBuilder private var serverRow: some View {
    if updating {
      ProfileValueRow(title: title, hint: "Updating the server…", value: "")
    } else if check == nil && !failed {
      ProfileValueRow(title: "Server", value: "Checking…")
    } else if failed {
      ProfileNoteRow(text: "Couldn't check for updates. Try again.")
      ProfileActionRow(title: "Check again") { Task { await load() } }
    } else if let check {
      switch check.line {
      case .upToDate:
        ProfileValueRow(title: title, value: "You're up to date")
      case .managed:
        ProfileValueRow(title: title, value: "Kept up to date for you")
      case .withDesktop(let newer):
        ProfileValueRow(title: title, hint: newer.map { "\($0) is out." }, value: "")
        ProfileNoteRow(text: "Updates with the dusk bot app on that computer.")
      case .apply(let latest):
        ProfileValueRow(title: title, hint: "\(latest) is out.", value: "")
        ProfileActionRow(title: "Update now") { apply() }
      case .pinned(let latest, let image):
        ProfileValueRow(title: title, hint: "\(latest) is out. The operator pinned \(image). Change the pin on the host to update.", value: "")
      case .copy(let latest, let command):
        ProfileValueRow(title: title, hint: "\(latest) is out. Update with: \(command)", value: "")
        ProfileActionRow(title: copied ? "Copied" : "Copy the command") {
          UIPasteboard.general.string = command
          Haptics.play(.success)
          copied = true
        }
      case .release(let latest, let url):
        ProfileValueRow(title: title, hint: "\(latest) is out.", value: "")
        if let url { ProfileLinkRow(title: "See the release") { openURL(url) } }
      }
    }
  }

  private var title: String { check.map { "Server \($0.current)" } ?? "Server" }

  private func load() async {
    guard let client = session.client else { failed = true; return }
    if check == nil { failed = false }
    do throws(DuskError) {
      check = try await client.serverUpdate()
      failed = false
    } catch {
      failed = true
    }
  }

  private func apply() {
    guard let client = session.client else { return }
    Haptics.play(.selection)
    updating = true
    Task {
      do throws(DuskError) {
        try await client.applyServerUpdate()
      } catch {
        updating = false
        failed = true
      }
    }
  }
}

/// What's new: the release notes for the phone and the server, newest first. Read from dusk.bot, or from the place
/// when dusk.bot can't be reached.
struct WhatsNewPane: View {
  static let changelogURL = URL(string: "https://dusk.bot/releases/changelog.json")!

  @Environment(DuskSession.self) private var session
  @Environment(\.openURL) private var openURL
  @State private var known = LastKnown<[ReleaseNotes]>("release-notes")
  @State private var showAll = false
  @Environment(\.dynamicTypeSize) private var typeSize

  private var itemLayout: AnyLayout {
    typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 6))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 10))
  }

  var body: some View {
    ProfileScroll {
      if let releases = known.value {
        if releases.isEmpty {
          ProfileGroup { ProfileNoteRow(text: "No release notes yet.") }
        }
        ForEach(showAll ? releases : Array(releases.prefix(3))) { release in
          ProfileGroup(label: label(release), footnote: release.date.flatMap(Self.date)) {
            ForEach(Array(release.items.enumerated()), id: \.offset) { _, item in
              itemLayout {
                Text(Self.kind(item.kind))
                  .font(DuskFont.geist(12, .medium, relativeTo: .caption))
                  .foregroundStyle(DuskColor.inkSecondary)
                  .fixedSize()
                  .padding(.horizontal, 7)
                  .padding(.vertical, 2)
                  .background(DuskColor.ink.opacity(0.06), in: .capsule)
                  .frame(minWidth: typeSize.isAccessibilitySize ? nil : 58, alignment: .leading)
                Text(item.text)
                  .font(DuskFont.geist(15, relativeTo: .subheadline))
                  .foregroundStyle(DuskColor.ink)
                  .fixedSize(horizontal: false, vertical: true)
              }
              .frame(maxWidth: .infinity, alignment: .leading)
              .profileRowPadding()
            }
          }
        }
        if !showAll && releases.count > 3 {
          ProfileGroup {
            ProfileActionRow(title: "Show older releases") { withAnimation(.easeOut(duration: 0.2)) { showAll = true } }
          }
        }
        ProfileGroup {
          ProfileLinkRow(title: "All releases") { openURL(URL(string: "https://github.com/DuskBotAI/duskbot/releases")!) }
        }
      } else if known.failed {
        ProfileGroup {
          ProfileNoteRow(text: "Couldn't load the release notes. Check your connection, then try again.")
          ProfileActionRow(title: "Try again") { Task { await load() } }
        }
      } else if known.waiting {
        ProfileGroup { ProgressView().frame(maxWidth: .infinity).profileRowPadding() }
      }
    }
    .profilePage("What's new")
    .onAppear { known.open(in: session) }
    .task { await load() }
  }

  private func label(_ release: ReleaseNotes) -> String {
    if let title = release.title, !title.isEmpty { return "\(release.version): \(title)" }
    return "Version \(release.version)"
  }

  static func kind(_ kind: String) -> String {
    switch kind {
    case "better": "Better"
    case "fixed": "Fixed"
    default: "New"
    }
  }

  static func date(_ text: String) -> String? {
    guard let date = try? Date(text, strategy: .iso8601.year().month().day()) else { return nil }
    return date.formatted(date: .long, time: .omitted)
  }

  private func load() async {
    await known.load { () async throws(DuskError) -> [ReleaseNotes]? in
      if let direct = try? await Self.readDirect() { return ReleaseNotes.parse(direct) }
      guard let client = session.client else { throw .network(code: -1, description: "not connected") }
      return ReleaseNotes.parse(try await client.changelog())
    }
  }

  private static func readDirect() async throws -> JSONObject {
    var request = URLRequest(url: changelogURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    let (data, response) = try await URLSession.shared.data(for: request)
    guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
    return try JSONDecoder().decode(JSONObject.self, from: data)
  }
}
