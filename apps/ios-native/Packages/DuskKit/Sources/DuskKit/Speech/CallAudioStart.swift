import Foundation

/// Why a call's microphone did not open.
public enum CallAudioProblem: Error, Equatable, Sendable {
  case microphoneOff
  case noMicrophone
  case microphoneFailed
}

/// The steps that open a call's microphone, run in the order the audio system needs: permission, an input, the
/// session active, the input answering, then capture. Each step is a seam a test can fail.
public struct CallAudioSteps {
  public var microphoneAllowed: () async -> Bool
  public var inputAvailable: () -> Bool
  public var activateSession: () async throws -> Void
  /// False when the input does not answer in time. Capture is never started then: the audio unit aborts the process
  /// when its own setup call times out, so a hung input has to be caught before the engine touches it.
  public var inputResponds: () async -> Bool
  public var startCapture: () async throws -> Void

  public init(
    microphoneAllowed: @escaping () async -> Bool,
    inputAvailable: @escaping () -> Bool,
    activateSession: @escaping () async throws -> Void,
    inputResponds: @escaping () async -> Bool,
    startCapture: @escaping () async throws -> Void
  ) {
    self.microphoneAllowed = microphoneAllowed
    self.inputAvailable = inputAvailable
    self.activateSession = activateSession
    self.inputResponds = inputResponds
    self.startCapture = startCapture
  }
}

public enum CallAudioStart {
  /// Runs the steps and stops at the first that fails; nil when the microphone is capturing.
  public static func run(_ steps: CallAudioSteps) async -> CallAudioProblem? {
    guard await steps.microphoneAllowed() else { return .microphoneOff }
    guard steps.inputAvailable() else { return .noMicrophone }
    do {
      try await steps.activateSession()
    } catch {
      return .microphoneFailed
    }
    guard await steps.inputResponds() else { return .microphoneFailed }
    do {
      try await steps.startCapture()
    } catch {
      return .microphoneFailed
    }
    return nil
  }
}
