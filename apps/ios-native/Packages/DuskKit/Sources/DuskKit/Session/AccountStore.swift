import Foundation
import Observation

/// The dusk account as the screens see it: who is signed in, the other signed-in accounts, the account's clouds and
/// computers for the picker, and the sign-in calls. One per app, on `DuskSession.account`.
@MainActor
@Observable
public final class AccountStore {
  /// The signed-in account in use; nil when signed out.
  public private(set) var profile: AccountProfile?
  /// Every account signed in on this phone, the one in use first.
  public private(set) var accounts: [AccountProfile] = []
  /// The account's clouds, team clouds and computers, as last read.
  public private(set) var places: AccountPlaces?
  /// Browser sign-in providers to show: the ones the service last said are on (all of them before the first answer).
  public private(set) var providers: [String]
  public private(set) var isLoadingPlaces = false
  /// The account's plan, as last read; nil before the first read or when signed out.
  public private(set) var plan: AccountPlan?

  @ObservationIgnored public let client: AccountClient
  @ObservationIgnored let store: PlaceStore

  init(client: AccountClient, store: PlaceStore) {
    self.client = client
    self.store = store
    providers = store.local("account.providers").map { $0.split(separator: ",").map(String.init) } ?? ["google", "apple"]
  }

  private func refreshProfile() {
    profile = client.account
    accounts = client.accounts
  }

  /// The saved sign-in, without the network: answers kept per account are found from the first request on.
  func readSaved() {
    _ = try? client.cached()
    refreshProfile()
  }

  /// The saved sign-in at once (no network), then checks it with the service. Call at launch.
  public func restore() async {
    readSaved()
    _ = try? await client.restore()
    refreshProfile()
  }

  /// Asks the service which browser providers are on and remembers the answer for the next launch.
  public func loadProviders() async {
    guard let list = await client.providers() else { return }
    providers = list
    store.setLocal("account.providers", list.joined(separator: ","))
  }

  public func emailStart(_ email: String) async throws(AccountError) -> EmailSignIn {
    try await client.emailStart(email)
  }

  @discardableResult
  public func emailVerify(_ code: String) async throws(AccountError) -> AccountGrant {
    defer { refreshProfile() }
    return try await client.emailVerify(code)
  }

  @discardableResult
  public func phoneCode(_ code: String) async throws(AccountError) -> AccountGrant {
    defer { refreshProfile() }
    return try await client.phoneCode(code)
  }

  @discardableResult
  public func signInWithApple(_ credential: AppleCredential, nonce: AppleNonce) async throws(AccountError) -> AccountGrant {
    defer { refreshProfile() }
    return try await client.signInWithApple(credential, nonce: nonce)
  }

  /// The URL to open in `ASWebAuthenticationSession` (callback scheme `duskbot`).
  public func webSignInURL(provider: String) throws(AccountError) -> URL {
    try client.webSignInURL(provider: provider)
  }

  @discardableResult
  public func completeWebSignIn(_ url: URL) async throws(AccountError) -> AccountGrant {
    defer { refreshProfile() }
    return try await client.completeWebSignIn(url)
  }

  public func switchAccount(_ id: String) async throws(AccountError) {
    defer { refreshProfile() }
    _ = try await client.switchAccount(id)
    places = nil
    plan = nil
  }

  public func signOut() async {
    CapacitorLeftovers.forgetAccount()
    await client.signOut()
    places = nil
    plan = nil
    refreshProfile()
  }

  public func deleteAccount() async throws(AccountError) {
    defer { refreshProfile() }
    try await client.deleteAccount()
    CapacitorLeftovers.forgetAccount()
    places = nil
    plan = nil
  }

  /// Reads the account's clouds and computers for the picker.
  public func loadPlaces() async throws(AccountError) {
    isLoadingPlaces = true
    defer { isLoadingPlaces = false }
    do throws(AccountError) {
      places = try await client.places()
    } catch {
      if error == .signedOut { refreshProfile() }
      throw error
    }
  }

  /// Reads the account's plan.
  public func loadPlan() async throws(AccountError) {
    do throws(AccountError) {
      plan = try await client.plan()
    } catch {
      if error == .signedOut { refreshProfile(); plan = nil }
      throw error
    }
  }

  /// A signed-in link to a page of the website.
  public func webPage(_ page: AccountWebPage) async throws(AccountError) -> URL {
    try await client.webHandoff(page)
  }

  /// Renames one of the account's computers; the places list takes the new name at once.
  public func renameComputer(_ id: String, name: String) async throws(AccountError) {
    let renamed = try await client.renameComputer(id, name: name)
    if var places, let index = places.computers.firstIndex(where: { $0.id == id }) {
      places.computers[index] = renamed
      self.places = places
    }
  }

  /// Saves the account's picture: `g:<seed>` for a drawn head, `drawn` for the default head over a photo, nil for the default.
  public func setAvatar(_ choice: String?) async throws(AccountError) {
    defer { refreshProfile() }
    try await client.setAvatar(choice)
  }
}
