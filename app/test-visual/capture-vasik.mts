// Boss 4 (VASIK · TERMINAL 2) end to end: run his program (crash), fix all four
// sabotages with the reference, transmit, see the route compile and the twist.
//   npx tsx test-visual/capture-vasik.mts http://localhost:3417 /tmp/vasik [go|python|javascript|rust] [compact]
import { chromium } from "@playwright/test";
import { VASIK_DUEL } from "../src/data/challenges/boss-04";
import type { LanguageId } from "../src/types/game";

const base = process.argv[2] ?? "http://localhost:3417";
const out = process.argv[3] ?? "/tmp/vasik";
const lang = (process.argv[4] ?? "javascript") as LanguageId;
const compact = process.argv[5] === "compact";

const browser = await chromium.launch({ args: ["--headless=new"] });
const page = await browser.newPage(compact ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 860 } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE[error]:", m.text().slice(0, 300)); });
const shot = (n: string) => page.screenshot({ path: `${out}/${lang}${compact ? "-m" : ""}-${n}.png` });

await page.goto(`${base}/dev/vasik?lang=${lang}${compact ? "&compact=1" : ""}`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Decline" }).click({ timeout: 3000 }).catch(() => {});
await page.waitForTimeout(5000);
await shot("01-open");

const transmit = page.getByRole("button", { name: /TRANSMIT/ });
await transmit.click();
await page.waitForSelector("[data-testid=duel-output]", { timeout: 90000 });
await page.waitForTimeout(800);
await shot("02-crash");
console.log("after run 1:", (await page.locator("[data-testid=duel-bug-count]").textContent())?.trim());

await page.locator("[data-testid=duel-boss] textarea").first().fill(VASIK_DUEL[lang].reference);
await transmit.click();
await page.waitForSelector("text=THE DOORS UNBOLT", { timeout: 90000 });
await shot("03-won");
console.log("after fix:", (await page.locator("[data-testid=duel-bug-count]").textContent())?.trim());
await page.waitForTimeout(5000);
await shot("04-twist");
await browser.close();
