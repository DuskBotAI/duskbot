import Foundation

/// Why the composer's dictation did not open the microphone.
public enum DictationProblem: Error, Equatable, Sendable {
  case microphoneDenied
  case noMicrophone
  case stopped

  public init(_ problem: CallAudioProblem) {
    switch problem {
    case .microphoneOff: self = .microphoneDenied
    case .noMicrophone: self = .noMicrophone
    case .microphoneFailed: self = .stopped
    }
  }
}

public enum DictationAudioStart {
  /// Runs the same steps as a call, so a simulator input that does not answer is caught before anything touches it.
  public static func run(_ steps: CallAudioSteps) async -> DictationProblem? {
    await CallAudioStart.run(steps).map(DictationProblem.init)
  }
}
