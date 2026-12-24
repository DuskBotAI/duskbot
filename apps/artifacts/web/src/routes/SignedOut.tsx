import { SheetThumb } from "../components/SheetThumb";
import { buttonClass, DuskMark } from "../components/ui";
import { signInUrl } from "../lib/router";

const SAMPLE = ["Weekly plan", "Mon: ship the pricing page", "Tue: call the printer about the run", "Wed: review Maya's designs", "Thu: offsite bookings"];

export function SignedOut() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center px-6 pb-[10vh]">
      <div className="relative mb-10 w-[min(320px,80vw)]">
        <SheetThumb kind="doc" format="pm" head={3} lines={SAMPLE} className="art-card" />
      </div>
      <div className="flex items-center gap-2.5">
        <DuskMark size={22} />
        <h1 className="text-[22px] font-medium leading-7 tracking-[-0.015em]">Artifacts</h1>
      </div>
      <p className="mt-2 max-w-[380px] text-center text-[14.5px] leading-[22px] text-ink-secondary">
        The docs, pages and small apps your bots make, in one place to edit, keep every version of and share with a link.
      </p>
      <a href={signInUrl("/")} className={buttonClass("primary", "md", "mt-6")}>Sign in with dusk bot</a>
    </main>
  );
}
