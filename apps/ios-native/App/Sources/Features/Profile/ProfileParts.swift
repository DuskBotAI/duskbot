import DuskKit
import SwiftUI

/// A group of profile rows: white segments 2pt apart on the grey page, 16pt corners on the ends and 4pt between, with an
/// optional label above and a footnote below.
struct ProfileGroup<Content: View>: View {
  var label: String?
  var footnote: String?
  @ViewBuilder var content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      if let label {
        Text(label)
          .font(DuskFont.geist(14, .semibold, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.ink.opacity(0.6))
          .padding(.horizontal, 16)
          .accessibilityAddTraits(.isHeader)
      }
      Group(subviews: content) { rows in
        VStack(spacing: 2) {
          ForEach(rows.indices, id: \.self) { index in
            rows[index]
              .background(ProfileRowShape(first: index == 0, last: index == rows.count - 1).fill(DuskColor.profileRow))
              .clipShape(ProfileRowShape(first: index == 0, last: index == rows.count - 1))
          }
        }
      }
      if let footnote {
        Text(footnote)
          .font(DuskFont.geist(14, relativeTo: .footnote))
          .foregroundStyle(DuskColor.ink.opacity(0.64))
          .padding(.horizontal, 16)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
  }
}

nonisolated struct ProfileRowShape: Shape {
  let first: Bool
  let last: Bool

  func path(in rect: CGRect) -> Path {
    let big: CGFloat = 16, small: CGFloat = 4
    return UnevenRoundedRectangle(topLeadingRadius: first ? big : small, bottomLeadingRadius: last ? big : small,
                                  bottomTrailingRadius: last ? big : small, topTrailingRadius: first ? big : small,
                                  style: .continuous).path(in: rect)
  }
}

extension DuskColor {
  static let profileRow = DuskColor.dynamic(0xFFFFFF, 0x262626)
  static let profilePage = DuskColor.dynamic(0xF2F2F3, 0x141414)
  /// An on switch: ink in light; in dark the ink is near-white like the knob, so the track takes the success green the
  /// Settings list's switches use there.
  static let switchOn = DuskColor.dynamic(0x1C1C1C, 0x00BA69)
}

/// A row that opens a page or a choice: title, grey value, chevron.
struct ProfileNavRow: View {
  let title: String
  var value: String?
  var hint: String?
  /// The AI whose logo stands before the value.
  var engine: EngineInstance?
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      ViewThatFits(in: .horizontal) {
        HStack(spacing: 12) {
          ProfileRowTitle(title: title, hint: hint)
          Spacer(minLength: 8)
          HStack(spacing: 8) {
            logo
            valueText?.lineLimit(1)
          }
          chevron
        }
        HStack(spacing: 12) {
          VStack(alignment: .leading, spacing: 2) {
            ProfileRowTitle(title: title, hint: hint)
            HStack(spacing: 8) {
              logo
              valueText
            }
          }
          Spacer(minLength: 8)
          chevron
        }
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
    .accessibilityElement(children: .combine)
  }

  @ViewBuilder private var logo: some View {
    if let engine { EngineLogo(instance: engine, size: 16) }
  }

  private var valueText: Text? {
    value.map { Text($0).font(DuskFont.geist(16, relativeTo: .body)).foregroundStyle(DuskColor.inkSecondary) }
  }

  private var chevron: some View {
    Image(systemName: "chevron.right")
      .font(.system(size: 13, weight: .semibold))
      .foregroundStyle(DuskColor.inkTertiary)
  }
}

/// A row with a switch.
struct ProfileSwitchRow: View {
  let title: String
  var hint: String?
  @Binding var isOn: Bool
  var disabled = false

  var body: some View {
    Toggle(isOn: Binding(get: { isOn }, set: { on in
      Haptics.play(.selection)
      isOn = on
    })) { ProfileRowTitle(title: title, hint: hint) }
      .tint(DuskColor.switchOn)
      .disabled(disabled)
      .profileRowPadding()
  }
}

/// A row that only shows a fact: title and grey value.
struct ProfileValueRow: View {
  let title: String
  var hint: String?
  let value: String

  var body: some View {
    ViewThatFits(in: .horizontal) {
      HStack(spacing: 12) {
        ProfileRowTitle(title: title, hint: hint)
        Spacer(minLength: 8)
        valueText.lineLimit(1)
      }
      VStack(alignment: .leading, spacing: 2) {
        ProfileRowTitle(title: title, hint: hint)
        valueText
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .profileRowPadding()
    .accessibilityElement(children: .combine)
  }

  private var valueText: some View {
    Text(value)
      .font(DuskFont.geist(16, relativeTo: .body))
      .foregroundStyle(DuskColor.inkSecondary)
  }
}

/// A row that opens a page outside the app, marked with an outward arrow.
struct ProfileLinkRow: View {
  let title: String
  var hint: String?
  var busy = false
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 12) {
        ProfileRowTitle(title: title, hint: hint)
        Spacer(minLength: 8)
        if busy {
          ProgressView()
        } else {
          Image(systemName: "arrow.up.right")
            .font(.system(size: 13, weight: .semibold))
            .foregroundStyle(DuskColor.inkTertiary)
        }
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
    .disabled(busy)
    .accessibilityHint("Opens outside the app")
  }
}

/// A row that does something at once; red when it removes.
struct ProfileActionRow: View {
  let title: String
  var role: ButtonRole?
  var busy = false
  let action: () -> Void

