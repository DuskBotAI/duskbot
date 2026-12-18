import DuskKit
import SwiftUI

/// The account's plan, its clouds and what each AI has left. Changing or cancelling the plan happens on the website,
/// opened signed in; the app sells nothing itself.
struct PlanPane: View {
  @Environment(DuskSession.self) private var session
  @Environment(\.openURL) private var openURL
  @State private var loadFailed = false
  @State private var opening: AccountWebPage?
  @State private var problem: String?

  private var account: AccountStore { session.account }

  var body: some View {
    ProfileScroll {
      if let plan = account.plan {
        planGroup(plan)
        if !plan.clouds.isEmpty { cloudsGroup(plan) }
      } else if loadFailed {
        ProfileGroup {
          ProfileNoteRow(text: "Couldn't load your plan. Check your connection, then try again.")
          ProfileActionRow(title: "Try again") { Task { await load() } }
        }
      } else {
        ProfileGroup { ProgressView().frame(maxWidth: .infinity).profileRowPadding() }
      }
      manageGroup
      ProfileProblem(text: problem)
      if session.place != nil { AIUsageGroup() }
    }
    .profilePage("Plan and billing")
    .task { await load() }
    .refreshable { await load() }
    .animation(.easeOut(duration: 0.2), value: problem)
  }

  private func load() async {
    do throws(AccountError) {
      try await account.loadPlan()
      loadFailed = false
    } catch {
      loadFailed = account.plan == nil
    }
  }

  @ViewBuilder private func planGroup(_ plan: AccountPlan) -> some View {
    ProfileGroup(label: "Your plan") {
      ProfileValueRow(title: "Plan", value: plan.name)
      if let end = plan.expiresAt {
        ProfileValueRow(title: plan.clouds.contains(where: \.trial) ? "Free trial until" : "Paid until", value: Self.day(end))
      }
      if let owing = plan.owing, let by = owing.paymentFixBy {
        ProfileNoteRow(text: "A payment for \(owing.name) didn't go through. Update your card by \(Self.day(by)) so it keeps running.", tone: DuskColor.danger)
      }
    }
  }

  @ViewBuilder private func cloudsGroup(_ plan: AccountPlan) -> some View {
    ProfileGroup(label: plan.clouds.count == 1 ? "Your dusk cloud" : "Your dusk clouds") {
      ForEach(plan.clouds) { cloud in
        ProfileValueRow(title: cloud.name, value: Self.cloudState(cloud))
      }
    }
  }

  private var manageGroup: some View {
    ProfileGroup(footnote: footnote) {
      if account.plan?.active == true {
        ProfileLinkRow(title: "Manage plan", hint: "Change it, update your card or see invoices", busy: opening == .billing) { open(.billing) }
        ProfileLinkRow(title: "Cancel plan", busy: opening == .plans) { open(.plans) }
      } else {
        ProfileLinkRow(title: "Plans and billing", busy: opening == .billing) { open(.billing) }
      }
      ProfileLinkRow(title: "Your account on dusk.bot", busy: opening == .account) { open(.account) }
    }
  }

  private var footnote: String {
    let who = account.profile.map { " signed in as \($0.email)" } ?? ""
    return "Plans are changed and cancelled on dusk.bot, which opens\(who). Cancelling keeps everything running until the paid time ends."
  }

  private func open(_ page: AccountWebPage) {
    guard opening == nil else { return }
    Haptics.play(.selection)
    opening = page
    problem = nil
    Task {
      defer { opening = nil }
      do throws(AccountError) {
        openURL(try await account.webPage(page == .plans ? .billing : page))
      } catch {
        problem = error == .signedOut ? "You're signed out. Sign in again to manage your plan." : "Couldn't open dusk.bot. Check your connection and try again."
      }
    }
  }

  static func day(_ millis: EpochMillis) -> String {
    Date(timeIntervalSince1970: Double(millis) / 1000).formatted(date: .long, time: .omitted)
  }

  static func cloudState(_ cloud: AccountCloud) -> String {
    if cloud.paymentFixBy != nil { return "Payment due" }
    if cloud.asleep { return "Asleep" }
    switch cloud.status {
    case "ready": return "Running"
    case "setting_up": return "Setting up"
    case "stopped": return "Stopped"
    case "ended": return "Ended"
    case "payment_problem": return "Payment due"
    default: return cloud.status.replacingOccurrences(of: "_", with: " ").capitalized
    }
  }
}

/// How much of each AI plan is used, for the place open now (`/api/plan-usage`).
struct AIUsageGroup: View {
  @Environment(DuskSession.self) private var session
  @State private var usage: [ProviderUsage]?
  @State private var failed = false

  var body: some View {
    ProfileGroup(label: "AI usage", footnote: footnote) {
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
        Text(provider.name)
          .font(DuskFont.geist(16, .medium))
          .foregroundStyle(DuskColor.ink)
        Spacer(minLength: 8)
        if let plan = provider.plan, !plan.isEmpty {
          Text(plan)
            .font(DuskFont.geist(15, relativeTo: .subheadline))
            .foregroundStyle(DuskColor.inkSecondary)
        }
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
