import Foundation

extension WireBot {
  /// False when the bot's built-in browser is switched off.
  public var browserOn: Bool { raw["browser"]?.boolValue != false }

  /// Where the bot's computer runs (`auto`, `browser`, `vm`, `cloud`...) or `off`.
  public var computerPlace: String { raw["computer"]?.stringValue ?? "auto" }

  /// Whether the chat's computer key opens this bot's built-in browser (the web's `opensBrowserTakeoverDirectly`): the
  /// browser is on, the computer is not off, and it is not a screen of its own (a VM, or a dusk cloud's machine unless
  /// the bot is set to the browser). The phone has no remote desktop viewer, so those get no key.
  public func opensBrowser(cloudHome: Bool) -> Bool {
    guard browserOn else { return false }
    let place = computerPlace
    if place == "off" { return false }
    let ownScreen = place == "vm" || (cloudHome && place != "browser")
    return !ownScreen
  }
}