  var body: some View {
    Button(role: role, action: action) {
      HStack {
        Text(title)
          .font(DuskFont.geist(16, .medium))
          .foregroundStyle(role == .destructive ? DuskColor.danger : DuskColor.ink)
        Spacer()
        if busy { ProgressView() }
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
    .disabled(busy)
  }
}

/// A row of plain text: a note, an empty state or a problem.
struct ProfileNoteRow: View {
  let text: String
  var tone: Color = DuskColor.inkSecondary

  var body: some View {
    Text(text)
      .font(DuskFont.geist(15, relativeTo: .subheadline))
      .foregroundStyle(tone)
      .frame(maxWidth: .infinity, alignment: .leading)
      .fixedSize(horizontal: false, vertical: true)
      .profileRowPadding()
  }
}

/// A choice in a list of choices, ticked when chosen.
struct ProfileChoiceRow: View {
  let title: String
  var hint: String?
  /// The AI whose logo leads the row.
  var engine: EngineInstance?
  let selected: Bool
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack {
        if let engine { EngineLogo(instance: engine, size: 20).padding(.trailing, 4) }
        ProfileRowTitle(title: title, hint: hint)
        Spacer()
        if selected {
          Image(systemName: "checkmark")
            .font(.system(size: 16, weight: .semibold))
            .foregroundStyle(DuskColor.ink)
        }
      }
      .profileRowPadding()
    }
    .buttonStyle(ProfileRowPress())
    .accessibilityAddTraits(selected ? .isSelected : [])
  }
}

/// The first wait of a group: an empty row that holds its place, with a spinner once the wait is worth showing.
struct ProfileWaitRow: View {
  let waiting: Bool

  var body: some View {
    ProgressView()
      .opacity(waiting ? 1 : 0)
      .frame(maxWidth: .infinity)
      .profileRowPadding()
      .accessibilityLabel("Loading")
      .accessibilityHidden(!waiting)
  }
}

struct ProfileRowTitle: View {
  let title: String
  var hint: String?

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(title)
        .font(DuskFont.geist(16, .medium))
        .foregroundStyle(DuskColor.ink)
        .multilineTextAlignment(.leading)
      if let hint {
        Text(hint)
          .font(DuskFont.geist(14, relativeTo: .subheadline))
          .foregroundStyle(DuskColor.inkSecondary)
          .multilineTextAlignment(.leading)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
  }
}

/// A pressed row darkens a little, as the old panel's did.
struct ProfileRowPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .contentShape(.rect)
      .background(DuskColor.ink.opacity(configuration.isPressed ? 0.04 : 0))
  }
}

extension View {
  func profileRowPadding() -> some View {
    padding(.horizontal, 16)
      .padding(.vertical, 12)
      .frame(minHeight: 52)
  }

  /// Reads the place when the screen shows, and again when the place comes back.
  func refreshes(with session: DuskSession, _ read: @escaping () async -> Void) -> some View {
    task(id: session.phase == .connected) { await read() }
  }

  /// A pushed profile page: the grey page with its groups 22pt apart.
  func profilePage(_ title: String) -> some View {
    background(DuskColor.profilePage.ignoresSafeArea())
      .columnGround(DuskColor.profilePage)
      .navigationTitle(title)
      .navigationBarTitleDisplayMode(.inline)
  }
}

/// The scroll of groups every profile page uses.
struct ProfileScroll<Content: View>: View {
  @ViewBuilder var content: Content

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 22) { content }
        .padding(.horizontal, 16)
        .padding(.top, 12)
        .padding(.bottom, 32)
        .readableColumn()
    }
    .scrollDismissesKeyboard(.interactively)
    .scrollEdgeEffectStyle(.soft, for: .top)
  }
}

/// A short line under a failed save: title-free, one plain sentence.
struct ProfileProblem: View {
  let text: String?

  var body: some View {
    if let text {
      Label(text, systemImage: "exclamationmark.circle")
        .font(DuskFont.geist(14, relativeTo: .footnote))
        .foregroundStyle(DuskColor.danger)
        .padding(.horizontal, 16)
        .transition(.opacity)
    }
  }
}
