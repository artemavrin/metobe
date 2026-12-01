import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

// The line names ООО «КАМИН» as the operator, so it is the cloud's alone (lib/cloud.ts). Run these against a stack
// started with SITE_ORIGIN and pass the same variable here; without it, no step may show the line.
export const cloud = Boolean(process.env.SITE_ORIGIN?.trim());

/** The step's personal-data line, once its main button is up: in the cloud under the button with both links, else none. */
export const expectLegalNote = async (page: Page, button: Locator) => {
  await expect(button).toBeVisible();
  const policy = page.locator('a[href="/policy"]');
  const consent = page.locator('a[href="/consent"]');
  if (!cloud) {
    await expect(policy).toHaveCount(0);
    await expect(consent).toHaveCount(0);
    return;
  }
  const note = page.locator("p", { has: policy });
  await expect(note).toBeVisible();
  await expect(note.locator(consent)).toBeVisible();
  const [above, below] = await Promise.all([
    button.boundingBox(),
    note.boundingBox(),
  ]);
  expect(below?.y).toBeGreaterThan((above?.y ?? 0) + (above?.height ?? 0));
};
