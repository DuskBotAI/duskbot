import { Flag } from "lucide-react";

/** Every view that is not the owner's carries this line. Someone who isn't a member never sees the author's name. */
export function UserContentBanner({ author, onReport }: { author: string | null; onReport: () => void }) {
  return (
    <div data-user-content-banner className="no-print flex min-h-8 items-center justify-center gap-x-3 px-4 pb-2 text-center text-[12px] leading-4 text-ink-tertiary max-sm:justify-between max-sm:px-3 max-sm:text-start">
      <p className="min-w-0">
        <span>Made by {author ?? "a dusk bot user"}, with dusk bot</span>
        <span aria-hidden="true" className="px-1.5 max-sm:hidden">·</span>
        <span className="max-sm:block">Content is user-generated and unverified</span>
      </p>
      <button type="button" onClick={onReport} className="inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 font-medium text-ink-secondary underline-offset-2 hover:text-ink hover:underline">
        <Flag size={12} aria-hidden="true" />Report
      </button>
    </div>
  );
}
