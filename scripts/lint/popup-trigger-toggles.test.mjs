import { RuleTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";
import { popupTriggerToggles } from "./popup-trigger-toggles.mjs";

RuleTester.describe = describe;
RuleTester.it = it;

new RuleTester({ languageOptions: { parserOptions: { lang: "tsx" } } }).run("popup-trigger-toggles", popupTriggerToggles, {
  valid: [
    `<button aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)} />`,
    `<button aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? close() : show())} />`,
    `<button aria-haspopup="menu" aria-expanded={open} onClick={toggle} />`,
    `<button aria-haspopup="menu" {...trigger} />`,
    `<button aria-haspopup="dialog" onClick={() => setOpen(true)} />`,
    `<button onClick={() => setOpen(true)} />`,
  ],
  invalid: [
    {
      code: `<button aria-haspopup="menu" onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); onMenu({ botId, x: rect.left, y: rect.bottom }); }} />`,
      errors: [{ messageId: "expanded" }],
    },
    { code: `<button aria-haspopup onClick={toggle} />`, errors: [{ messageId: "expanded" }] },
    { code: `<button aria-haspopup={"listbox"} onClick={toggle} />`, errors: [{ messageId: "expanded" }] },
    { code: `<button aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(true)} />`, errors: [{ messageId: "opensOnly" }] },
    { code: `<button aria-haspopup="menu" aria-expanded={open} onClick={() => { setOpen(true); }} />`, errors: [{ messageId: "opensOnly" }] },
  ],
});
