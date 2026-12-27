import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/// A call or a long turn on the Lock Screen and in the Dynamic Island: the bot's swatch and name, what is happening in
/// words, and the time since it started. A call also has Mute and End.
struct BotActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: DuskActivityAttributes.self) { context in
      ActivityLockScreen(attributes: context.attributes, state: context.state)
        .activityBackgroundTint(SystemLook.ground)
        .activitySystemActionForegroundColor(SystemLook.ink)
        .widgetURL(context.attributes.chatURL)
    } dynamicIsland: { context in
      let attributes = context.attributes
      let state = context.state
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          SystemSwatch(initial: attributes.initial, color: attributes.color, mascot: attributes.mascot, face: attributes.face, size: 40)
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.center) {
          VStack(alignment: .leading, spacing: 2) {
            Text(attributes.botName)
              .font(.system(size: 16, weight: .medium))
              .foregroundStyle(.white)
              .lineLimit(1)
            Text(state.status)
              .font(.system(size: 14))
              .foregroundStyle(.white.opacity(0.66))
              .lineLimit(1)
              .contentTransition(.opacity)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Elapsed(state: state, ink: .white.opacity(0.66))
            .frame(maxWidth: 56, alignment: .trailing)
            .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.bottom) {
          if attributes.kind == .call && !state.ended {
            CallKeys(state: state, dark: true)
              .padding(.top, 6)
          }
        }
      } compactLeading: {
        SystemSwatch(initial: attributes.initial, color: attributes.color, mascot: attributes.mascot, face: attributes.face, size: 22)
      } compactTrailing: {
        Elapsed(state: state, ink: .white)
          .frame(maxWidth: 44)
      } minimal: {
        SystemSwatch(initial: attributes.initial, color: attributes.color, mascot: attributes.mascot, face: attributes.face, size: 22)
      }
      .widgetURL(attributes.chatURL)
      .keylineTint(SystemLook.identity(attributes.color))
    }
  }
}

private struct ActivityLockScreen: View {
  let attributes: DuskActivityAttributes
  let state: DuskActivityAttributes.ContentState

  var body: some View {
    VStack(spacing: 14) {
      HStack(spacing: 12) {
        SystemSwatch(initial: attributes.initial, color: attributes.color, mascot: attributes.mascot, face: attributes.face, size: 40)
        VStack(alignment: .leading, spacing: 2) {
          Text(attributes.botName)
            .font(.system(size: 16, weight: .medium))
            .foregroundStyle(SystemLook.ink)
            .lineLimit(1)
          Text(state.status)
            .font(.system(size: 14))
            .foregroundStyle(SystemLook.inkSecondary)
            .lineLimit(1)
        }
        Spacer(minLength: 8)
        Elapsed(state: state, ink: SystemLook.inkSecondary)
          .frame(maxWidth: 64, alignment: .trailing)
      }
      if attributes.kind == .call && !state.ended {
        CallKeys(state: state, dark: false)
      }
    }
    .padding(16)
  }
}

/// The clock since the start, or a mark once it ended.
private struct Elapsed: View {
  let state: DuskActivityAttributes.ContentState
  let ink: Color

  var body: some View {
    Group {
      if state.ended {
        Image(systemName: "checkmark")
          .accessibilityLabel(state.status)
      } else {
        Text(timerInterval: state.started...Date.distantFuture, countsDown: false)
          .monospacedDigit()
          .multilineTextAlignment(.trailing)
      }
    }
    .font(.system(size: 14, weight: .medium))
    .foregroundStyle(ink)
  }
}

/// Mute and End, each a Live Activity intent that runs in the app without opening it.
private struct CallKeys: View {
  let state: DuskActivityAttributes.ContentState
  let dark: Bool

  var body: some View {
    HStack(spacing: 8) {
      Button(intent: MuteCallIntent()) {
        Label(state.muted ? "Unmute" : "Mute", systemImage: state.muted ? "mic.slash.fill" : "mic.fill")
          .font(.system(size: 14, weight: .medium))
          .foregroundStyle(dark ? Color.white : SystemLook.ink)
          .frame(maxWidth: .infinity, minHeight: 40)
          .background(dark ? Color.white.opacity(0.14) : SystemLook.card, in: .capsule)
      }
      .buttonStyle(.plain)
      Button(intent: EndCallIntent()) {
        Label("End", systemImage: "phone.down.fill")
          .font(.system(size: 14, weight: .medium))
          .foregroundStyle(SystemLook.onFill)
          .frame(maxWidth: .infinity, minHeight: 40)
          .background(SystemLook.dangerFill, in: .capsule)
      }
      .buttonStyle(.plain)
    }
  }
}
