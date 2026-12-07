import Foundation
import Testing
@testable import DuskKit

@Suite struct LinkConfirmationTests {
  @Test func `a pairing link names the place, its first direct host and a riding sign-in`() throws {
    let link = "https://dusk.bot/m/pair#m=\(PairingLinkTests.encoded)&a=QWERTYUI&ae=a%40b.c"
    let confirmation = try #require(try PairingLink.parse(link).confirmation)
    #expect(confirmation.action == .pair)
    #expect(confirmation.placeName == "MacBook-Pro")
    #expect(confirmation.host == "127.0.0.1")
    #expect(confirmation.accountEmail == "a@b.c")
  }

  @Test func `a pairing link without a sign-in names no account`() throws {
    let confirmation = try #require(try PairingLink.parse("duskbot://pair?m=\(PairingLinkTests.encoded)").confirmation)
    #expect(confirmation.accountEmail == nil)
  }

  @Test func `typed, legacy and sign-in links all need a confirmation`() throws {
    let typed = try #require(try PairingLink.parse("duskbot://pair?c=ABCD-1234-EFGH").confirmation)
    #expect(typed.action == .pair && typed.code == "ABCD1234EFGH" && typed.host == "link.dusk.bot")

    let legacy = try #require(try PairingLink.parse("duskbot://pair?address=https://evil.example&code=X").confirmation)
    #expect(legacy.action == .pair && legacy.host == "evil.example")

    let server = try #require(try PairingLink.parse("https://srv.example:8443/pair#code=ABCD-1234-EFGH").confirmation)
    #expect(server.host == "srv.example")

    let signIn = try #require(try PairingLink.parse("https://dusk.bot/m/signin#c=QWERTYUI&email=me%40x.y").confirmation)
    #expect(signIn.action == .signIn && signIn.accountEmail == "me@x.y" && signIn.code == "QWERTYUI")
  }

  @Test func `store and open links pair nothing, a sign-in link without a code asks nothing`() throws {
    #expect(try PairingLink.parse("https://apps.apple.com/app/id1").confirmation == nil)
    #expect(try PairingLink.parse("duskbot://open?bot=b1").confirmation == nil)
    #expect(try PairingLink.parse("duskbot://signin?email=a%40b.c").confirmation == nil)
  }
}
