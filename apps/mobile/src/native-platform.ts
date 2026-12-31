import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Keyboard } from "@capacitor/keyboard";
import { Network } from "@capacitor/network";
import { Preferences } from "@capacitor/preferences";
import { PushNotifications } from "@capacitor/push-notifications";
import { Share } from "@capacitor/share";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";

/** The Keychain/Keystore plugin's own native methods. Its JS conveniences (setKeyPrefix, get, set) go through a lazily
 * loaded wrapper that never answers on Android with Capacitor 8.6, so the phone keeps tokens through these directly. */
const keystore = SecureStorage as unknown as {
  internalGetItem(options: { prefixedKey: string; sync: boolean }): Promise<{ data: string | null }>;
  internalSetItem(options: { prefixedKey: string; data: string; sync: boolean; access?: number }): Promise<void>;
  internalRemoveItem(options: { prefixedKey: string; sync: boolean }): Promise<{ success: boolean }>;
  internalGetPrefixedKeys(options: { prefix: string; sync: boolean }): Promise<{ keys: string[] }>;
};
const SECRET_PREFIX = "dusk.";
/** the prefix every Keychain/Keystore item had under the app's first name */
const LEGACY_SECRET_PREFIX = "omb.";
import { BarcodeScanner, BarcodeFormat, GoogleBarcodeScannerModuleInstallState, Resolution } from "@capacitor-mlkit/barcode-scanning";
import { keychainSecrets } from "@/mobile/keychain";
import { guardCleartext } from "@/mobile/cleartext";
import { friendlyError } from "@/lib/plain-error";
import type { FlightGlide, FlightTarget } from "@/lib/composer-words";
import { handleBack, type AppleCredential, type BackGestureEvent, type BarConfig, type CameraPermission, type CameraScanner, type DeliveredNotification, type MobileChrome, type NotificationAvatar, type MobilePlatform, type OrientationBridge, type ScanOverlay, type SystemMenuAction, type TurnActivityBridge } from "@/mobile/platform";
import type { ControlPlace, SystemControl } from "@/lib/system-control";
import type { SystemAlertOptions, SystemAlertOutcome, SystemDialogs, SystemFormOptions, SystemFormResult } from "@/lib/system-dialog";
import type { NativeAction } from "@/mobile/phone-actions";
import { shortcutAction, type ShortcutBot, type ShortcutsBridge } from "@/mobile/shortcuts";
import { createNotificationTaps, pushedChat } from "@/mobile/notification-taps";
import type { TurnActivityAttributes, TurnActivityState } from "../../../shared/phone-activity";
import type { FloatingPillGlassState, GlassBridge, GlassEvent, GlassGlyphs, GlassState, PullRefreshGlassState, SwipeReplyGlassState, TakeoverGlassState, ViewerGlassState } from "@/mobile/native-glass";
import type { HomeGlassState } from "@/mobile/native-home-glass";
import type { SlidePath } from "@/mobile/NavStack";
import type { MenuBridge, NativeMenuArm, NativeMenuContent, NativeMenuEvent } from "@/mobile/native-menu";
import { createVoiceEvents, type VoiceBridge, type VoiceEnd } from "@/lib/voice-input/bridge";
import type { DeviceSpeaker } from "@/lib/device-voice";
import { registerPhoneVoice } from "@/lib/voice-input/device";
import { attachToComposer, PickProblem, setNativeAttach } from "@/lib/native-attach";
import { FILE_MAX_BYTES } from "../../../shared/upload-limits";
import { appLinkFromUniversal } from "../../../shared/mobile-link";
import { t } from "@/lib/i18n";

/** The app's own scanner on ios (ios/App/App/QrScannerPlugin.swift): the ML Kit plugin ships for CocoaPods only, and this
 * project links its plugins as Swift packages. */
