import { test } from "@playwright/test";

import { expectLegalNote } from "./legal-note";

test.skip(!process.env.E2E_CLAIM_TOKEN, "admin tests need a claim token");

// The invitation's own step: an address makes the link without mail, so it runs on a fresh install too.
test("an invitation has the personal-data line only in the cloud", async ({
  browser,
  page,
}) => {
  await page.goto("/settings/users/new");
  await page
    .getByPlaceholder("name@company.com")
    .fill(`legal-${Date.now()}@e2e.test`);
  await page.getByRole("button", { name: "Create a link" }).click();
  const link = new URL(await page.getByLabel("The link is ready").inputValue());

  // The invited person is signed out: a context without the admin's session.
  const guest = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const invite = await guest.newPage();
  await invite.goto(`${link.pathname}${link.search}`);
  await expectLegalNote(
    invite,
    invite.getByRole("button", { name: "Sign in" })
  );
  await guest.close();
});
