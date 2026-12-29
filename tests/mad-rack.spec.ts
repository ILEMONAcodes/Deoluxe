import { test, expect } from "@playwright/test";

test("mad rack v5: separate rod/hanger/garment layers, drag reorders, tap detail, no Rail mode", async ({ page }) => {
  await page.goto("/");
  const garments = page.locator(".mad-hb");
  await expect(garments).toHaveCount(11);
  await page.waitForTimeout(900); // springs settle, sway ~0

  // Layer structure: every unit has side + front layers, each with a
  // garment-only image under the ONE identical hanger component.
  await expect(page.locator(".mad-layer--side")).toHaveCount(11);
  await expect(page.locator(".mad-layer--front")).toHaveCount(11);
  await expect(page.locator('[data-hanger="side"]')).toHaveCount(11);
  await expect(page.locator('[data-hanger="front"]')).toHaveCount(11);
  const structure = await page.evaluate(() => {
    const srcs = [...document.querySelectorAll<HTMLImageElement>(".mad-layer .mad-garment")]
      .map((img) => decodeURIComponent(img.currentSrc || img.src));
    const hooks = [...document.querySelectorAll("[data-hook]")].map((p) => p.getAttribute("d"));
    const viewBoxes = [...document.querySelectorAll(".mad-hanger")].map((s) => s.getAttribute("viewBox"));
    return { srcs, hooks, viewBoxes };
  });
  expect(structure.srcs).toHaveLength(22);
  expect(structure.srcs.every((s) => s.includes("deoluxe-garment-"))).toBe(true);
  expect(structure.srcs.filter((s) => s.includes("-side"))).toHaveLength(11);
  expect(structure.srcs.filter((s) => s.includes("-front"))).toHaveLength(11);
  // Identical hook path + hanger canvas on every garment, both views.
  expect(new Set(structure.hooks).size).toBe(1);
  expect(new Set(structure.viewBoxes)).toEqual(new Set(["0 0 240 160"]));

  // Rod geometry: 92% of scene width, centre at ~17% of scene height,
  // brackets with screws at both ends, rod layered above the units so
  // it occludes each hook crossing (hook wraps over the rod).
  const geom = await page.evaluate(() => {
    const wrap = document.querySelector(".mad-rail-wrap")!.getBoundingClientRect();
    const rodEl = document.querySelector(".mad-rod")!;
    const rod = rodEl.getBoundingClientRect();
    const unit = document.querySelector(".mad-hb:not(.is-active)")!;
    const hanger = unit.querySelector(".mad-layer--side .mad-hanger")!.getBoundingClientRect();
    return {
      rodWidthFrac: rod.width / wrap.width,
      rodYFrac: (rod.top + rod.height / 2 - wrap.top) / wrap.height,
      // Pivot: rod centre crosses hook curve at SVG y=34 of 160.
      pivotY: hanger.top + hanger.height * (34 / 160),
      rodCentreY: rod.top + rod.height / 2,
      rodZ: Number(getComputedStyle(rodEl).zIndex),
      unitZ: Number(getComputedStyle(unit).zIndex),
      screws: document.querySelectorAll(".mad-bracket i").length,
      transformOrigin: getComputedStyle(unit).transformOrigin,
    };
  });
  expect(Math.abs(geom.rodWidthFrac - 0.92)).toBeLessThan(0.02);
  expect(Math.abs(geom.rodYFrac - 0.17)).toBeLessThan(0.02);
  expect(Math.abs(geom.rodCentreY - geom.pivotY)).toBeLessThan(4);
  expect(geom.rodZ).toBeGreaterThan(geom.unitZ);
  expect(geom.screws).toBe(4);

  // Drag first garment to the far right -> order changes.
  const first = garments.first();
  const id = await first.getAttribute("data-garment");
  const box = await first.boundingBox();
  const wrap = await page.locator(".mad-rail-wrap").boundingBox();
  expect(box && wrap).toBeTruthy();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(wrap!.x + wrap!.width - 30, box!.y + box!.height * 0.5, { steps: 24 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  const movedIndex = await page
    .locator(`[data-garment="${id}"]`)
    .getAttribute("data-order-index");
  expect(Number(movedIndex)).toBeGreaterThan(5);

  // Tap a garment twice -> detail sheet (garment-only front image).
  const target = page.locator('[data-garment="graphic-black"]');
  const tbox = await target.boundingBox();
  const cx = tbox!.x + tbox!.width / 2;
  const cy = tbox!.y + tbox!.height * 0.45;
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(500);
  await page.mouse.click(cx, cy);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Rail mode removed; Grid/Pile only, 24 pieces.
  await expect(page.getByRole("tab", { name: /Rail/ })).toHaveCount(0);
  await expect(page.locator(".mad-card")).toHaveCount(24);
  await page.getByRole("tab", { name: "Grid it" }).click();
  await expect(page.locator(".mad-col--grid")).toBeVisible();
  await page.getByRole("tab", { name: "Pile it" }).click();
  await expect(page.locator(".mad-col--pile")).toBeVisible();
});
