import DuskKit
import SwiftUI

/// A bot's face on home: its own mascot in its colour, at rest, drawn straight on the ground. While it works the mascot
/// acts out thinking instead.
struct BotSwatch: View {
  let bot: WireBot
  var size: CGFloat = DuskMetric.avatar
  var working = false

  var body: some View {
    let look = ChatBotLook(bot: bot)
    Group {
      if working {
        WorkingMascotView(body: look.body, color: look.ink, eyes: look.eyes, mood: .thinking, size: size, seed: bot.id)
      } else {
        ChatAvatar(look: look, size: size)
      }
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }
}

/// A row's time: the clock today, "Yesterday", the weekday this week, else the date (`time.ts` listTime).
enum ListTime {
  static func string(_ at: EpochMillis, now: Date = .now) -> String {
    guard at > 0 else { return "" }
    let date = Date(timeIntervalSince1970: Double(at) / 1000)
    let calendar = Calendar.current
    let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: date), to: calendar.startOfDay(for: now)).day ?? 0
    if days <= 0 { return date.formatted(date: .omitted, time: .shortened) }
    if days == 1 { return "Yesterday" }
    if days < 7 { return date.formatted(.dateTime.weekday(.wide)) }
    let sameYear = calendar.component(.year, from: date) == calendar.component(.year, from: now)
    return sameYear ? date.formatted(.dateTime.month(.abbreviated).day()) : date.formatted(.dateTime.month(.abbreviated).day().year())
  }
}

/// One chat in the list: swatch, name, time, unread dot, then the last line or what the bot is doing.
struct HomeRow: View {
  let bot: WireBot
  let preview: String
  let at: EpochMillis
  var selected = false
  @Environment(\.chatZoom) private var zoom
  @Environment(\.dynamicTypeSize) private var typeSize

  /// Name and time share a line until accessibility sizes, where the time moves under the name.
  private var header: AnyLayout {
    typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 8))
  }

  var body: some View {
    HStack(spacing: 14) {
      BotSwatch(bot: bot, size: 44, working: bot.busy)
        .chatZoomSource(bot.id, in: zoom)
      VStack(alignment: .leading, spacing: 2) {
        header {
          Text(bot.name)
            .font(bot.unread ? DuskFont.geist(16, .semibold) : DuskFont.rowName)
            .foregroundStyle(DuskColor.ink)
            .lineLimit(typeSize.isAccessibilitySize ? 2 : 1)
            .frame(maxWidth: .infinity, alignment: .leading)
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            if at > 0 {
              Text(ListTime.string(at))
                .font(bot.unread ? DuskFont.geist(13, .medium, relativeTo: .footnote) : DuskFont.rowTime)
                .monospacedDigit()
                .lineLimit(1)
                .foregroundStyle(bot.unread ? DuskColor.ink : DuskColor.inkTertiary)
            }
            if bot.unread {
              Circle().fill(DuskColor.ink).frame(width: 10, height: 10)
            }
          }
        }
        ZStack(alignment: .leading) {
          Text(preview)
            .font(DuskFont.rowPreview)
            .foregroundStyle(bot.unread || bot.busy ? DuskColor.ink : DuskColor.inkTertiary)
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
            .id(preview)
            .transition(.previewSwap)
        }
        .animation(DuskMotion.outB(0.22), value: preview)
      }
    }
    .padding(12)
    .frame(minHeight: DuskMetric.rowMinHeight)
    .background(selected ? DuskColor.rowPressed : .clear, in: .rect(cornerRadius: 18))
    .contentShape(.rect(cornerRadius: 18))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel([bot.unread ? "\(bot.name), unread" : bot.name, ListTime.string(at), preview].filter { !$0.isEmpty }.joined(separator: ", "))
    .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
  }
}

/// A pinned bot: a big swatch with its name under it.
struct PinnedTile: View {
  let bot: WireBot
  @Environment(\.chatZoom) private var zoom
  @Environment(Navigator.self) private var navigator

  /// Its chat is open beside the list.
  private var selected: Bool { navigator.isSplit && navigator.selectedBotId == bot.id }

  var body: some View {
    VStack(spacing: 8) {
      BotSwatch(bot: bot, size: 64, working: bot.busy)
        .overlay(alignment: .topTrailing) {
          if bot.unread {
            Circle()
              .fill(DuskColor.ink)
              .frame(width: 12, height: 12)
              .padding(3)
              .background(DuskColor.app, in: .circle)
              .offset(x: 1, y: -1)
          }
        }
        .chatZoomSource(bot.id, in: zoom)
      Text(bot.name)
        .font(DuskFont.geist(13, bot.unread ? .semibold : .medium, relativeTo: .footnote))
        .foregroundStyle(bot.unread ? DuskColor.ink : DuskColor.inkSecondary)
        .multilineTextAlignment(.center)
        .lineLimit(2)
        .frame(width: 84)
    }
    .frame(width: 84)
    .background {
      RoundedRectangle(cornerRadius: 18, style: .continuous)
        .fill(selected ? DuskColor.rowPressed : .clear)
        .padding(.horizontal, -8)
        .padding(.vertical, -6)
    }
    .contentShape(.rect)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(bot.unread ? "\(bot.name), unread" : bot.name)
    .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
  }
}

