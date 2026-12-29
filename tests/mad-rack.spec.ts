import { test, expect } from "@playwright/test";

test("mad rack v4: hooks on rod, drag reorders, tap detail, no Rail mode", async ({ page }) => {
  await page.goto("/");
  const garments = page.locator(".mad-hb");
  await expect(garments).toHaveCount(11);

  // Rod passes through hook zone: garment top is above rod, hook pivot
  // (6.9% of garment height) aligns with rod centre within a few px.
  const geom = await page.evaluate(() => {
    const rod = document.querySelector(".mad-rod")!.getBoundingClientRect();
    const first = document.querySelector(".mad-hb")!.getBoundingClientRect();
    return { rodY: rod.top + rod.height / 2, pivotY: first.top + first.height * 0.069 };
  });
  expect(Math.abs(geom.rodY - geom.pivotY)).toBeLessThan(4);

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

  // Tap a garment twice -> detail sheet.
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