interface QrScannerPlugin {
  checkPermissions(): Promise<{ camera: string }>;
  requestPermissions(): Promise<{ camera: string }>;
  openSettings(): Promise<void>;
  startScan(options?: { overlay?: ScanOverlay }): Promise<{ fullScreen?: boolean } | undefined>;
  stopScan(): Promise<void>;
  isTorchAvailable(): Promise<{ available: boolean }>;
  setTorch(options: { on: boolean }): Promise<void>;
  setBusy(options: { busy: boolean; label?: string }): Promise<void>;
  addListener(event: "codeScanned", listener: (event: { text?: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: "scannerAction", listener: (event: { key?: string }) => void): Promise<PluginListenerHandle>;
}
const QrScanner = registerPlugin<QrScannerPlugin>("QrScanner");
/** The app's own Sign in with Apple (ios/App/App/AppleSignInPlugin.swift): AuthenticationServices, no SDK. */
const AppleSignIn = registerPlugin<{ signIn(options: { nonce: string }): Promise<AppleCredential> }>("AppleSignIn");
/** @capacitor/filesystem 8's native methods, reached by name so a build without the plugin still loads. */
const Filesystem = registerPlugin<{
  writeFile(options: { path: string; data: string; directory: "CACHE"; recursive: boolean }): Promise<{ uri: string }>;
}>("Filesystem");

function base64Of(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

/** A file through the system share sheet (Save to Files, Save Image, another app). @capacitor/share 8 shares only files
 * in the app's cache folder on Android without a FileProvider entry of our own, so the copy goes there. */
async function shareFileNatively(file: File): Promise<void> {
  const name = file.name.replace(/[\\/:*?"<>|]/g, "_").slice(-120) || "file";
  const { uri } = await Filesystem.writeFile({ path: `shared/${Date.now()}/${name}`, data: await base64Of(file), directory: "CACHE", recursive: true });
  try {
    await Share.share({ files: [uri], title: file.name });
  } catch (error) {
    if (!/cancel/i.test(String((error as { message?: unknown })?.message ?? error))) throw error;
  }
}

/** The app's own pull-down menu (ios/App/App/PulldownMenuPlugin.swift): a UIMenu opened over a control in the page. */
const DuskPulldown = registerPlugin<{ show(options: { x: number; y: number; width: number; height: number; items: SystemMenuAction[]; cancel: string }): Promise<{ key?: string } | undefined> }>("DuskPulldown");
/** The app's own bar and sheet (ios/App/App/Chrome.swift): the web view's controller in the system's navigation bar and
 * sheet presentation. */
interface ChromePlugin {
  info(): Promise<{ native?: boolean; push?: boolean }>;
  reset(): Promise<void>;
  setBar(options: Partial<BarConfig> & { hidden: boolean }): Promise<void>;
  freeze(): Promise<void>;
  thaw(): Promise<void>;
  presentSheet(options: { height?: number }): Promise<void>;
  resizeSheet(options: { height: number }): Promise<void>;
  dismissSheet(): Promise<void>;
  beginPush(): Promise<{ ok?: boolean }>;
  commitPush(options: { token: string }): Promise<{ ok?: boolean }>;
  cancelPush(): Promise<void>;
  popPage(options: { token: string; animated?: boolean }): Promise<{ popped?: boolean }>;
  finishPop(): Promise<void>;
  resetPushStack(): Promise<void>;
  addListener(event: "barPress", listener: (event: { id?: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: "pictureTaken", listener: (event: { key?: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: "sheetDismissed", listener: () => void): Promise<PluginListenerHandle>;
  addListener(event: "pagePopped", listener: (event: { tokens?: string[] }) => void): Promise<PluginListenerHandle>;
  addListener(event: "searchChange", listener: (event: { text?: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: "searchCancel", listener: () => void): Promise<PluginListenerHandle>;
}
const DuskChrome = registerPlugin<ChromePlugin>("DuskChrome");

function nativeChrome(plugin: ChromePlugin, push = false): MobileChrome {
  const quiet = (work: Promise<unknown>) => work.then(() => {}, () => {});
  return {
    setBar: (config) => { void quiet(plugin.setBar(config ? { ...config, hidden: false } : { hidden: true, leading: [], trailing: [] })); },
    onBarPress: (listener) => unsubscribe([plugin.addListener("barPress", ({ id }) => { if (typeof id === "string") listener(id); })]),
    onPictureTaken: (listener) => unsubscribe([plugin.addListener("pictureTaken", ({ key }) => { if (typeof key === "string") listener(key); })]),
    onSearchChange: (listener) => unsubscribe([plugin.addListener("searchChange", ({ text }) => { if (typeof text === "string") listener(text); })]),
    onSearchCancel: (listener) => unsubscribe([plugin.addListener("searchCancel", listener)]),
    freeze: () => quiet(plugin.freeze()),
    thaw: () => quiet(plugin.thaw()),
    presentSheet: (height) => quiet(plugin.presentSheet(height === null ? {} : { height })),
    resizeSheet: (height) => { void quiet(plugin.resizeSheet({ height })); },
    dismissSheet: () => quiet(plugin.dismissSheet()),
    onSheetDismissed: (listener) => unsubscribe([plugin.addListener("sheetDismissed", listener)]),
    ...(push ? {
      beginPush: () => plugin.beginPush().then((result) => result.ok === true, () => false),
      commitPush: (token) => plugin.commitPush({ token }).then((result) => result.ok === true, () => false),
      cancelPush: () => quiet(plugin.cancelPush()),
      popPage: (token, options) => plugin.popPage({ token, ...(options?.animated === false ? { animated: false } : {}) }).then((result) => result.popped === true, () => false),
      finishPop: () => quiet(plugin.finishPop()),
      resetPushStack: () => quiet(plugin.resetPushStack()),
      onPagePopped: (listener) => unsubscribe([plugin.addListener("pagePopped", ({ tokens }) => { if (Array.isArray(tokens) && tokens.length > 0) listener(tokens); })]),
    } : {}),
  };
}

/** The app's own controls (ios/App/App/ControlsPlugin.swift): UISegmentedControl, UISwitch and UIButton pop-ups over the page. */
const DuskControls = registerPlugin<{
  place(options: { id: string } & SystemControl & ControlPlace): Promise<{ tracked?: boolean }>;
  trigger(options: { id: string }): Promise<{ triggered?: boolean }>;
  remove(options: { id: string }): Promise<void>;
  reset(): Promise<void>;
  addListener(event: "change", listener: (event: { id?: string; selected?: number; on?: boolean; value?: string }) => void): Promise<PluginListenerHandle>;
}>("DuskControls");

/** Native UIKit alerts and SwiftUI modal forms (ios/App/App/NativeDialogPlugin.swift). */
interface DialogPlugin {
  alert(options: SystemAlertOptions): Promise<{ outcome?: SystemAlertOutcome }>;
  form(options: Omit<SystemFormOptions, "onSubmit"> & { id: string; asyncSubmit: boolean }): Promise<{ saved?: boolean; values?: Record<string, string> }>;
  finishForm(options: { id: string; ok: boolean; error?: string }): Promise<void>;
  dismissForm(): Promise<void>;
  addListener(event: "formSubmit", listener: (event: { id?: string; values?: Record<string, string> }) => void): Promise<PluginListenerHandle>;
}
const DuskBrowser = registerPlugin<{ open(options: { url: string }): Promise<void>; close(): Promise<void> }>("DuskBrowser");
const DuskDialog = registerPlugin<DialogPlugin>("DuskDialog");

let nextNativeFormId = 0;

function nativeDialogs(plugin: DialogPlugin): SystemDialogs {
  return {
    async alert(options) {
      try {
        const result = await plugin.alert({
          ...options,
          cancelLabel: options.cancelLabel ?? t("common.cancel"),
        });
        return result.outcome === "confirm" || result.outcome === "alternative" ? result.outcome : "cancel";
      } catch {
        return "cancel";
      }
    },
    async form(options): Promise<SystemFormResult> {
      const id = `form-${++nextNativeFormId}`;
      const { onSubmit, ...rest } = options;
      const stop = onSubmit
        ? unsubscribe([plugin.addListener("formSubmit", (event) => {
          if (event.id !== id) return;
          void Promise.resolve().then(() => onSubmit(event.values ?? {})).then(
            (error) => plugin.finishForm({ id, ok: !error, ...(error ? { error } : {}) }),
            (cause) => plugin.finishForm({ id, ok: false, error: friendlyError(cause) }),
          ).catch(() => {});
        })])
        : null;
      try {
        const result = await plugin.form({
          ...rest,
          id,
          asyncSubmit: Boolean(onSubmit),
          saveLabel: options.saveLabel ?? t("common.save"),
          cancelLabel: options.cancelLabel ?? t("common.cancel"),
        });
        return result.saved === true ? { saved: true, values: result.values ?? {} } : { saved: false };
      } catch {
        return { saved: false };
      } finally {
        stop?.();
      }
    },
    dismissForm() {
      void plugin.dismissForm().catch(() => {});
    },
  };
}

/** The app's own look on the system's surfaces (ios/App/App/AppearancePlugin.swift). */
const DuskAppearance = registerPlugin<{ set(options: { scheme: "system" | "light" | "dark" }): Promise<void> }>("DuskAppearance");
const DuskClipboard = registerPlugin<{ read(): Promise<{ text?: string }>; write(options: { text: string }): Promise<void> }>("DuskClipboard");

/** The app's own dictation(ios/App/App/SpeechRecognizerPlugin.swift, android .../SpeechRecognizerPlugin.java): the
 * phone's recognizer, offline where it can be. Events carry the session number `start` was given. */
export interface SpeechPermissions { microphone: string; speech?: string }
export interface SpeechPlugin {
  checkPermissions(): Promise<SpeechPermissions>;
  requestPermissions(): Promise<SpeechPermissions>;
  openSettings(): Promise<void>;
  start(options: { locale?: string; session: number; vocabulary?: string[] }): Promise<void>;
  finish(): Promise<void>;
  stop(): Promise<void>;
  addListener(event: "transcript", listener: (event: { text?: string; partial?: boolean; session?: number }) => void): Promise<PluginListenerHandle>;
  addListener(event: "level", listener: (event: { level?: number; session?: number }) => void): Promise<PluginListenerHandle>;
  addListener(event: "end", listener: (event: { code?: number; reason?: string; session?: number }) => void): Promise<PluginListenerHandle>;
}
const DuskSpeech = registerPlugin<SpeechPlugin>("DuskSpeech");

/** The phone's own voice (ios/App/App/DeviceVoicePlugin.swift: AVSpeechSynthesizer, android .../DeviceVoicePlugin.java:
 * TextToSpeech). `speak` settles when the words are done, stopped or failed. */
export interface VoicePlugin {
  speak(options: { text: string; id: number; language?: string; rate?: number }): Promise<{ status?: string }>;
  stop(): Promise<void>;
  addListener(event: "start", listener: (event: { id?: number }) => void): Promise<PluginListenerHandle>;
}
const DuskVoice = registerPlugin<VoicePlugin>("DuskVoice");

interface GlassCapabilities {
  acks?: boolean;
  jump?: boolean;
  reply?: boolean;
  attachments?: boolean;
  takeover?: boolean;
  swipeReply?: boolean;
  pullRefresh?: boolean;
  viewer?: boolean;
  pill?: boolean;
  flight?: boolean;
  answers?: boolean;
}

/** The app's own Liquid Glass chat chrome (ios/App/App/GlassChromePlugin.swift), iOS 26 and later. */
interface GlassPlugin {
  supported(): Promise<{ supported: boolean } & GlassCapabilities>;
  update(state: GlassState): Promise<void>;
  setText(options: { text: string; seq: number; basedOnEdit: number }): Promise<void>;
  clearText(options: { id: number; basedOnEdit: number }): Promise<void>;
  setAvatar(options: { data: string | null }): Promise<void>;
  focus(): Promise<void>;
  blur(): Promise<void>;
  clear(): Promise<void>;
  slide(options: { path: SlidePath | null; at?: number }): Promise<void>;
  glyphs(): Promise<GlassGlyphs>;
  flight(target: FlightTarget): Promise<{ id?: number }>;
  endFlight(options: { id: number }): Promise<void>;
  shiftFlight(options: { id: number; dx: number; dy: number } & FlightGlide): Promise<void>;
  planFlight(options: { target: FlightTarget | null }): Promise<void>;
  dropFlight(): Promise<void>;
  answerSend(options: { flight: number; took: boolean }): Promise<void>;
  home(options: { state: HomeGlassState | null }): Promise<void>;
  takeover(options: { state: TakeoverGlassState | null }): Promise<void>;
  swipeReply(options: { state: SwipeReplyGlassState | null; instant?: boolean }): Promise<void>;
  pullRefresh(options: { state: PullRefreshGlassState | null; instant?: boolean }): Promise<void>;
  viewer(options: { state: ViewerGlassState | null }): Promise<void>;
  pill(options: { slot: "top" | "bottom"; state: FloatingPillGlassState | null; clearId?: string; instant?: boolean }): Promise<void>;
  addListener(event: "glass", listener: (event: GlassEvent | { type: "paste"; files: NativeFile[] }) => void): Promise<PluginListenerHandle>;
}
const DuskGlass = registerPlugin<GlassPlugin>("DuskGlass");

/** A file the app wrote to its tmp folder for the page (ios/App/App/PickerPlugin.swift). */
interface NativeFile { path: string; name: string; type: string }
interface PickerLabels {
  allPhotos: string;
  addPhotoOne: string;
  addPhotosCount: string;
  addItemOne: string;
  addItemsCount: string;
  back: string;
  takePhoto: string;
  moreOptions: string;
  switchCamera: string;
  flash: string;
  flashAuto: string;
  flashOn: string;
  flashOff: string;
  photoLibrary: string;
  cameraOffTitle: string;
  cameraOffBody: string;
  cameraUnavailable: string;
  photosOffTitle: string;
  photosOffBody: string;
  openSettings: string;
}
interface PickerSourceFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
}
/** The composer's photo library, camera and Files pickers (ios/App/App/PickerPlugin.swift). */
const DuskPicker = registerPlugin<{
  photos(options: { multiple: boolean; maxBytes?: number; labels?: PickerLabels; source?: PickerSourceFrame }): Promise<PickedAnswer>;
  files(options: { multiple: boolean }): Promise<{ files: NativeFile[] }>;
  camera(options?: { maxBytes?: number; labels?: PickerLabels; source?: PickerSourceFrame }): Promise<PickedAnswer>;
}>("DuskPicker");

function composerSourceFrame(): PickerSourceFrame | undefined {
  if (typeof document === "undefined") return undefined;
  const el = document.querySelector<HTMLElement>('[data-mobile-chat] [data-tour="composer"]')
    ?? document.querySelector<HTMLElement>('[data-tour="composer"]');
  if (!el) return undefined;
  const rect = el.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 24) return undefined;
  const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || Math.min(24, rect.height / 2);
  return { x: rect.left, y: rect.top, w: rect.width, h: rect.height, radius };
}

function pickerLabels(): PickerLabels {
  return {
    allPhotos: t("composer.attach.allPhotos"),
    addPhotoOne: t("composer.attach.addPhotoOne"),
    addPhotosCount: t("composer.attach.addPhotosCount"),
    addItemOne: t("composer.attach.addItemOne"),
    addItemsCount: t("composer.attach.addItemsCount"),
    back: t("mobile.chat.back"),
    takePhoto: t("composer.attach.camera"),
    moreOptions: t("composer.attach.moreOptions"),
    switchCamera: t("composer.attach.switchCamera"),
    flash: t("composer.attach.flash"),
    flashAuto: t("composer.attach.flashAuto"),
    flashOn: t("composer.attach.flashOn"),
    flashOff: t("composer.attach.flashOff"),
    photoLibrary: t("composer.attach.photos"),
    cameraOffTitle: t("mobile.onboarding.deniedTitle"),
    cameraOffBody: t("composer.attach.cameraOffBody"),
    cameraUnavailable: t("composer.attach.cameraUnavailable"),
    photosOffTitle: t("composer.attach.photosOffTitle"),
    photosOffBody: t("composer.attach.photosOffBody"),
    openSettings: t("mobile.onboarding.openSettings"),
  };
}

/** The photo library leaves out what it could not load (`failed`) and anything over `maxBytes` (named in `tooLarge`). */
interface PickedAnswer { files: NativeFile[]; failed?: number; tooLarge?: string[] }

/** Photos picked on the phone; a pick that left something out says so, carrying what it did get. */
export async function pickedPhotos(answer: PickedAnswer, read?: typeof fetch): Promise<File[]> {
  const files = await nativeFiles(answer.files, read);
  const failed = (answer.failed ?? 0) + (answer.files.length - files.length);
  const tooLarge = answer.tooLarge ?? [];
  if (failed > 0 || tooLarge.length) throw new PickProblem(files, failed, tooLarge);
  return files;
}

export async function nativeFiles(list: readonly NativeFile[], read: typeof fetch = fetch): Promise<File[]> {
  const files = await Promise.all(list.map(async (one) => {
    try {
      const response = await read(Capacitor.convertFileSrc(one.path));
      return response.ok ? new File([await response.blob()], one.name, { type: one.type }) : null;
    } catch {
      return null;
    }
  }));
  return files.filter((file): file is File => file !== null);
}

export function glassBridge(plugin: GlassPlugin, caps: GlassCapabilities = {}): GlassBridge {
  const quiet = (work: Promise<unknown>) => { void work.catch(() => {}); };
  quiet(plugin.addListener("glass", (event) => {
    if (event.type === "paste") void nativeFiles(event.files).then(attachToComposer);
  }));
  return {
    acks: caps.acks === true,
    jump: caps.jump === true,
    reply: caps.reply === true,
    attachments: caps.attachments === true,
    update: (state) => quiet(plugin.update(state)),
    setText: (text, seq, basedOnEdit) => quiet(plugin.setText({ text, seq, basedOnEdit })),
    clearText: (id, basedOnEdit) => quiet(plugin.clearText({ id, basedOnEdit })),
    setAvatar: (data) => quiet(plugin.setAvatar({ data })),
    focus: () => quiet(plugin.focus()),
    blur: () => quiet(plugin.blur()),
    clear: () => quiet(plugin.clear()),
    slide: (path, at) => quiet(plugin.slide({ path, at })),
    glyphs: () => plugin.glyphs().catch(() => ({})),
    ...(caps.flight ? {
      flight: (target: FlightTarget) => plugin.flight(target).then((done) => done.id ?? null, () => null),
      endFlight: (id: number) => quiet(plugin.endFlight({ id })),
      shiftFlight: (id: number, dx: number, dy: number, glide: FlightGlide) => quiet(plugin.shiftFlight({ id, dx, dy, ...glide })),
      planFlight: (target: FlightTarget | null) => quiet(plugin.planFlight({ target })),
      dropFlight: () => quiet(plugin.dropFlight()),
    } : {}),
    ...(caps.answers ? { answerSend: (flight: number, took: boolean) => quiet(plugin.answerSend({ flight, took })) } : {}),
    home: (state) => quiet(plugin.home({ state })),
    ...(caps.takeover ? { takeover: (state: TakeoverGlassState | null) => quiet(plugin.takeover({ state })) } : {}),
    ...(caps.swipeReply ? { swipeReply: (state: SwipeReplyGlassState | null, instant?: boolean) => quiet(plugin.swipeReply({ state, instant })) } : {}),
    ...(caps.pullRefresh ? { pullRefresh: (state: PullRefreshGlassState | null, instant?: boolean) => quiet(plugin.pullRefresh({ state, instant })) } : {}),
    ...(caps.viewer ? { viewer: (state: ViewerGlassState | null) => quiet(plugin.viewer({ state })) } : {}),
    ...(caps.pill ? {
      pill: (slot: "top" | "bottom", state: FloatingPillGlassState | null, clearId?: string, instant?: boolean) =>
        quiet(plugin.pill({ slot, state, clearId, instant })),
    } : {}),
    onEvent: (listener) => unsubscribe([plugin.addListener("glass", (event) => {
      if (event.type !== "paste") listener(event);
    })]),
  };
}

/** The app's own context menu over page items (ios/App/App/NativeMenuPlugin.swift), iOS 26 and later. */
interface MenuPlugin {
  supported(): Promise<{ supported: boolean }>;
  arm(options: NativeMenuArm): Promise<void>;
  disarm(options: { id?: string }): Promise<void>;
  resolve(options: { id: string; content: NativeMenuContent }): Promise<void>;
  addListener(event: "menu", listener: (event: NativeMenuEvent) => void): Promise<PluginListenerHandle>;
}
const DuskMenu = registerPlugin<MenuPlugin>("DuskMenu");

export function menuBridge(plugin: MenuPlugin): MenuBridge {
  const quiet = (work: Promise<unknown>) => { void work.catch(() => {}); };
  return {
    arm: (options) => quiet(plugin.arm(options)),
    disarm: (id) => quiet(plugin.disarm({ id })),
    resolve: (id, content) => quiet(plugin.resolve({ id, content })),
    onEvent: (listener) => unsubscribe([plugin.addListener("menu", listener)]),
  };
}

/** Which way the app may turn (ios/App/App/AppViewController.swift). */
interface OrientationPlugin {
  allowLandscape(options: { on: boolean }): Promise<void>;
  rotate(options: { to: "portrait" | "landscape" }): Promise<void>;
}
const DuskOrientation = registerPlugin<OrientationPlugin>("DuskOrientation");

/** ActivityKit and the Live Activity's buttons (ios/App/App/TurnActivityPlugin.swift). */
interface TurnActivityPlugin {
  start(options: { attributes: TurnActivityAttributes; state: TurnActivityState }): Promise<{ id?: string }>;
  update(options: { id: string; state: TurnActivityState }): Promise<void>;
  end(options: { id: string; state: TurnActivityState; now?: boolean }): Promise<void>;
  list(): Promise<{ activities: Array<{ id: string; botId: string; threadId: string; startedAt: number }> }>;
  lineKey(): Promise<{ key?: string }>;
  addListener(event: "token", listener: (event: { id: string; threadId: string; token: string; startedAt: number }) => void): Promise<PluginListenerHandle>;
  addListener(event: "startToken", listener: (event: { token: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: "action", listener: (event: NativeAction) => void): Promise<PluginListenerHandle>;
}
const DuskTurnActivity = registerPlugin<TurnActivityPlugin>("DuskTurnActivity");

interface NotificationsPlugin {
  setViewing(options: { threadId: string | null }): Promise<void>;
  delivered(): Promise<{ notifications: DeliveredNotification[] }>;
  remove(options: { ids: string[] }): Promise<void>;
  setBadge(options: { count: number }): Promise<void>;
  /** the X25519 key a push's preview is sealed to; absent where the system has no X25519 (Android before 12) */
  previewKey(): Promise<{ key?: string }>;
  cacheAvatars(options: { avatars: NotificationAvatar[] }): Promise<void>;
  /** android: taps on the notifications the app drew, kept from before the page listened */
  takeOpened(): Promise<{ actions: NativeAction[] }>;
  addListener(event: "action", listener: (event: NativeAction) => void): Promise<PluginListenerHandle>;
}
const DuskNotifications = registerPlugin<NotificationsPlugin>("DuskNotifications");
/** android only (android/.../PushSetupPlugin.java): whether the build carries a Firebase config, without which push
 * registration crashes the app */
const DuskPushSetup = registerPlugin<{ configured(): Promise<{ configured: boolean }> }>("DuskPushSetup");
const DuskHaptics = registerPlugin<{ play(options: { kind: string }): Promise<void> }>("DuskHaptics");
interface ShortcutsPlugin {
  setBots(options: { place: string; placeName: string; bots: ShortcutBot[]; places: string[] }): Promise<void>;
  forget(): Promise<void>;
  take(): Promise<{ actions: unknown[] }>;
  addListener(event: "arrived", listener: () => void): Promise<PluginListenerHandle>;
}
const DuskShortcuts = registerPlugin<ShortcutsPlugin>("DuskShortcuts");

/** Each run the native inbox holds goes to `listener` once; a run made before the page loaded is waiting there. */
function shortcutsBridge(): ShortcutsBridge {
  return {
    setBots: (update) => { void DuskShortcuts.setBots(update).catch(() => {}); },
    forget: () => { void DuskShortcuts.forget().catch(() => {}); },
    onAction(listener) {
      const take = () => void DuskShortcuts.take().then(({ actions }) => {
        for (const raw of actions) { const action = shortcutAction(raw); if (action) listener(action); }
      }).catch(() => {});
      const stop = unsubscribe([DuskShortcuts.addListener("arrived", take)]);
      take();
      return stop;
    },
  };
}
/** android only (android/.../InsetsPlugin.java): the window's insets edge to edge, and the keyboard's for the page */
interface InsetsPlugin {
  setMode(options: { ride: boolean }): Promise<void>;
  setBars(options: { status: "dark" | "light"; ground: string; camera?: boolean }): Promise<void>;
  setBackGesture(options: { on: boolean }): Promise<void>;
  addListener(event: "keyboard", listener: (event: { height: number; settled: boolean; duration?: number; at?: number }) => void): Promise<PluginListenerHandle>;
  addListener(event: "back", listener: (event: { phase: "start" | "progress" | "cancel" | "commit"; progress?: number; edge?: "left" | "right" }) => void): Promise<PluginListenerHandle>;
}
const DuskInsets = registerPlugin<InsetsPlugin>("DuskInsets");
/** android only (android/.../SseStreamPlugin.java): native HttpURLConnection streaming for cross-origin
 * SSE (/api/events) and relay NDJSON (/to-app?wait=25&stream=1) reads that Android WebView blocks as mixed content
 * or CORS preflights from https://localhost. */
export interface StreamPlugin {
  open(options: {
    id: string;
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    connectTimeout?: number;
    /** ios: fail a stream whose response head has not come in this many ms */
    headTimeout?: number;
    readTimeout?: number;
    stream?: boolean;
    followRedirects?: boolean;
  }): Promise<{ status: number; headers: Record<string, string>; body?: string }>;
  close(options: { id: string }): Promise<void>;
  addListener(event: "chunk", listener: (event: { id: string; data: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: "end", listener: (event: { id: string; error?: string }) => void): Promise<PluginListenerHandle>;
}
const DuskStream = registerPlugin<StreamPlugin>("DuskStream");

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** The event stream and a relay read write their head as soon as they open (the server's hello, the relay's first line):
 * a dial that has not heard it in this long is a dead connection. Other streams, a browser view's, may wait for a browser
 * to start before their head. */
const STREAM_CONNECT_MS = 10_000;
const STREAM_HEAD_GRACE_MS = 2_000;

export function createNativeStreamFetch(plugin: StreamPlugin, webFetch?: typeof fetch): typeof fetch {
  let nextId = 0;
  let listening: Promise<void> | null = null;
  const active = new Map<string, { chunk(data: string): void; end(error?: string): void }>();
  const ensureListeners = () => {
    listening ??= Promise.all([
      plugin.addListener("chunk", ({ id, data }) => active.get(id)?.chunk(data)),
      plugin.addListener("end", ({ id, error }) => active.get(id)?.end(error)),
    ]).then(() => {}).catch((error) => {
      listening = null;
      throw error;
    });
    return listening;
  };
  return async (input, init) => {
    const request = new Request(input, init);
    let parsed = new URL(request.url);
    const pageOrigin = typeof window !== "undefined" ? window.location?.origin : "";
    // Capacitor 8's iOS scheme handler forwards the WebView's Origin header on /_capacitor_http_interceptor_;
    // when running against a dev server (http://...), unwrap and send via native DuskStream without Origin.
    if (pageOrigin.startsWith("http://") && parsed.pathname === "/_capacitor_http_interceptor_") {
      const target = parsed.searchParams.get("u");
      if (target && /^https?:\/\//i.test(target)) parsed = new URL(target);
    }
    const sameOrigin = Boolean(pageOrigin) && parsed.origin === pageOrigin;
    if (webFetch && ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || sameOrigin)) {
      return webFetch(input, init);
    }
    request.signal.throwIfAborted();
    await ensureListeners();
    request.signal.throwIfAborted();
    const id = `s${++nextId}`;
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => { headers[key] = value; });
    const rawBody = request.body ? new Uint8Array(await request.arrayBuffer()) : null;
    request.signal.throwIfAborted();
    let streamController: ReadableStreamDefaultController<Uint8Array> | null = null;
    let rejectOpen: ((reason: unknown) => void) | null = null;
    let finished = false;
    const onAbort = () => {
      const reason = request.signal.reason ?? new DOMException("Aborted", "AbortError");
      cleanup(true);
      rejectOpen?.(reason);
      try { streamController?.error(reason); } catch {}
    };
    const cleanup = (closeRemote: boolean) => {
      if (finished) return;
      finished = true;
      request.signal.removeEventListener("abort", onAbort);
      active.delete(id);
      if (closeRemote) void plugin.close({ id }).catch(() => {});
    };
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        streamController = controller;
        active.set(id, {
          chunk(data) {
            if (finished) return;
            try { controller.enqueue(fromBase64(data)); } catch {}
          },
          end(error) {
            if (finished) return;
            cleanup(false);
            try {
              if (error) controller.error(new TypeError(error));
              else controller.close();
            } catch {}
          },
        });
      },
      cancel() {
        cleanup(true);
      },
    });
    request.signal.addEventListener("abort", onAbort, { once: true });
    const accept = (request.headers.get("accept") ?? "").toLowerCase();
    const isStream =
      accept.includes("text/event-stream") ||
      accept.includes("application/x-ndjson") ||
      parsed.pathname.endsWith("/api/events") ||
      parsed.pathname.endsWith("/stream") ||
      parsed.searchParams.get("stream") === "1";
    const promptHead = parsed.pathname.endsWith("/api/events") || parsed.searchParams.get("stream") === "1";
    try {
      const openPromise = plugin.open({
        id,
        url: parsed.toString(),
        method: request.method,
        headers,
        connectTimeout: isStream ? STREAM_CONNECT_MS : 8_000,
        ...(promptHead ? { headTimeout: STREAM_CONNECT_MS } : {}),
        stream: isStream,
        followRedirects: request.redirect !== "error" && request.redirect !== "manual",
        ...(rawBody && rawBody.length ? { body: toBase64(rawBody) } : {}),
      });
      let headTimer: ReturnType<typeof setTimeout> | undefined;
      const abortPromise = new Promise<never>((_, reject) => {
        rejectOpen = reject;
        if (request.signal.aborted) {
          reject(request.signal.reason ?? new DOMException("Aborted", "AbortError"));
        }
        if (promptHead) headTimer = setTimeout(() => reject(new TypeError("The stream did not open in time")), STREAM_CONNECT_MS + STREAM_HEAD_GRACE_MS);
      });
      const opened = await Promise.race([openPromise, abortPromise]).finally(() => clearTimeout(headTimer));
      const { status, headers: resHeaders, body: inlineBody } = opened;
      if (request.signal.aborted) {
        cleanup(true);
        throw request.signal.reason ?? new DOMException("Aborted", "AbortError");
      }
      if (request.redirect === "error" && status >= 300 && status < 400) {
        cleanup(true);
        throw new TypeError(`Unexpected redirect (HTTP ${status})`);
      }
      const nullBody = status === 204 || status === 205 || status === 304 || request.method === "HEAD";
      if (typeof inlineBody === "string") {
        cleanup(false);
        return new Response(nullBody ? null : fromBase64(inlineBody), { status, headers: resHeaders });
      }
      if (nullBody) cleanup(true);
      return new Response(nullBody ? null : stream, { status, headers: resHeaders });
    } catch (error) {
      cleanup(true);
      if (request.signal.aborted) throw request.signal.reason ?? error;
      if (error instanceof TypeError) throw error;
      const msg = error instanceof Error ? error.message : typeof error === "string" ? error : "Network request failed";
      throw new TypeError(msg);
    }
  };
}


async function groundHex(): Promise<string> {
  const { cssHex } = await import("@/mobile/native-glass");
  const root = document.querySelector(".dusk-mobile") ?? document.documentElement;
  return cssHex(getComputedStyle(root).getPropertyValue("--color-app")) ?? "";
}

function turnActivityBridge(): TurnActivityBridge {
  return {
    async start(attributes, state) { return (await DuskTurnActivity.start({ attributes, state })).id ?? null; },
    update: (id, state) => DuskTurnActivity.update({ id, state }),
    end: (id, state, now) => DuskTurnActivity.end({ id, state, ...(now ? { now } : {}) }),
    list: async () => (await DuskTurnActivity.list()).activities,
    onToken: (listener) => unsubscribe([DuskTurnActivity.addListener("token", listener)]),
    onStartToken: (listener) => unsubscribe([DuskTurnActivity.addListener("startToken", ({ token }) => listener(token))]),
    lineKey: async () => (await DuskTurnActivity.lineKey()).key ?? null,
  };
}


export function orientationBridge(plugin: OrientationPlugin): OrientationBridge {
  return {
    allowLandscape: (on) => { void plugin.allowLandscape({ on }).catch(() => {}); },
    rotate: (to) => { void plugin.rotate({ to }).catch(() => {}); },
  };
}

const UNSUPPORTED = new Set(["recognizer-unavailable", "unsupported-locale"]);
// android has no separate speech permission, so `speech` is absent there
const speechAllowed = (state: SpeechPermissions) => state.microphone === "granted" && (state.speech === undefined || state.speech === "granted");

/** The VoiceBridge over the native recognizer. Permissions are asked on the first start; a refusal ends the session.
 * The recognizers only end a session when asked, so a call's `endpointMs` is kept here: that long with no new words
 * finishes the turn. */
export function phoneVoiceOut(plugin: VoicePlugin): DeviceSpeaker {
  let next = 0;
  const starts = new Map<number, () => void>();
  let listening: Promise<unknown> | undefined;
  const listen = () => listening ??= plugin.addListener("start", (event) => {
    const started = typeof event.id === "number" ? starts.get(event.id) : undefined;
    if (event.id !== undefined) starts.delete(event.id);
    started?.();
  }).catch(() => { listening = undefined; });
  return {
    async speak(text, { language, rate, onStart } = {}) {
      const id = (next += 1);
      if (onStart) starts.set(id, onStart);
      try {
        await listen();
        const { status } = await plugin.speak({ text, id, ...(language ? { language } : {}), ...(rate ? { rate } : {}) });
        return status === "done" || status === "stopped" ? status : "failed";
      } catch {
        return "failed";
      } finally {
        starts.delete(id);
      }
    },
    stop() {
      starts.clear();
      void plugin.stop().catch(() => {});
    },
  };
}

export function phoneSpeech(plugin: SpeechPlugin): VoiceBridge {
  const events = createVoiceEvents();
  let session = 0;
  let live = false;
  let listening: Promise<unknown> | undefined;
  let endpointMs = 0;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const hold = () => {
    if (quiet !== undefined) clearTimeout(quiet);
    quiet = undefined;
  };
  const ours = (event: { session?: number }) => live && event.session === session;
  const ended = (info: VoiceEnd) => {
    hold();
    live = false;
    events.end(info);
  };
  const finish = async () => {
    hold();
    if (!live) return;
    try {
      await plugin.finish();
    } catch {
      if (live) ended({ code: 0, reason: "completed" });
    }
  };
  const listen = () => listening ??= Promise.all([
    plugin.addListener("transcript", (event) => {
      if (!ours(event) || typeof event.text !== "string") return;
      const partial = event.partial !== false;
      events.transcript({ partial, text: event.text });
      hold();
      if (partial && endpointMs > 0 && event.text.trim()) quiet = setTimeout(() => void finish(), endpointMs);
    }),
    plugin.addListener("level", (event) => {
      if (ours(event) && typeof event.level === "number") events.level(Math.min(1, Math.max(0, event.level)));
    }),
    plugin.addListener("end", (event) => {
      if (ours(event)) ended({ code: typeof event.code === "number" ? event.code : 1, reason: event.reason });
    }),
  ]).catch((error) => {
    listening = undefined;
    throw error;
  });

  return {
    async speechStart(options) {
      session += 1;
      live = false;
      hold();
      endpointMs = options?.endpointMs && options.endpointMs > 0 ? options.endpointMs : 0;
      const mine = session;
      try {
        await listen();
        let state = await plugin.checkPermissions();
        if (!speechAllowed(state)) state = await plugin.requestPermissions();
        if (mine !== session) return;
        if (!speechAllowed(state)) return ended({ code: 1, reason: "microphone-blocked" });
      } catch {
        if (mine === session) ended({ code: 1, reason: "recognition-error" });
        return;
      }
      live = true;
      try {
        await plugin.start({ locale: options?.locale, session: mine, ...(options?.vocabulary?.length ? { vocabulary: options.vocabulary.slice(0, 100) } : {}) });
      } catch (error) {
        if (mine !== session || !live) return;
        const code = (error as { code?: unknown } | null)?.code;
        const reason = typeof code === "string" && code ? code : "recognition-error";
        ended({ code: UNSUPPORTED.has(reason) ? 2 : 1, reason });
      }
    },
    async speechStop() {
      session += 1;
      live = false;
      hold();
      await plugin.stop().catch(() => {});
    },
    speechFinish: finish,
    onSpeechTranscript: events.onSpeechTranscript,
    onSpeechEnd: events.onSpeechEnd,
    onSpeechLevel: events.onSpeechLevel,
  };
}

/** What a live scan needs of whichever scanner the platform has. */
export interface ScanDriver {
  permission(): Promise<string>;
  request(): Promise<string>;
  openSettings(): Promise<void>;
  listen(onCode: (text: string | undefined) => void, onError: (message: string) => void, onAction?: (key: string) => void): Promise<PluginListenerHandle[]>;
  /** with an overlay a scanner may draw the whole screen itself, and says so */
  start(overlay?: ScanOverlay): Promise<{ fullScreen?: boolean } | void>;
  busy?(on: boolean, label?: string): Promise<void>;
  stop(): Promise<void>;
  torchAvailable(): Promise<boolean>;
  torch(on: boolean): Promise<void>;
}

const iosScanner: ScanDriver = {
  permission: async () => (await QrScanner.checkPermissions()).camera,
  request: async () => (await QrScanner.requestPermissions()).camera,
  openSettings: () => QrScanner.openSettings(),
  listen: async (onCode, _onError, onAction) => [
    await QrScanner.addListener("codeScanned", ({ text }) => onCode(text)),
    await QrScanner.addListener("scannerAction", ({ key }) => { if (typeof key === "string") onAction?.(key); }),
  ],
  start: async (overlay) => (await QrScanner.startScan(overlay ? { overlay } : undefined)) ?? undefined,
  busy: (busy, label) => QrScanner.setBusy({ busy, label }),
  stop: () => QrScanner.stopScan(),
  torchAvailable: async () => (await QrScanner.isTorchAvailable()).available,
  torch: (on) => QrScanner.setTorch({ on }),
};

const androidScanner: ScanDriver = {
  permission: async () => (await BarcodeScanner.checkPermissions()).camera,
  request: async () => (await BarcodeScanner.requestPermissions()).camera,
  openSettings: () => BarcodeScanner.openSettings(),
  listen: async (onCode, onError) => [
    await BarcodeScanner.addListener("barcodesScanned", ({ barcodes }) => onCode(barcodes.find((one) => typeof one?.rawValue === "string" && one.rawValue.length > 0)?.rawValue)),
    await BarcodeScanner.addListener("scanError", ({ message }) => onError(message)),
  ],
  start: async () => { await BarcodeScanner.startScan({ formats: [BarcodeFormat.QrCode], resolution: Resolution["1920x1080"] }); },
  stop: () => BarcodeScanner.stopScan(),
  torchAvailable: async () => (await BarcodeScanner.isTorchAvailable()).available,
  torch: (on) => (on ? BarcodeScanner.enableTorch() : BarcodeScanner.disableTorch()),
};

/** One live scan under the page's own viewfinder: the camera draws behind the web view while `mobile-scanning` is on. */
export function scannerCamera(driver: ScanDriver, scanning: (on: boolean) => void = setScanning): CameraScanner {
  return {
    permission: async () => cameraPermission(await driver.permission()),
    request: async () => cameraPermission(await driver.request()),
    openSettings: () => driver.openSettings(),
    async start({ onCode, onError, overlay, onAction }) {
      let handles: PluginListenerHandle[] = [];
      const deliver = distinctCodes(onCode);
      let stopped = false;
      let stopping: Promise<void> | undefined;
      let torchOn = false;
      let torchPending = Promise.resolve();
      const stop = () => {
        if (stopping) return stopping;
        stopped = true;
        scanning(false);
        stopping = (async () => {
          try {
            await Promise.allSettled(handles.map((handle) => handle.remove()));
            await torchPending.catch(() => {});
            if (torchOn) await driver.torch(false).catch(() => {});
            await driver.stop();
          } finally {
            scanning(false);
          }
        })();
        return stopping;
      };
      try {
        scanning(true);
        handles = await driver.listen(
          (text) => { if (!stopped) deliver(text); },
          (message) => { if (!stopped) onError?.(message); },
          (key) => { if (!stopped) onAction?.(key); },
        );
        const fullScreen = Boolean((await driver.start(overlay))?.fullScreen);
        // the system's own scanner covers the page, which stays as it is under it
        if (fullScreen) scanning(false);
        const available = !fullScreen && await driver.torchAvailable();
        const busy = driver.busy;
        return {
          stop,
          fullScreen,
          busy: fullScreen && busy ? (on, label) => { if (!stopped) void busy(on, label).catch(() => {}); } : undefined,
          torch: available ? {
            set(on) {
              if (stopped) return Promise.resolve();
              torchPending = torchPending.catch(() => {}).then(async () => {
                if (stopped) return;
                await driver.torch(on);
                torchOn = on;
              });
              return torchPending;
            },
          } : undefined,
        };
      } catch (error) {
        await stop().catch(() => {});
        throw error;
      }
    },
  };
}

type PendingHandle = Promise<PluginListenerHandle>;
let overlayReady: Promise<void> | undefined;
let streamInstalled = false;
let cleartextGuarded = false;

export function cameraPermission(value: string): CameraPermission {
  return value === "granted" || value === "limited" ? "granted" : value === "denied" ? "denied" : "prompt";
}

export function distinctCodes(onCode: (text: string) => void): (text: string | undefined) => void {
  const seen = new Set<string>();
  return (text) => {
    if (typeof text !== "string" || seen.has(text)) return;
    seen.add(text);
    onCode(text);
  };
}

function unsubscribe(handles: PendingHandle[]): () => void {
  for (const handle of handles) void handle.catch(() => {});
  return () => {
    for (const handle of handles) void handle.then((value) => value.remove()).catch(() => {});
  };
}

function setScanning(on: boolean) {
  document.documentElement.classList.toggle("mobile-scanning", on);
  paintBars?.();
}

/** Android: puts the bars' icons and the window's ground in step with the page, and with a live scan over it. */
let paintBars: (() => void) | null = null;

async function ensureBarcodeModule(): Promise<boolean> {
  if ((await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable()).available) return true;
  return new Promise((resolve) => {
    const handles: PendingHandle[] = [];
    let settled = false;
    const finish = (available: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      unsubscribe(handles)();
      resolve(available);
    };
    const timeout = setTimeout(() => finish(false), 60_000);
    void (async () => {
      handles.push(BarcodeScanner.addListener("googleBarcodeScannerModuleInstallProgress", ({ state }) => {
        if (state === GoogleBarcodeScannerModuleInstallState.COMPLETED) finish(true);
        else if (state === GoogleBarcodeScannerModuleInstallState.CANCELED || state === GoogleBarcodeScannerModuleInstallState.FAILED) finish(false);
      }));
      await Promise.all(handles);
      if (settled) return;
      await BarcodeScanner.installGoogleBarcodeScannerModule();
      if ((await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable()).available) finish(true);
    })().catch(() => finish(false));
  });
}

export async function nativePlatform(): Promise<MobilePlatform> {
  const kind = Capacitor.getPlatform() as "ios" | "android";
  if (kind === "android") {
    overlayReady ??= StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  } else {
    // WKWebView draws a form bar (previous, next, Done) over the keyboard; a chat has one field and its own send
    void Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => {});
  }
  if (!streamInstalled && Capacitor.isPluginAvailable("DuskStream")) {
    streamInstalled = true;
    const win = window as Window & { CapacitorWebFetch?: typeof fetch };
    const origWebFetch = (win.CapacitorWebFetch ?? window.fetch).bind(window);
    win.CapacitorWebFetch = createNativeStreamFetch(DuskStream, origWebFetch);
  }
  if (kind === "android" && !cleartextGuarded) {
    cleartextGuarded = true;
    const win = window as Window & { CapacitorWebFetch?: typeof fetch };
    const base = () => window.location.href;
    window.fetch = guardCleartext(window.fetch.bind(window), base);
    if (win.CapacitorWebFetch) win.CapacitorWebFetch = guardCleartext(win.CapacitorWebFetch, base);
  }
  // a plugin that never answers must not hold the first paint: each startup read gets two seconds
  const bounded = <T,>(work: Promise<T>, label: string): Promise<T | undefined> => new Promise((resolve) => {
    const timer = setTimeout(() => { console.warn(`startup: ${label} did not answer`); resolve(undefined); }, 2000);
    work.then(resolve, () => resolve(undefined)).finally(() => clearTimeout(timer));
  });
  // only what the first render reads waits (the app's version, the status bar, the system chrome's mode, glass, menu,
  // push); the launch link and a scan left running by a reloaded page finish behind it
  const launchRead = bounded(App.getLaunchUrl(), "launch url");
  if (kind === "ios" && Capacitor.isPluginAvailable("QrScanner")) void bounded(QrScanner.stopScan(), "scanner");
  const [info, chrome, , , glass, menu, pushSetup] = await Promise.all([
    bounded(App.getInfo(), "app info"),
    bounded(kind === "ios" && Capacitor.isPluginAvailable("DuskChrome") ? DuskChrome.reset().then(() => DuskChrome.info()) : Promise.resolve(undefined), "chrome"),
    bounded(kind === "ios" && Capacitor.isPluginAvailable("DuskControls") ? DuskControls.reset() : Promise.resolve(), "controls"),
    bounded(overlayReady ?? Promise.resolve(), "status bar"),
    kind === "ios" && Capacitor.isPluginAvailable("DuskGlass") ? bounded(DuskGlass.clear().then(() => DuskGlass.supported(), () => DuskGlass.supported()), "glass") : undefined,
    kind === "ios" && Capacitor.isPluginAvailable("DuskMenu") ? bounded(DuskMenu.supported(), "menu") : undefined,
    kind === "android" && Capacitor.isPluginAvailable("DuskPushSetup") ? bounded(DuskPushSetup.configured(), "push setup") : undefined,
  ]);
  const pushOn = kind === "ios" || Boolean(pushSetup?.configured);
  let pendingLaunchUrl: string | undefined;
  void launchRead.then((launch) => { pendingLaunchUrl = launch?.url; });
  const prefs: MobilePlatform["prefs"] = {
    get: async (key) => (await Preferences.get({ key })).value,
    set: (key, value) => Preferences.set({ key, value }),
    remove: (key) => Preferences.remove({ key }),
    keys: async () => (await Preferences.keys()).keys,
  };
  const secrets = keychainSecrets({
    store: {
      get: async (key) => { const { data } = await keystore.internalGetItem({ prefixedKey: key, sync: false }); return typeof data === "string" ? data : null; },
      set: (key, value, access) => keystore.internalSetItem({ prefixedKey: key, data: value, sync: false, ...(access === undefined ? {} : { access }) }),
      remove: async (key) => { await keystore.internalRemoveItem({ prefixedKey: key, sync: false }); },
    },
    prefix: SECRET_PREFIX, ios: kind === "ios", active: async () => (await App.getState()).isActive, prefs,
  });
  const legacySecrets: MobilePlatform["legacySecrets"] = {
    keys: async () => (await keystore.internalGetPrefixedKeys({ prefix: LEGACY_SECRET_PREFIX, sync: false })).keys
      .filter((key) => key.startsWith(LEGACY_SECRET_PREFIX)).map((key) => key.slice(LEGACY_SECRET_PREFIX.length)),
    get: async (key) => {
      const { data } = await keystore.internalGetItem({ prefixedKey: LEGACY_SECRET_PREFIX + key, sync: false });
      return typeof data === "string" ? data : null;
    },
    remove: async (key) => { await keystore.internalRemoveItem({ prefixedKey: LEGACY_SECRET_PREFIX + key, sync: false }); },
  };
  const speech = Capacitor.isPluginAvailable("DuskSpeech");
  const voice = Capacitor.isPluginAvailable("DuskVoice");
  const turnActivityOn = kind === "ios" && Capacitor.isPluginAvailable("DuskTurnActivity");
  const notificationsOn = Capacitor.isPluginAvailable("DuskNotifications");
  const taps = createNotificationTaps();
  // one native listener, added before the page's: a cold start hands its tap only to the first
  if (pushOn) void PushNotifications.addListener("pushNotificationActionPerformed", ({ actionId, inputValue, notification }) => {
    taps.feed({ actionId, ...(inputValue ? { inputValue } : {}), data: notification.data ?? {} });
  }).catch(() => {});
  if (notificationsOn && kind === "android") {
    void DuskNotifications.addListener("action", taps.feed)
      .then(() => DuskNotifications.takeOpened())
      .then(({ actions }) => { for (const action of actions) taps.feed(action); })
      .catch(() => {});
  }
  const insetsOn = kind === "android" && Capacitor.isPluginAvailable("DuskInsets");
  const backs: Array<() => boolean> = [];
  let backButton: Promise<PluginListenerHandle> | undefined;
  const atRoot = new WeakSet<() => boolean>();
  let backOn = true;
  let gestureOwner: (() => boolean) | null = null;
  let gestureOn = false;
  const gestures: Array<(event: BackGestureEvent) => boolean> = [];
  const backRoute = () => {
    const gesture = insetsOn && Boolean(gestureOwner) && backs.at(-1) === gestureOwner;
    if (gesture !== gestureOn) {
      gestureOn = gesture;
      void DuskInsets.setBackGesture({ on: gesture }).catch(() => {});
    }
    const on = backs.some((one) => !atRoot.has(one));
    if (kind !== "android" || on === backOn) return;
    backOn = on;
    void App.toggleBackButtonHandler({ enabled: on }).catch(() => {});
  };
  if (insetsOn) {
    void DuskInsets.addListener("back", ({ phase, progress, edge }) => {
      const event: BackGestureEvent = phase === "start" || phase === "progress" ? { phase, progress: progress ?? 0, edge } : { phase };
      const taken = gestures.reduce((any, listener) => listener(event) || any, false);
      if (phase === "commit" && !taken && !handleBack(backs)) void App.minimizeApp().catch(() => {});
    }).catch(() => {});
  }
  if (kind === "ios" && Capacitor.isPluginAvailable("DuskPicker")) {
    setNativeAttach({
      photos: async () => pickedPhotos(await DuskPicker.photos({ multiple: true, maxBytes: FILE_MAX_BYTES, labels: pickerLabels(), source: composerSourceFrame() })),
      files: async () => nativeFiles((await DuskPicker.files({ multiple: true })).files),
      camera: async () => pickedPhotos(await DuskPicker.camera({ maxBytes: FILE_MAX_BYTES, labels: pickerLabels(), source: composerSourceFrame() })),
    });
  }
  registerPhoneVoice({
    os: kind,
    speech: speech ? phoneSpeech(DuskSpeech) : undefined,
    voice: voice ? phoneVoiceOut(DuskVoice) : undefined,
    secrets,
    prefs,
    openSettings: speech ? () => DuskSpeech.openSettings() : undefined,
  });

  return {
    kind,
    native: true,
    appVersion: info?.version || __APP_VERSION__,
    deviceName: () => kind === "ios" ? "iPhone" : "Android phone",
    glass: glass?.supported ? glassBridge(DuskGlass, glass) : undefined,
    menu: menu?.supported ? menuBridge(DuskMenu) : undefined,
    orientation: Capacitor.isPluginAvailable("DuskOrientation") ? orientationBridge(DuskOrientation) : undefined,
    haptic(type) {
      if (Capacitor.isPluginAvailable("DuskHaptics")) { void DuskHaptics.play({ kind: type }).catch(() => {}); return; }
      void (async () => {
        switch (type) {
          case "light": case "soft":
            await Haptics.impact({ style: ImpactStyle.Light });
            break;
          case "medium":
            await Haptics.impact({ style: ImpactStyle.Medium });
            break;
          case "selection":
            await Haptics.selectionStart();
            await Haptics.selectionChanged();
            await Haptics.selectionEnd();
            break;
          case "error":
            await Haptics.notification({ type: NotificationType.Warning });
            break;
          case "success":
            await Haptics.notification({ type: NotificationType.Success });
        }
      })().catch(() => {});
    },
    onKeyboard(listener) {
      if (insetsOn) {
        return unsubscribe([DuskInsets.addListener("keyboard", ({ height, settled, duration, at }) => listener({ height, phase: settled ? "did" : "will", duration, at }))]);
      }
      const settled = [
        Keyboard.addListener("keyboardDidShow", ({ keyboardHeight }) => listener({ height: keyboardHeight, phase: "did" })),
        Keyboard.addListener("keyboardDidHide", () => listener({ height: 0, phase: "did" })),
      ];
      // with the glass chrome a move comes from the notification the native composer rides, with its timing
      if (glass?.supported) {
        return unsubscribe([...settled, DuskGlass.addListener("glass", (event) => {
          if (event.type === "keyboard") listener({ height: event.height, phase: event.settled ? "did" : "will", duration: event.duration, at: event.at, lift: event.lift });
        })]);
      }
      return unsubscribe([
        ...settled,
        Keyboard.addListener("keyboardWillShow", ({ keyboardHeight }) => listener({ height: keyboardHeight, phase: "will" })),
        Keyboard.addListener("keyboardWillHide", () => listener({ height: 0, phase: "will" })),
      ]);
    },
    hideKeyboard() {
      void Keyboard.hide().catch(() => {});
    },
    keyboardMode: insetsOn ? (ride) => { void DuskInsets.setMode({ ride }).catch(() => {}); } : undefined,
    setStatusBar(style) {
      if (insetsOn) {
        paintBars = () => {
          const camera = document.documentElement.classList.contains("mobile-scanning");
          void groundHex().then((ground) => DuskInsets.setBars({ status: style, ground, camera })).catch(() => {});
        };
        paintBars();
        return;
      }
      void StatusBar.setStyle({ style: style === "dark" ? Style.Light : Style.Dark }).catch(() => {});
    },
    setAppearance: kind === "ios" && Capacitor.isPluginAvailable("DuskAppearance") ? (scheme) => { void DuskAppearance.set({ scheme }).catch(() => {}); } : undefined,
    onBack(listener) {
      backs.push(listener);
      backButton ??= App.addListener("backButton", () => {
        if (!handleBack(backs) && kind === "android") void App.minimizeApp().catch(() => {});
      });
      backRoute();
      return () => { const at = backs.indexOf(listener); if (at >= 0) backs.splice(at, 1); backRoute(); };
    },
    backGesture(listener, on) {
      gestureOwner = on ? listener : gestureOwner === listener ? null : gestureOwner;
      backRoute();
    },
    onBackGesture(listener) {
      gestures.push(listener);
      return () => { const at = gestures.indexOf(listener); if (at >= 0) gestures.splice(at, 1); };
    },
    backAtRoot(listener, root) {
      if (root) atRoot.add(listener);
      else atRoot.delete(listener);
      backRoute();
    },
    onAppUrl(listener) {
      // a universal link (https://dusk.bot/m/...) arrives as the app link it stands for
      const stop = unsubscribe([App.addListener("appUrlOpen", ({ url }) => listener(appLinkFromUniversal(url) ?? url))]);
      let stopped = false;
      void launchRead.then(() => {
        if (!stopped && pendingLaunchUrl && listener(appLinkFromUniversal(pendingLaunchUrl) ?? pendingLaunchUrl)) pendingLaunchUrl = undefined;
      });
      return () => { stopped = true; stop(); };
    },
    onResume(listener) {
      return unsubscribe([App.addListener("resume", listener)]);
    },
    onPause(listener) {
      return unsubscribe([App.addListener("pause", listener)]);
    },
    onNetworkChange(listener) {
      let last: string | null = null;
      return unsubscribe([Network.addListener("networkStatusChange", ({ connected, connectionType }) => {
        const now = `${connected}:${connectionType}`;
        if (now !== last) { last = now; listener(); }
      })]);
    },
    prefs,
    secrets,
    legacySecrets,
    chrome: chrome?.native ? nativeChrome(DuskChrome, chrome.push === true) : undefined,
    controls: chrome?.native && Capacitor.isPluginAvailable("DuskControls") ? {
      place: async (id, control, place) => { try { return (await DuskControls.place({ id, ...control, ...place })).tracked === true; } catch { return false; } },
      trigger: async (id) => { try { return (await DuskControls.trigger({ id })).triggered === true; } catch { return false; } },
      remove: (id) => { void DuskControls.remove({ id }).catch(() => {}); },
      onChange: (listener) => unsubscribe([DuskControls.addListener("change", ({ id, selected, on, value }) => {
        const next = typeof selected === "number" ? selected : typeof on === "boolean" ? on : value;
        if (typeof id === "string" && next !== undefined) listener(id, next);
      })]),
    } : undefined,
    dialogs: kind === "ios" && Capacitor.isPluginAvailable("DuskDialog") ? nativeDialogs(DuskDialog) : undefined,
    showMenu: kind === "ios" && Capacitor.isPluginAvailable("DuskPulldown") ? async (anchor, items) => {
      try { return (await DuskPulldown.show({ ...anchor, items, cancel: t("mobile.settings.cancel") }))?.key ?? null; } catch { return null; }
    } : undefined,
    scanQr: kind === "android" ? async () => {
      try {
        let permission = await BarcodeScanner.checkPermissions();
        if (permission.camera !== "granted" && permission.camera !== "limited") permission = await BarcodeScanner.requestPermissions();
        if (permission.camera !== "granted" && permission.camera !== "limited") return null;
        if (!await ensureBarcodeModule()) return null;
        const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
        const text = barcodes[0]?.rawValue;
        return typeof text === "string" ? { text } : null;
      } catch {
        return null;
      }
    } : undefined,
    camera: kind === "ios" ? (Capacitor.isPluginAvailable("QrScanner") ? scannerCamera(iosScanner) : undefined) : scannerCamera(androidScanner),
    async readClipboard() {
      if (kind === "ios" && Capacitor.isPluginAvailable("DuskClipboard")) {
        try {
          const { text } = await DuskClipboard.read();
          return typeof text === "string" ? text : null;
        } catch {
          return null;
        }
      }
      try { return await navigator.clipboard?.readText() ?? null; } catch { return null; }
    },
    async writeClipboard(text) {
      if (kind === "ios" && Capacitor.isPluginAvailable("DuskClipboard")) {
        try {
          await DuskClipboard.write({ text });
          return true;
        } catch {}
      }
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch {}
      return false;
    },
    // Capacitor 8 hands a top-level navigation off the app's own origin to the system (Mail for mailto:); the in-app
    // browser view takes web pages only
    async openExternal(url) {
      if (!/^https?:/i.test(url)) { window.location.href = url; return; }
      if (kind === "ios") await DuskBrowser.open({ url });
      else await Browser.open({ url, presentationStyle: "popover" });
    },
    closeBrowser() { void (kind === "ios" ? DuskBrowser : Browser).close().catch(() => {}); },
    share: async (data) => { await Share.share(data); },
    shareFile: Capacitor.isPluginAvailable("Filesystem") ? shareFileNatively : undefined,
    appleSignIn: kind === "ios" && Capacitor.isPluginAvailable("AppleSignIn") ? async (nonceHash) => {
      try { return await AppleSignIn.signIn({ nonce: nonceHash }); } catch (error) {
        if ((error as { code?: unknown }).code === "canceled") return null;
        throw error;
      }
    } : undefined,
    registerPush: pushOn ? async (options) => {
      try {
        const asked = (await PushNotifications.checkPermissions()).receive;
        if (asked === "denied" || (asked !== "granted" && !options?.prompt)) return null;
        if (asked !== "granted" && (await PushNotifications.requestPermissions()).receive !== "granted") return null;
        return await new Promise<{ token: string; platform: "apns" | "fcm" } | null>((resolve) => {
          const handles: PendingHandle[] = [];
          let settled = false;
          const finish = (value: { token: string; platform: "apns" | "fcm" } | null) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            unsubscribe(handles)();
            resolve(value);
          };
          const timeout = setTimeout(() => finish(null), 15_000);
          void (async () => {
            handles.push(PushNotifications.addListener("registration", ({ value }) => finish({ token: value, platform: kind === "ios" ? "apns" : "fcm" })));
            handles.push(PushNotifications.addListener("registrationError", () => finish(null)));
            await Promise.all(handles);
            if (!settled) await PushNotifications.register();
          })().catch(() => finish(null));
        });
      } catch {
        return null;
      }
    } : undefined,
    pushPermission: pushOn ? async () => {
      try {
        const { receive } = await PushNotifications.checkPermissions();
        return receive === "granted" || receive === "denied" ? receive : "prompt";
      } catch {
        return "prompt";
      }
    } : undefined,
    requestPushPermission: pushOn ? async () => {
      const { receive } = await PushNotifications.requestPermissions();
      return receive === "granted" || receive === "denied" ? receive : "prompt";
    } : undefined,
    openPushSettings: pushOn ? (kind === "ios" ? iosScanner : androidScanner).openSettings : undefined,
    setViewingThread: notificationsOn ? (threadId) => { void DuskNotifications.setViewing({ threadId }).catch(() => {}); } : undefined,
    async deliveredNotifications() {
      try {
        return notificationsOn ? (await DuskNotifications.delivered()).notifications : [];
      } catch {
        return [];
      }
    },
    async removeDeliveredNotifications(ids) {
      if (!ids.length || !notificationsOn) return;
      try { await DuskNotifications.remove({ ids: [...ids] }); } catch {}
    },
    setBadge: notificationsOn ? (count) => { void DuskNotifications.setBadge({ count }).catch(() => {}); } : undefined,
    pushPreviewKey: notificationsOn ? async () => { try { return (await DuskNotifications.previewKey()).key ?? null; } catch { return null; } } : undefined,
    pushDraws: notificationsOn && kind === "android",
    cacheNotificationAvatars: notificationsOn ? async (avatars) => { try { await DuskNotifications.cacheAvatars({ avatars: [...avatars] }); } catch {} } : undefined,
    onNotificationOpen: (listener) => taps.onOpen(listener),
    onPushReceived: pushOn ? (listener) => unsubscribe([PushNotifications.addListener("pushNotificationReceived", ({ data }) => {
      const target = pushedChat(data ?? {});
      if (target) listener(target);
    })]) : undefined,
    launchOpens: () => taps.waiting() || Boolean(pendingLaunchUrl),
    onPhoneAction(listener) {
      const stops = [taps.onAction(listener)];
      if (kind === "ios" && Capacitor.isPluginAvailable("DuskTurnActivity")) stops.push(unsubscribe([DuskTurnActivity.addListener("action", listener)]));
      return () => { for (const stop of stops) stop(); };
    },
    turnActivity: turnActivityOn ? turnActivityBridge() : undefined,
    shortcuts: Capacitor.isPluginAvailable("DuskShortcuts") ? shortcutsBridge() : undefined,
  };
}
