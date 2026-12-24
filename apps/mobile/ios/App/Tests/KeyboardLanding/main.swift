// Run by apps/mobile/ios/keyboard-landing.node-test.mjs, which builds it with the app's KeyboardLanding.swift.
import CoreGraphics

var failures = 0
func check(_ ok: Bool, _ what: String) {
    if !ok { failures += 1; print("FAIL: \(what)") }
}

let gone = KeyboardLanding(height: 0, lift: 0, safeBottom: 34)
check(gone.pageLands && gone.rideEnds, "a keyboard gone lands the page and ends the ride")
let bar = KeyboardLanding(height: 69, lift: 0, safeBottom: 34)
check(bar.pageLands, "a keyboard resting as a bar with the page back down drops the band and the frozen safe area")
check(!bar.rideEnds, "the composer still rides a keyboard that stays on screen")
let lifted = KeyboardLanding(height: 336, lift: 302, safeBottom: 34)
check(!lifted.pageLands && !lifted.rideEnds, "a lifted page keeps its band while the keyboard is up")
let shortChat = KeyboardLanding(height: 336, lift: 0, safeBottom: 34)
check(shortChat.pageLands && !shortChat.rideEnds, "a short chat the keyboard never lifted keeps riding with nothing to land")

print(failures == 0 ? "ok" : "\(failures) failed")
