import Testing
@testable import DuskKit

@MainActor
@Suite struct CallAudioStartTests {
  private struct Broken: Error {}

  private final class Steps {
    var allowed = true
    var input = true
    var activateFails = false
    var responds = true
    var captureFails = false
    private(set) var ran: [String] = []

    var steps: CallAudioSteps {
      CallAudioSteps(
        microphoneAllowed: { self.ran.append("allowed"); return self.allowed },
        inputAvailable: { self.ran.append("input"); return self.input },
        activateSession: {
          self.ran.append("activate")
          if self.activateFails { throw Broken() }
        },
        inputResponds: { self.ran.append("responds"); return self.responds },
        startCapture: {
          self.ran.append("capture")
          if self.captureFails { throw Broken() }
        }
      )
    }
  }

  @Test func `the session is active before the input is checked and capture starts`() async {
    let steps = Steps()
    #expect(await CallAudioStart.run(steps.steps) == nil)
    #expect(steps.ran == ["allowed", "input", "activate", "responds", "capture"])
  }

  @Test func `a capture that fails to start ends in the microphone problem`() async {
    let steps = Steps()
    steps.captureFails = true
    #expect(await CallAudioStart.run(steps.steps) == .microphoneFailed)
  }

  @Test func `an input that does not answer is never captured`() async {
    let steps = Steps()
    steps.responds = false
    #expect(await CallAudioStart.run(steps.steps) == .microphoneFailed)
    #expect(!steps.ran.contains("capture"))
  }

  @Test func `a session that will not activate never reaches the input`() async {
    let steps = Steps()
    steps.activateFails = true
    #expect(await CallAudioStart.run(steps.steps) == .microphoneFailed)
    #expect(steps.ran == ["allowed", "input", "activate"])
  }

  @Test func `no permission and no input stop before the audio session is touched`() async {
    let denied = Steps()
    denied.allowed = false
    #expect(await CallAudioStart.run(denied.steps) == .microphoneOff)
    #expect(denied.ran == ["allowed"])

    let missing = Steps()
    missing.input = false
    #expect(await CallAudioStart.run(missing.steps) == .noMicrophone)
    #expect(!missing.ran.contains("activate"))
  }
}

@MainActor
@Suite struct DictationAudioStartTests {
  private final class Ran {
    var steps: [String] = []
  }

  private func steps(_ ran: Ran, allowed: Bool = true, input: Bool = true, responds: Bool = true, activates: Bool = true) -> CallAudioSteps {
    struct Broken: Error {}
    return CallAudioSteps(
      microphoneAllowed: { ran.steps.append("allowed"); return allowed },
      inputAvailable: { ran.steps.append("input"); return input },
      activateSession: { ran.steps.append("activate"); if !activates { throw Broken() } },
      inputResponds: { ran.steps.append("responds"); return responds },
      startCapture: { ran.steps.append("capture") }
    )
  }

  @Test func `an input that does not answer ends in the stopped notice without touching capture`() async {
    let ran = Ran()
    #expect(await DictationAudioStart.run(steps(ran, responds: false)) == .stopped)
    #expect(!ran.steps.contains("capture"))
  }

  @Test func `a denied microphone maps to the microphone is off notice`() async {
    let ran = Ran()
    #expect(await DictationAudioStart.run(steps(ran, allowed: false)) == .microphoneDenied)
    #expect(ran.steps == ["allowed"])
  }

  @Test func `a phone without an input maps to no microphone`() async {
    #expect(await DictationAudioStart.run(steps(Ran(), input: false)) == .noMicrophone)
  }

  @Test func `a session that will not activate maps to stopped before the probe`() async {
    let ran = Ran()
    #expect(await DictationAudioStart.run(steps(ran, activates: false)) == .stopped)
    #expect(!ran.steps.contains("responds"))
  }

  @Test func `a working microphone returns no problem`() async {
    #expect(await DictationAudioStart.run(steps(Ran())) == nil)
  }
}
