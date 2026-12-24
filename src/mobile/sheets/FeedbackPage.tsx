import { useId, useRef, useState } from "react";
import { WorkingDots } from "@/components/WorkingIndicator";
import { friendlyError } from "@/lib/plain-error";
import { FEEDBACK_IMAGE_ACCEPT, FEEDBACK_MAX_IMAGES, feedbackImage, sendFeedback, type FeedbackFrom, type FeedbackImage } from "@/lib/feedback-sheet";
import { t } from "@/lib/i18n";
import type { BannerProblem } from "@/lib/place-banner";
import { ApiError } from "@/state/api";
import type { LocaleKey } from "@/locales";
import { ImagePlus, X } from "../../icons";
import { haptic } from "../haptics";
import { Sheet } from "../Sheet";
import { SettingsSection } from "./SettingsRow";

const PROBLEM: Readonly<Record<BannerProblem, LocaleKey>> = { format: "placeLook.imageFormat", read: "placeLook.imageRead", size: "placeLook.imageSize" };
const PLATFORM_NAMES = { ios: "iOS", android: "Android", web: "phone web" } as const;

export const feedbackPlatform = (kind: keyof typeof PLATFORM_NAMES) => PLATFORM_NAMES[kind];

// what was typed survives Back for the rest of the session; a send that went clears it
const draft: { text: string; images: FeedbackImage[] } = { text: "", images: [] };

/** Settings' Give feedback: the desktop's feedback sheet as a pushed page, sent the same way (the connected server's
 * route, else straight to the team on the phone's own account service). */
export function FeedbackPage({ from, onDone, send = sendFeedback }: { from: FeedbackFrom; onDone: () => void; send?: typeof sendFeedback }) {
  const [text, setTextNow] = useState(draft.text);
  const [images, setImagesNow] = useState<FeedbackImage[]>(draft.images);
  const setText = (next: string) => { draft.text = next; setTextNow(next); };
  const setImages = (next: (now: FeedbackImage[]) => FeedbackImage[]) => setImagesNow((now) => (draft.images = next(now)));
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const labelId = useId();
  const errorId = useId();

  const add = async (files: FileList | null) => {
    const chosen = [...(files ?? [])];
    if (picker.current) picker.current.value = "";
    const room = FEEDBACK_MAX_IMAGES - images.length;
    setError(chosen.length > room ? t("giveFeedback.tooManyImages", { n: FEEDBACK_MAX_IMAGES }) : null);
    for (const file of chosen.slice(0, room)) {
      const prepared = await feedbackImage(file);
      if (!prepared.ok) { setError(t(PROBLEM[prepared.problem])); continue; }
      setImages((now) => [...now, prepared.image]);
    }
  };
  const remove = (index: number) => {
    const image = images[index];
    if (image) URL.revokeObjectURL(image.url);
    setImages((now) => now.filter((_, i) => i !== index));
    setError(null);
  };
  const submit = async () => {
    if (!text.trim() || sending) return;
    field.current?.blur();
    setSending(true); setError(null);
    haptic("tap");
    try {
      await send(text.trim(), images, from);
      haptic("success");
      for (const image of draft.images) URL.revokeObjectURL(image.url);
      draft.text = ""; draft.images = [];
      setSent(true);
    } catch (failed) {
      haptic("error");
      if (failed instanceof ApiError && failed.status === 404) setError(t("giveFeedback.serverTooOld"));
      else setError(failed instanceof Error && failed.message ? friendlyError(failed) : t("giveFeedback.failed"));
    }
    setSending(false);
  };

  return (
    <Sheet open onClose={sending ? () => {} : onDone} title={t("giveFeedback.title")}>
      {sent ? (
        <SettingsSection card>
          <p role="status" data-feedback-sent="" className="px-4 py-4 text-[16px] leading-[22px] text-ink">{t("giveFeedback.sent")}</p>
        </SettingsSection>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <SettingsSection card title={t("giveFeedback.label")}>
            <span id={labelId} hidden>{t("giveFeedback.label")}</span>
            <textarea ref={field} data-feedback-text="" rows={6} value={text} maxLength={5_000} disabled={sending}
              aria-labelledby={labelId} aria-describedby={error ? errorId : undefined}
              onChange={(event) => { setText(event.target.value); setError(null); }} placeholder={t("giveFeedback.placeholder")}
              className="block min-h-[132px] w-full resize-none border-0 bg-transparent px-4 py-3 text-[17px] leading-[22px] text-ink outline-none placeholder:text-ink-tertiary" />
            <div className="flex flex-wrap items-center gap-2.5 px-4 pb-3">
              {images.map((image, i) => (
                <span key={image.url} data-feedback-image="" className="relative size-14 shrink-0">
                  <img src={image.url} alt={t("giveFeedback.image", { n: i + 1 })} className="size-14 rounded-[10px] bg-ink/[0.05] object-cover" />
                  <button type="button" data-no-press="" aria-label={t("giveFeedback.removeImage", { n: i + 1 })} onClick={() => remove(i)}
                    className="absolute -end-2 -top-2 flex size-6 items-center justify-center rounded-full bg-ink text-app">
                    <X size={12} strokeWidth={2.5} aria-hidden />
                  </button>
                </span>
              ))}
              {images.length < FEEDBACK_MAX_IMAGES && (
                <button type="button" data-feedback-add-images="" disabled={sending} onClick={() => picker.current?.click()}
                  className="mobile-press flex h-14 min-w-14 flex-col items-center justify-center gap-0.5 rounded-[10px] bg-ink/[0.06] px-3 text-[12px] font-medium text-ink-secondary">
                  <ImagePlus size={18} aria-hidden />{t("giveFeedback.addImages")}
                </button>
              )}
              <input ref={picker} type="file" accept={FEEDBACK_IMAGE_ACCEPT} multiple hidden data-feedback-images-input="" onChange={(event) => void add(event.target.files)} />
            </div>
          </SettingsSection>
          <p className="px-5 pt-2 text-[13px] leading-[18px] text-ink-secondary">{t("giveFeedback.goesTo")}</p>
          <div className="px-4 pt-4" aria-busy={sending}>
            {error && <p id={errorId} role="alert" className="mb-3 px-1 text-[14px] leading-5 text-danger">{error}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={sending} onClick={onDone} className="mobile-press flex min-h-11 flex-1 items-center justify-center rounded-full bg-ink/[0.06] px-4 text-[15px] font-semibold text-ink">{t("giveFeedback.cancel")}</button>
              <button type="submit" data-feedback-send="" disabled={sending || !text.trim()} className="mobile-press flex min-h-11 flex-1 items-center justify-center rounded-full bg-ink px-4 text-[15px] font-semibold text-app disabled:opacity-40">
                {sending ? <WorkingDots size={4} /> : t("giveFeedback.send")}
              </button>
            </div>
          </div>
        </form>
      )}
      {sent && (
        <div className="px-4 pt-4">
          <button type="button" data-feedback-done="" onClick={onDone} className="mobile-press flex min-h-11 w-full items-center justify-center rounded-full bg-ink/[0.06] px-4 text-[15px] font-semibold text-ink">{t("common.done")}</button>
        </div>
      )}
    </Sheet>
  );
}
