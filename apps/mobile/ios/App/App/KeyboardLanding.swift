import CoreGraphics

/// What a stopped keyboard move leaves of the chat's lift. The band over the status bar and the page's frozen safe area
/// belong to the lift, so they go once the page is back down, even when the keyboard stopped short of the screen's edge
/// (a larger screen's keyboard can rest as a bar); the composer's ride lasts until the keyboard is gone.
struct KeyboardLanding: Equatable {
    let pageLands: Bool
    let rideEnds: Bool

    init(height: CGFloat, lift: CGFloat, safeBottom: CGFloat) {
        pageLands = lift <= 0
        rideEnds = height <= safeBottom
    }
}
