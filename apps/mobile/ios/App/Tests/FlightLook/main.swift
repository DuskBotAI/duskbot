// Run by apps/mobile/ios/flight-look.node-test.mjs, which builds it with the app's FlightLook.swift.
import CoreGraphics

var failures = 0
func check(_ ok: Bool, _ what: String) {
    if !ok { failures += 1; print("FAIL: \(what)") }
}

typealias Look = FlightLook<String, String>
let nova = Look(ground: "blue", ink: "white", pad: "bubble pad", radius: 18)

let first = Look.seeded(nil, ground: "red", ink: "white", pad: "page pad", radius: 18)
check(first?.ground == "red" && first?.pad == "page pad", "a first send takes the Send button's colours and the page's padding")

let switched = Look.seeded(nova, ground: "red", ink: "black", pad: "page pad", radius: 18)
check(switched?.ground == "red", "a send in another chat starts on that chat's colour, not the last bubble's")
check(switched?.ink == "black", "and that chat's ink")
check(switched?.pad == "bubble pad" && switched?.radius == 18, "it keeps the padding and corners the last bubble measured")

let unpainted = Look.seeded(nova, ground: nil, ink: nil, pad: "page pad", radius: 18)
check(unpainted?.ground == "blue", "with no Send paint to read, the last bubble's look stands")
check(Look.seeded(nil, ground: nil, ink: "white", pad: "page pad", radius: 18) == nil, "nothing to start from gives no look")

print(failures == 0 ? "ok" : "\(failures) failed")
