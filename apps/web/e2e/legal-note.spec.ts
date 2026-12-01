import { expect, test } from "@playwright/test";

import { cloud, expectLegalNote } from "./legal-note";

test("the email step has the personal-data line only in the cloud", async ({
  page,
}) => {
  await page.goto("/login");
  // Without SMTP the page says so instead of showing the form (a fresh install in CI has none).
  test.skip(
    !(await page.getByLabel("Email").isVisible()),
    "email sign-in is not configured on this stack"
  );
  await expectLegalNote(
    page,
    page.getByRole("button", { name: "Get a sign-in link" })
  );
  if (cloud) {
    await expect(
      page.getByRole("link", { name: "personal data processing policy" })
    ).toBeVisible();
  }
});

test.describe("in Russian", () => {
  test.use({ locale: "ru-RU" });

  test("the line reads as agreed", async ({ page }) => {
    await page.goto("/login");
    test.skip(
      !(await page.getByLabel("Почта").isVisible()),
      "email sign-in is not configured on this stack"
    );
    await expectLegalNote(
      page,
      page.getByRole("button", { name: "Получить ссылку для входа" })
    );
    if (cloud) {
      await expect(
        page.getByText(
          "Продолжая, вы соглашаетесь с политикой обработки персональных данных и даёте согласие на обработку.",
          { exact: true }
        )
      ).toBeVisible();
    }
  });
});
