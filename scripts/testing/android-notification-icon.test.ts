import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Resvg } from "@resvg/resvg-js";
// @ts-expect-error plain Node ESM script with no .d.ts
import { KIT_GLYPH, glyphPath, svg } from "../../build/logo.mjs";
import { DUSK_BODY_IDS } from "../../shared/body-migration.ts";
import { androidStatusIconXml, mascotSilhouetteGrid, silhouetteContourPath } from "../../src/pixel/mascot-code.ts";

const ROOT = new URL("../../", import.meta.url);

describe("Android notification monochrome icon", () => {
  it("traces KIT_GLYPH into an exact seam-free contour with transparent cutout eyes", () => {
    const pathData = glyphPath(KIT_GLYPH);
    const w = KIT_GLYPH[0]!.length;
    const h = KIT_GLYPH.length;
    const scale = 4;
    const rendered = new Resvg(svg(w, h, `<path fill="#ffffff" fill-rule="evenodd" d="${pathData}"/>`), {
      fitTo: { mode: "width", value: w * scale },
    }).render();

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Sample the center of each glyph cell.
        const px = x * scale + 2;
        const py = y * scale + 2;
        const alpha = rendered.pixels[(py * rendered.width + px) * 4 + 3];
        const expected = KIT_GLYPH[y]![x] === "#" ? 255 : 0;
        expect(alpha, `cell (${x},${y})`).toBe(expected);
      }
    }
  });

  it("ships a white monochrome vector drawable wired in AndroidManifest.xml", () => {
    const manifest = readFileSync(new URL("apps/mobile/android/app/src/main/AndroidManifest.xml", ROOT), "utf8");
    expect(manifest).toMatch(
      /android:name="com\.google\.firebase\.messaging\.default_notification_icon"\s+android:resource="@drawable\/ic_stat_duskbot"/,
    );

    const drawable = readFileSync(new URL("apps/mobile/android/app/src/main/res/drawable/ic_stat_duskbot.xml", ROOT), "utf8");
    expect(drawable).toContain('android:width="24dp"');
    expect(drawable).toContain('android:height="24dp"');
    expect(drawable).toContain('android:fillColor="#FFFFFFFF"');
    expect(drawable).toContain(`android:pathData="${glyphPath(KIT_GLYPH, { x: 1, y: 0.5 })}"`);
  });

  it("ships a pixel-exact white monochrome status bar drawable for every bot mascot body (UPDATE_MASCOTS=1 rewrites them)", () => {
    for (const id of DUSK_BODY_IDS) {
      const target = new URL(`apps/mobile/android/app/src/main/res/drawable/ic_stat_body_${id}.xml`, ROOT);
      const expectedXml = androidStatusIconXml(id);
      if (process.env.UPDATE_MASCOTS === "1") writeFileSync(target, expectedXml, "utf8");
      const actualXml = readFileSync(target, "utf8");
      expect(actualXml, `ic_stat_body_${id}.xml`).toBe(expectedXml);

      const grid = mascotSilhouetteGrid(id);
      const vp = grid.length + 2;
      const scale = 4;
      const pathData = silhouetteContourPath(grid, 1);
      const rendered = new Resvg(svg(vp, vp, `<path fill="#ffffff" fill-rule="evenodd" d="${pathData}"/>`), {
        fitTo: { mode: "width", value: vp * scale },
      }).render();
      for (let y = 0; y < grid.length; y++) {
        for (let x = 0; x < grid[y]!.length; x++) {
          const px = (x + 1) * scale + 2;
          const py = (y + 1) * scale + 2;
          const alpha = rendered.pixels[(py * rendered.width + px) * 4 + 3];
          expect(alpha, `${id} (${x},${y})`).toBe(grid[y]![x] === "#" ? 255 : 0);
        }
      }
    }
  });
});
