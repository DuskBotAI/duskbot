#if canImport(AudioToolbox)
import AudioToolbox
#endif
import Dispatch
import Synchronization

/// Whether the input answers before the engine touches it. In the simulator the input is the Mac's: when the Mac's
/// audio system does not answer (its microphone permission unanswered, coreaudiod stuck), AURemoteIO's setup call
/// times out and calls abort(), on any thread. An audio queue on the same input blocks instead, so it asks first. A
/// device's input answers from the phone's own audio server, so the check is skipped there.
public enum MicrophoneProbe {
  public static func responds(within seconds: Double = 4) async -> Bool {
    #if targetEnvironment(simulator) && canImport(AudioToolbox)
    await withCheckedContinuation { continuation in
      let answered = Answered()
      let answer: @Sendable (Bool) -> Void = { ok in
        if answered.first() { continuation.resume(returning: ok) }
      }
      DispatchQueue.global(qos: .userInitiated).async { answer(queueStarts()) }
      DispatchQueue.global().asyncAfter(deadline: .now() + seconds) { answer(false) }
    }
    #else
    true
    #endif
  }

  #if targetEnvironment(simulator) && canImport(AudioToolbox)
  private final class Answered: Sendable {
    private let done = Mutex(false)

    func first() -> Bool {
      done.withLock { done in
        defer { done = true }
        return !done
      }
    }
  }

  private static func queueStarts() -> Bool {
    var format = AudioStreamBasicDescription(
      mSampleRate: 16000, mFormatID: kAudioFormatLinearPCM,
      mFormatFlags: kLinearPCMFormatFlagIsSignedInteger | kLinearPCMFormatFlagIsPacked,
      mBytesPerPacket: 2, mFramesPerPacket: 1, mBytesPerFrame: 2, mChannelsPerFrame: 1, mBitsPerChannel: 16, mReserved: 0)
    var queue: AudioQueueRef?
    let created = AudioQueueNewInputWithDispatchQueue(&queue, &format, 0, DispatchQueue.global()) { _, _, _, _, _ in }
    guard created == noErr,
          let queue else { return false }
    defer { AudioQueueDispose(queue, true) }
    guard AudioQueueStart(queue, nil) == noErr else { return false }
    AudioQueueStop(queue, true)
    return true
  }
  #endif
}
