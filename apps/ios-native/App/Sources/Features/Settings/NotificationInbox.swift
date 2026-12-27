import DuskKit
import SwiftUI

/// The notification inbox: what bots asked for and finished, by day, newest first. A row opens its thread.
struct NotificationInboxPage: View {
  @Environment(DuskSession.self) private var session
  @Environment(Navigator.self) private var navigator
  @State private var problem: String?
  @Environment(\.dynamicTypeSize) private var typeSize

  private var inbox: NotificationInbox { session.inbox }

  private var titleLayout: AnyLayout {
    typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 8))
  }
  private var push: PushCenter { .shared }

  var body: some View {
    ProfileScroll {
      ProfileProblem(text: problem)
      switch inbox.state {
      case .idle: EmptyView()
      case .loading:
        ProfileGroup {
          ProgressView().frame(maxWidth: .infinity).profileRowPadding()
        }
        .accessibilityLabel("Loading notifications")
      case .failed:
        ProfileGroup {
          VStack(alignment: .leading, spacing: 10) {
            ProfileRowTitle(title: "Notifications didn't load", hint: "Your computer didn't answer. Check it's online, then try again.")
            Button("Try again") { Task { await inbox.load(from: session) } }
              .font(DuskFont.geist(15, .semibold))
              .foregroundStyle(DuskColor.ink)
              .padding(.horizontal, 16)
              .frame(minHeight: DuskMetric.touch)
              .background(DuskColor.ink.opacity(0.06), in: .capsule)
              .buttonStyle(PressStyle())
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          .profileRowPadding()
        }
      case .loaded:
        if inbox.entries.isEmpty {
          ProfileGroup {
            ProfileRowTitle(title: "You're all caught up", hint: "Approvals, questions and finished work show up here.")
              .frame(maxWidth: .infinity, alignment: .leading)
              .profileRowPadding()
          }
        } else {
          ForEach(days, id: \.title) { day in
            ProfileGroup(label: day.title) {
              ForEach(day.entries) { entry in row(entry) }
            }
          }
        }
      }
      ProfileGroup {
        NavigationLink { NotificationsPane() } label: {
          HStack(spacing: 12) {
            titleLayout {
              ProfileRowTitle(title: "Notification settings")
                .frame(maxWidth: .infinity, alignment: .leading)
              Text(pushOn ? "On" : "Off")
                .font(DuskFont.geist(16, relativeTo: .body))
                .foregroundStyle(DuskColor.inkSecondary)
            }
            Image(systemName: "chevron.right")
              .font(.system(size: 13, weight: .semibold))
              .foregroundStyle(DuskColor.inkTertiary)
          }
          .profileRowPadding()
        }
        .buttonStyle(ProfileRowPress())
      }
    }
    .profilePage("Notifications")
    .animation(.easeOut(duration: 0.2), value: problem)
    .toolbar {
      if inbox.unreadCount > 0 {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Mark all read") {
            Haptics.play(.selection)
            problem = nil
            Task {
              do throws(DuskError) { try await inbox.readAll() } catch {
                Haptics.play(.error)
                problem = "Notifications could not be marked as read. Try again."
              }
            }
          }
        }
      }
    }
    .refreshable { await inbox.load(from: session) }
    .refreshes(with: session) { await inbox.load(from: session) }
  }

  private var pushOn: Bool {
    [.authorized, .provisional, .ephemeral].contains(push.authorization)
  }

  private func row(_ entry: WireNotification) -> some View {
    Button { open(entry) } label: {
      HStack(alignment: .top, spacing: 10) {
        Circle()
          .fill(entry.read ? .clear : DuskColor.unread)
          .frame(width: 8, height: 8)
          .padding(.top, 7)
          .accessibilityHidden(true)
        VStack(alignment: .leading, spacing: 2) {
          titleLayout {
            Text(entry.title.isEmpty ? (entry.botName ?? "Notification") : entry.title)
              .font(DuskFont.geist(16, entry.read ? .medium : .semibold))
              .foregroundStyle(DuskColor.ink)
              .lineLimit(2)
              .frame(maxWidth: .infinity, alignment: .leading)
            Text(ListTime.string(entry.at))
              .font(DuskFont.geist(13, relativeTo: .footnote))
              .monospacedDigit()
              .foregroundStyle(DuskColor.inkTertiary)
              .fixedSize()
          }
          if !entry.body.isEmpty {
            Text(entry.body)
              .font(DuskFont.geist(14, relativeTo: .subheadline))
              .foregroundStyle(DuskColor.inkSecondary)
              .lineLimit(2)
              .multilineTextAlignment(.leading)
          }
        }
      }
      .padding(.leading, -2)
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
    .accessibilityElement(children: .combine)
    .accessibilityLabel(entry.read ? entry.title : "Unread: \(entry.title)")
  }

  private func open(_ entry: WireNotification) {
    problem = nil
    Task {
      do throws(DuskError) { try await inbox.read([entry.id]) } catch {
        Haptics.play(.error)
        problem = "Notifications could not be marked as read. Try again."
      }
    }
    guard let botId = entry.botId, session.home.bot(botId) != nil else {
      problem = "This conversation is no longer available. Open another notification."
      return
    }
    navigator.showSettings = false
    let thread = entry.threadId
    TopPresenter.whenSettled { navigator.openChat(botId, threadId: thread) }
  }

  private var days: [(title: String, entries: [WireNotification])] {
    let calendar = Calendar.current
    var today: [WireNotification] = [], yesterday: [WireNotification] = [], earlier: [WireNotification] = []
    for entry in inbox.entries.sorted(by: { $0.at > $1.at }) {
      let date = Date(timeIntervalSince1970: Double(entry.at) / 1000)
      if calendar.isDateInToday(date) { today.append(entry) } else if calendar.isDateInYesterday(date) { yesterday.append(entry) } else { earlier.append(entry) }
    }
    return [("Today", today), ("Yesterday", yesterday), ("Earlier", earlier)].filter { !$0.1.isEmpty }
  }
}