/// Rows don't scale: a tonal ground answers the press and clears over 220ms.
struct RowPressStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .background(configuration.isPressed ? DuskColor.rowPressed : .clear, in: .rect(cornerRadius: 18))
      .animation(configuration.isPressed ? nil : DuskMotion.rowHighlightOut, value: configuration.isPressed)
  }
}

/// Solid controls sink to 0.96 and come back on a near-critical spring.
struct PressStyle: ButtonStyle {
  var scale: CGFloat = 0.96

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? scale : 1)
      .animation(configuration.isPressed ? DuskMotion.pressIn : DuskMotion.pressRelease, value: configuration.isPressed)
  }
}

/// A folder's header: its name, a chevron that turns when it folds, and its unread count while folded.
struct FolderHeader: View {
  let folder: HomeFolder
  let collapsed: Bool
  let toggle: () -> Void

  var body: some View {
    Button(action: toggle) {
      HStack(spacing: 6) {
        Text(folder.name)
          .font(DuskFont.geist(13, relativeTo: .footnote))
          .foregroundStyle(DuskColor.inkTertiary)
          .lineLimit(1)
        Image(systemName: "chevron.down")
          .font(.system(size: 12, weight: .semibold))
          .foregroundStyle(DuskColor.inkTertiary)
          .rotationEffect(.degrees(collapsed ? -90 : 0))
        Spacer(minLength: 8)
        if collapsed && folder.unread > 0 {
          Text("\(folder.unread) unread")
            .font(DuskFont.geist(12, .medium, relativeTo: .caption))
            .foregroundStyle(DuskColor.app)
            .padding(.horizontal, 8)
            .frame(height: 20)
            .background(DuskColor.ink, in: .capsule)
            .transition(.opacity)
        }
      }
      .padding(.horizontal, 12)
      .frame(minHeight: DuskMetric.touch)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityLabel(folder.name)
    .accessibilityValue(collapsed ? (folder.unread > 0 ? "Folded, \(folder.unread) unread" : "Folded") : "Open")
    .accessibilityHint(collapsed ? "Shows the chats in this folder" : "Hides the chats in this folder")
  }
}

/// A plain list heading, in reorder mode.
struct HomeHeading: View {
  let title: String

  var body: some View {
    Text(title)
      .font(DuskFont.geist(15, relativeTo: .subheadline))
      .foregroundStyle(DuskColor.inkSecondary)
      .padding(.horizontal, 12)
      .frame(maxWidth: .infinity, minHeight: DuskMetric.touch, alignment: .leading)
      .accessibilityAddTraits(.isHeader)
  }
}

private extension AnyTransition {
  /// The old line is gone before the new one fades in, so two lines never draw over each other.
  static var previewSwap: AnyTransition {
    .asymmetric(
      insertion: .opacity.animation(DuskMotion.outB(0.16).delay(0.1)),
      removal: .opacity.animation(.easeOut(duration: 0.1))
    )
  }
}

/// A room on Home: its first members' faces overlapped, its name, and its newest message.
struct RoomRow: View {
  let group: WireGroup
  let bots: [WireBot]
  var selected = false

  var body: some View {
    let members = group.memberIds.compactMap { id in bots.first { $0.id == id } }
    HStack(spacing: 14) {
      ZStack {
        ForEach(Array(members.prefix(2).enumerated()), id: \.element.id) { index, bot in
          ChatAvatar(look: ChatBotLook(bot: bot), size: 30)
            .offset(x: index == 0 ? -7 : 7, y: index == 0 ? -7 : 7)
        }
      }
      .frame(width: 44, height: 44)
      .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 2) {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
          Text(group.name.isEmpty ? "Room" : group.name)
            .font(group.unread ? DuskFont.geist(16, .semibold) : DuskFont.rowName)
            .foregroundStyle(DuskColor.ink)
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
          if group.unread {
            Circle().fill(DuskColor.ink).frame(width: 10, height: 10).accessibilityLabel("Unread")
          }
        }
        Text(preview(members))
          .font(DuskFont.rowPreview)
          .foregroundStyle(group.unread || group.working ? DuskColor.ink : DuskColor.inkTertiary)
          .lineLimit(1)
      }
    }
    .padding(12)
    .background(selected ? DuskColor.rowPressed : .clear, in: .rect(cornerRadius: 18))
    .contentShape(.rect)
    .accessibilityAddTraits(selected ? .isSelected : [])
  }

  private func preview(_ members: [WireBot]) -> String {
    if group.working { return "Answering…" }
    if let last = group.messages?.last, let text = last.text, !text.isEmpty {
      return ChatAttachmentTags.strip(text).replacingOccurrences(of: "\n", with: " ")
    }
    return members.map(\.name).joined(separator: ", ")
  }
}
