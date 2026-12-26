import DuskKit
import SwiftUI

/// What each AI has left, for the place open now.
struct AIUsagePane: View {
  var body: some View {
    ProfileScroll { AIUsageGroup() }
      .profilePage("AI usage")
  }
}

/// How much of each AI's limits is used, for the place open now (`/api/plan-usage`). It names no plan and sells nothing.
struct AIUsageGroup: View {
  @Environment(DuskSession.self) private var session
  @State private var usage: [ProviderUsage]?
  @State private var failed = false

  var body: some View {
    ProfileGroup(footnote: footnote) {
      if let usage {
        if usage.isEmpty {
          ProfileNoteRow(text: "No AI is connected here yet.")
        }
        ForEach(usage) { provider in providerRow(provider) }
      } else if failed {
        ProfileNoteRow(text: "Your computer didn't answer in time. Check it's online, then try again.")
        ProfileActionRow(title: "Try again") { Task { await load(refresh: true) } }
      } else {
        ProgressView().frame(maxWidth: .infinity).profileRowPadding()
      }
    }
    .task { await load(refresh: false) }
  }

  private var footnote: String? {
    guard let name = session.place?.label else { return nil }
    return "What the AIs signed in on \(name) have left. Limits reset on their own."
  }

  private func load(refresh: Bool) async {
    guard let client = session.client else { failed = true; return }
    do throws(DuskError) {
      usage = try await client.planUsage(refresh: refresh)
      failed = false
    } catch {
      failed = usage == nil
    }
  }

  private func providerRow(_ provider: ProviderUsage) -> some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack(alignment: .firstTextBaseline) {
        // the place calls one of them "ChatGPT plan"
        Text(provider.name.replacing(/(?i)\s+plan$/, with: ""))
          .font(DuskFont.geist(16, .medium))
          .foregroundStyle(DuskColor.ink)
        Spacer(minLength: 8)
      }
      if !provider.ok || provider.windows.isEmpty {
        Text(provider.ok ? "It doesn't share its limits." : (provider.error.map { "Couldn't read its limits: \($0)." } ?? "Couldn't read its limits."))
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
          .fixedSize(horizontal: false, vertical: true)
      } else {
        ForEach(provider.windows, id: \.label) { window in UsageMeter(window: window) }
      }
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 14)
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

/// One limit window: its name, a fill level in a full-width track, and when it resets.
private struct UsageMeter: View {
  let window: ProviderUsage.Window

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(alignment: .firstTextBaseline) {
        Text(window.label)
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkSecondary)
        Spacer(minLength: 8)
        Text("\(Int(window.usedPercent.rounded()))% used")
          .font(DuskFont.geist(14, .medium, relativeTo: .footnote))
          .monospacedDigit()
          .foregroundStyle(nearlyOut ? DuskColor.danger : DuskColor.ink)
      }
      GeometryReader { proxy in
        ZStack(alignment: .leading) {
          Capsule().fill(DuskColor.ink.opacity(0.08))
          Capsule().fill(nearlyOut ? DuskColor.danger : DuskColor.ink)
            .frame(width: max(6, proxy.size.width * window.usedPercent / 100))
        }
      }
      .frame(height: 6)
      if let reset = window.resetsAt, reset > .now {
        Text("Resets \(reset.formatted(.relative(presentation: .named)))")
          .font(DuskFont.geist(13, relativeTo: .caption))
          .foregroundStyle(DuskColor.inkTertiary)
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(window.label)
    .accessibilityValue("\(Int(window.usedPercent.rounded())) percent used")
  }

  private var nearlyOut: Bool { window.usedPercent >= 90 }
}
