import { expect, test } from "@playwright/test";
import { checkpointState, openCodeTab, signIn } from "./fixtures";

// Mobile game feel (spec/infrastructure/mobile-game-feel.md): chapter 1's first
// program is built from pieces, later steps get code chips, and TRANSMIT is a
// slide, not a tap.

test("chapter 1 opens on a phone as a build-the-program puzzle", async ({ page }) => {
  await signIn(page, { state: checkpointState({ stepIndex: 0, code: "" }) });
  await page.goto("/play");
  await page.addStyleTag({ content: "nextjs-portal{display:none !important;}" });
  const decline = page.getByRole("button", { name: "Decline", exact: true });
  if (await decline.isVisible().catch(() => false)) await decline.click();
  await page.getByRole("button", { name: "CONTINUE", exact: true }).click();
  await page.getByRole("button", { name: /START LEVEL/ }).click();

  const tray = page.getByLabel("Pieces");
  const cont = page.getByRole("button", { name: /^continue/i }).first();
  await expect(async () => {
    if (await cont.isVisible().catch(() => false)) await cont.click();
    await page.getByRole("navigation", { name: "Game panels" }).getByRole("button", { name: "CODE", exact: true }).click();
    await expect(tray).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.getByText("TAP PIECES IN ORDER · DRAG TO FIX")).toBeVisible();

  for (const line of ["package main", 'import "fmt"', "func main() {", 'fmt.Println("Hello World")', "}"]) {
    await tray.getByRole("button", { name: line, exact: true }).click();
  }
  await expect(page.getByText("▸ READY TO TRANSMIT")).toBeVisible();
  // The decoy is left over.
  await expect(tray.getByRole("button", { name: "import fmt", exact: true })).toBeVisible();

  // The arranged program is the player's code: the keyboard picks it up.
  await page.getByRole("button", { name: "⌨ TYPE IT" }).click();
  await expect(page.locator("textarea").first()).toHaveValue(
    'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello World")\n}',
  );
  await expect(page.getByRole("button", { name: /TRANSMIT TO MAYA/ })).toBeEnabled();
});

test("step chips insert code, and transmit is a slide", async ({ page }) => {
  await signIn(page);
  const { editor } = await openCodeTab(page);

  const chips = page.getByRole("group", { name: "Code chips" });
  await expect(chips.getByRole("button", { name: "Insert cellblock.Cell" })).toBeVisible();
  await editor.focus();
  await page.keyboard.press("Control+End");
  await chips.getByRole("button", { name: "Insert cellblock.Cell" }).click();
  await expect(editor).toHaveValue(/cellblock\.Cell/);

  // A tap on the bolt doesn't send — it nudges. Nothing is transmitted.
  const bolt = page.getByRole("button", { name: /TRANSMIT TO MAYA/ });
  const sent = page.getByText(/transmitting · TRANSMIT · attempt 1/);
  await bolt.click();
  await page.waitForTimeout(600);
  await expect(sent).toHaveCount(0);

  // Sliding it across does.
  const box = (await bolt.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + 20 + (box.width * i) / 10, box.y + box.height / 2);
  await page.mouse.up();
  await expect(sent).toBeAttached({ timeout: 10_000 });
});
