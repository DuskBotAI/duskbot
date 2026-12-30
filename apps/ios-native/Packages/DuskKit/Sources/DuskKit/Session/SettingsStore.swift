import Foundation
import Observation

/// Place settings the Settings screen reads and writes: `GET/PUT /api/config` and the synced UI prefs.
@MainActor
@Observable
public final class SettingsStore {
  /// The place config (`GET /api/config`), raw.
  public private(set) var config: JSONObject = [:]
  /// Synced UI prefs by name (`/api/settings-sync/ui`).
  public private(set) var prefs: [String: SyncedPref] = [:]
  public private(set) var error: DuskError?

  @ObservationIgnored var client: APIClient?
  @ObservationIgnored var onPrefs: (([String: SyncedPref]) -> Void)?

  init() {}

  /// Reads config and prefs in parallel.
  public func load() async {
    guard let client else { return }
    async let config = client.config()
    async let prefs = client.syncedPrefs()
    do {
      self.config = try await config
      self.prefs = try await prefs
      error = nil
      onPrefs?(self.prefs)
    } catch {
      self.error = APIClient.map(error)
    }
  }

  /// Writes part of the config (admin scope). The place's answer replaces the local copy.
  public func update(_ fields: JSONObject) async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    config = try await client.putConfig(fields)
  }

  /// One synced pref's value.
  public func pref(_ name: String) -> JSONValue? { prefs[name]?.value }

  /// Writes a synced pref; shown here at once, kept only if the place takes it.
  public func setPref(_ name: String, _ value: JSONValue) async throws(DuskError) {
    guard let client else { throw .network(code: -1, description: "not connected") }
    let at = EpochMillis(Date().timeIntervalSince1970 * 1000)
    let before = prefs[name]
    prefs[name] = SyncedPref(value: value, at: at)
    do throws(DuskError) {
      try await client.putSyncedPref(name: name, value: value, at: at)
    } catch {
      prefs[name] = before
      throw error
    }
  }
}
