import CoreGraphics

/// How a send's words are drawn before the page has said where their bubble rests: the bubble's ground and ink, its
/// padding and its corner radius.
struct FlightLook<Color, Insets> {
    var ground: Color
    var ink: Color
    var pad: Insets
    var radius: CGFloat

    /// The look a flight with no plan starts on. Colours come from the Send button the field shows now (the chat's own);
    /// the padding and corners the last bubble measured stand, or the page's defaults before there was one.
    static func seeded(_ last: FlightLook?, ground: Color?, ink: Color?, pad: Insets, radius: CGFloat) -> FlightLook? {
        guard let ground, let ink else { return last }
        return FlightLook(ground: ground, ink: ink, pad: last?.pad ?? pad, radius: last?.radius ?? radius)
    }
}
