// The speech-to-text services voice input can use besides the device's own recognizer. Pure data: read by the renderer
// (Settings > Voice, the engine choice), by electron/voice-providers.mjs (the requests) and by the phone.

/** Services in the order Settings lists them. */
export const VOICE_PROVIDERS = ["local", "elevenlabs", "openai", "groq", "deepgram", "assemblyai", "sarvam", "soniox", "whisper-cpp", "openai-compatible"];

export const VOICE_PROVIDER_INFO = {
  local: {
    name: "On this computer",
    // ids of the hearing models in server/local-voice/models.ts; each downloads only once picked
    models: ["parakeet-v3", "moonshine-base"],
    realtime: false,
    key: "none",
    keyUrl: "",
    placeholder: "",
    desktopOnly: true,
    ownServer: true,
  },
  elevenlabs: {
    name: "ElevenLabs",
    models: ["scribe_v3", "scribe_v2"],
    realtimeModel: "scribe_v2_realtime",
    realtime: true,
    key: "required",
    keyUrl: "https://elevenlabs.io/app/settings/api-keys",
    placeholder: "sk_…",
  },
  openai: {
    name: "OpenAI",
    models: ["gpt-transcribe", "gpt-4o-mini-transcribe"],
    realtime: false,
    key: "required",
    keyUrl: "https://platform.openai.com/api-keys",
    placeholder: "sk-…",
  },
  groq: {
    name: "Groq",
    models: ["whisper-large-v3-turbo", "whisper-large-v3"],
    realtime: false,
    key: "required",
    keyUrl: "https://console.groq.com/keys",
    placeholder: "gsk_…",
  },
  deepgram: {
    name: "Deepgram",
    models: ["nova-3", "nova-2"],
    realtime: false,
    key: "required",
    keyUrl: "https://console.deepgram.com/",
    placeholder: "",
  },
  assemblyai: {
    name: "AssemblyAI",
    models: ["universal-3-5-pro", "universal-2"],
    realtime: false,
    key: "required",
    keyUrl: "https://www.assemblyai.com/app/api-keys",
    placeholder: "",
  },
  sarvam: {
    name: "Sarvam AI",
    models: ["saaras:v4", "saaras:v3"],
    realtime: false,
    key: "required",
    keyUrl: "https://dashboard.sarvam.ai/key-management",
    placeholder: "",
  },
  soniox: {
    name: "Soniox",
    models: ["stt-async-v6"],
    realtime: false,
    key: "required",
    keyUrl: "https://console.soniox.com/",
    placeholder: "",
  },
  "whisper-cpp": {
    name: "whisper.cpp",
    models: [],
    realtime: false,
    key: "none",
    keyUrl: "https://github.com/ggml-org/whisper.cpp",
    placeholder: "",
    desktopOnly: true,
  },
  "openai-compatible": {
    name: "OpenAI-compatible",
    models: ["whisper-1"],
    realtime: false,
    key: "optional",
    keyUrl: "",
    placeholder: "",
  },
};

export function isVoiceProvider(value) {
  return typeof value === "string" && Object.hasOwn(VOICE_PROVIDER_INFO, value);
}

/** The model a request uses: the chosen one when it is set, else the service's first. */
export function voiceProviderModel(provider, chosen) {
  const picked = typeof chosen === "string" ? chosen.trim() : "";
  return picked || VOICE_PROVIDER_INFO[provider]?.models[0] || "";
}
