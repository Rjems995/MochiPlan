import { test, expect, type Page, type Locator } from "@playwright/test";
import { once } from "node:events";
import { createApp } from "../../../backend/src/server.mjs";

test.use({ timezoneId: "Asia/Manila" });
const paper = (page: Page) => page.locator(".canvas-inner .schedule-paper");
async function addActivity(page: Page) {
  await page.getByRole("button", { name: "Add activity", exact: true }).click();
  return page.getByRole("dialog", {
    name: "Add a little activity",
    exact: true,
  });
}
async function activityChoices(dialog: Locator, end: string, color: string) {
  await expect(dialog.getByLabel("Starts at", { exact: true })).toHaveValue(
    "09:00",
  );
  await expect(dialog.getByLabel("Finishes at", { exact: true })).toHaveValue(
    end,
  );
  await expect(
    dialog.getByLabel("Custom activity color", { exact: true }),
  ).toHaveValue(color);
}
async function textPanel(page: Page) {
  const show = page.getByRole("button", {
    name: "Show design tools",
    exact: true,
  });
  if (await show.isVisible()) await show.click();
  await page.getByRole("button", { name: "Text", exact: true }).click();
  return page.locator(".text-design-panel");
}
async function chooseFont(page: Page, font: string) {
  const panel = await textPanel(page);
  await panel.getByRole("button", { name: "Add text", exact: true }).click();
  await panel
    .getByRole("button", { name: `Use ${font} font`, exact: true })
    .click();
  return panel;
}
async function rememberActivity(page: Page, end: string, color: string) {
  const dialog = await addActivity(page);
  await dialog
    .getByPlaceholder("e.g. Design principles")
    .fill("A lovely workshop");
  await dialog.getByLabel("Finishes at", { exact: true }).fill(end);
  await dialog.getByLabel("Custom activity color", { exact: true }).fill(color);
  await dialog
    .getByRole("button", { name: "Save and add another", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
}

for (const viewport of [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
]) {
  test(`${viewport.name} remembers saved activity choices and text fonts across offline reloads and planners`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(paper(page)).toBeVisible();
    await rememberActivity(page, "10:30", "#447799");
    let dialog = await addActivity(page);
    await activityChoices(dialog, "10:30", "#447799");
    await dialog.getByLabel("Starts at", { exact: true }).fill("13:00");
    await expect(dialog.getByLabel("Finishes at", { exact: true })).toHaveValue(
      "14:30",
    );
    await dialog.getByLabel("Finishes at", { exact: true }).fill("15:00");
    await dialog.getByLabel("Starts at", { exact: true }).fill("14:00");
    await expect(dialog.getByLabel("Finishes at", { exact: true })).toHaveValue(
      "15:00",
    );
    await dialog
      .getByPlaceholder("e.g. Design principles")
      .fill("Unsaved draft");
    await dialog.getByLabel("Finishes at", { exact: true }).fill("11:00");
    await dialog
      .getByLabel("Custom activity color", { exact: true })
      .fill("#cc6688");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    dialog = await addActivity(page);
    await activityChoices(dialog, "10:30", "#447799");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await paper(page)
      .locator(".schedule-block")
      .filter({ hasText: "Creative writing" })
      .first()
      .click();
    dialog = page.getByRole("dialog", { name: "A little edit", exact: true });
    await expect(dialog.getByLabel("Starts at", { exact: true })).toHaveValue(
      "11:00",
    );
    await expect(dialog.getByLabel("Finishes at", { exact: true })).toHaveValue(
      "12:00",
    );
    await expect(
      dialog.getByLabel("Custom activity color", { exact: true }),
    ).toHaveValue("#dfebd9");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    let panel = await chooseFont(page, "Nunito");
    await panel.getByRole("button", { name: "Add text", exact: true }).click();
    await expect(
      panel.getByRole("button", { name: "Use Nunito font", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await panel
      .getByRole("button", { name: "Use Georgia font", exact: true })
      .click();
    await panel.getByRole("button", { name: "Add text", exact: true }).click();
    await expect(paper(page).locator(".canvas-text").nth(0)).toHaveCSS(
      "font-family",
      /Nunito/,
    );
    await expect(paper(page).locator(".canvas-text").nth(2)).toHaveCSS(
      "font-family",
      /Georgia/,
    );
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect(page.locator(".connection-status")).toContainText(
      "All changes saved",
    );
    await context.setOffline(true);
    await page.reload();
    await expect(paper(page)).toBeVisible();
    dialog = await addActivity(page);
    await activityChoices(dialog, "10:30", "#447799");
    await page.screenshot({
      path: `.sites-runtime/recent-choices-${viewport.name}.png`,
      style: ".toast { visibility: hidden !important; }",
    });
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    panel = await textPanel(page);
    await panel.getByRole("button", { name: "Add text", exact: true }).click();
    await expect(paper(page).locator(".canvas-text").last()).toHaveCSS(
      "font-family",
      /Georgia/,
    );
    await page
      .getByRole("button", { name: "Back to my schedules", exact: true })
      .click();
    await page
      .getByRole("button", { name: "New schedule", exact: true })
      .click();
    await page
      .getByPlaceholder("e.g. My fall semester")
      .fill("Another little planner");
    await page
      .getByRole("button", { name: "Create my planner", exact: true })
      .click();
    dialog = await addActivity(page);
    await activityChoices(dialog, "10:30", "#447799");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    panel = await textPanel(page);
    await panel.getByRole("button", { name: "Add text", exact: true }).click();
    await expect(paper(page).locator(".canvas-text")).toHaveCSS(
      "font-family",
      /Georgia/,
    );
  });
}

test("account and device-only recent choices stay separate when switching profiles", async ({
  page,
  context,
}) => {
  const server = createApp({ databasePath: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  await context.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    await route.fulfill({
      response: await route.fetch({ url: base + url.pathname + url.search }),
    });
  });
  try {
    await page.goto("/");
    await expect(paper(page)).toBeVisible();
    await rememberActivity(page, "10:30", "#447799");
    await chooseFont(page, "Georgia");
    await page
      .getByRole("button", { name: "Profile settings", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    const form = page.locator(".account-form");
    await form
      .getByLabel("Username", { exact: true })
      .fill("recent_choices_student");
    await form
      .getByLabel("Password", { exact: true })
      .fill("a-long-recent-choices-password");
    await page
      .getByRole("button", { name: "Create my account", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "I’ve saved my code", exact: true })
      .click();
    await page.goto("/");
    await expect(paper(page)).toBeVisible();
    let dialog = await addActivity(page);
    await activityChoices(dialog, "10:00", "#f6d9e1");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await rememberActivity(page, "11:00", "#775599");
    let panel = await textPanel(page);
    await panel.getByRole("button", { name: "Add text", exact: true }).click();
    await expect(paper(page).locator(".canvas-text").last()).toHaveCSS(
      "font-family",
      /Caveat/,
    );
    await panel
      .getByRole("button", { name: "Use Nunito font", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Profile settings", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Sign out and open device-only plans",
        exact: true,
      })
      .click();
    await expect(paper(page)).toBeVisible();
    await page.goto("/");
    await expect(paper(page)).toBeVisible();
    dialog = await addActivity(page);
    await activityChoices(dialog, "10:30", "#447799");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    panel = await textPanel(page);
    await panel.getByRole("button", { name: "Add text", exact: true }).click();
    await expect(paper(page).locator(".canvas-text").last()).toHaveCSS(
      "font-family",
      /Georgia/,
    );
    await page
      .getByRole("button", { name: "Profile settings", exact: true })
      .click();
    await page
      .locator(".account-form")
      .getByLabel("Username", { exact: true })
      .fill("recent_choices_student");
    await page
      .locator(".account-form")
      .getByLabel("Password", { exact: true })
      .fill("a-long-recent-choices-password");
    await page
      .getByRole("button", { name: "Sign in and sync", exact: true })
      .click();
    await expect(page.locator(".account-form")).toHaveCount(0);
    await page.goto("/");
    await expect(paper(page)).toBeVisible();
    dialog = await addActivity(page);
    await activityChoices(dialog, "11:00", "#775599");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    panel = await textPanel(page);
    await panel.getByRole("button", { name: "Add text", exact: true }).click();
    await expect(paper(page).locator(".canvas-text").last()).toHaveCSS(
      "font-family",
      /Nunito/,
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
