import { expect, test } from "@playwright/test";

test("a new member can add a recipe that another member cannot edit", async ({ page }) => {
  const stamp = Date.now();
  const authorEmail = `cook${stamp}@hearth.test`;
  const readerEmail = `reader${stamp}@hearth.test`;
  const password = "family-table";

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "The recipes everyone asks for. Finally in one place." })).toBeVisible();
  await page.getByRole("link", { name: "Join the family" }).click();

  await page.getByLabel("Family cookbook").fill("Jackson Family Cookbook");
  await page.getByLabel("Your name").fill("Casey Hale");
  await page.getByLabel("Email").fill(authorEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Start the cookbook" }).click();

  await page.getByRole("link", { name: "New recipe" }).click();
  await page.getByLabel("Recipe name").fill("Tuesday beans");
  await page.getByLabel("Ingredient 1").fill("dried beans");
  await page.getByLabel("Step 1").fill("Simmer until tender.");
  await page.getByRole("button", { name: "Save recipe" }).click();

  await expect(page.getByRole("heading", { name: "Tuesday beans" })).toBeVisible();
  const recipeUrl = page.url();

  await page.getByLabel("Comment").fill("Needs more chili.");
  await page.getByRole("button", { name: "Post note" }).click();
  await expect(page.getByText("Needs more chili.")).toBeVisible();

  await page.getByRole("link", { name: "Family" }).click();
  const familyCode = (await page.getByTestId("family-code").textContent())?.trim() ?? "";

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();

  await page.getByRole("link", { name: "Join" }).click();
  await page.getByRole("button", { name: "Join with a code" }).click();
  await page.getByLabel("Family code").fill(familyCode);
  await page.getByLabel("Your name").fill("Riley Hale");
  await page.getByLabel("Email").fill(readerEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Join the family" }).click();

  await page.goto(recipeUrl);
  await expect(page.getByRole("heading", { name: "Tuesday beans" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await expect(page.getByText("Needs more chili.")).toBeVisible();
});
