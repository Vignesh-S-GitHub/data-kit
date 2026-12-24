import { preview } from "vite";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4187, strictPort: true },
});
import { chromium } from "playwright";
let browser = await chromium.launch({ channel: "chrome" });
try {
  let p = await browser.newPage({
    viewport: { width: 1360, height: 900 },
    deviceScaleFactor: 0.65,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.goto(process.argv[2] || "http://127.0.0.1:4187/data-kit/");
  await p.waitForSelector(".tile");
  await p.evaluate(() => document.fonts.ready);
  const shot = (name) =>
    p.screenshot({ path: ".check" + name + ".png", fullPage: true });
  const clock = p.locator(".clocks time").first();
  const time = await clock.textContent();
  await p.waitForFunction(
    (prev) => document.querySelector(".clocks time").textContent !== prev,
    time,
  );
  await shot("home");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 390, height: 850 });
  await p.getByTitle("Favorite Regex Tester").click();
  await p.locator(".filters button").nth(1).filter({ hasText: "3" }).waitFor();
  await p.getByTitle("Unfavorite Regex Tester").click();
  if (
    await p.evaluate(
      () =>
        document.getAnimations().length ||
        document.documentElement.scrollWidth > innerWidth,
    )
  )
    throw Error("Unexpected mobile motion or overflow");
  await shot("mobilehome");
  await p.locator(".clocks").click();
  await p.locator(".quick-result").waitFor();
  await p.locator(".tabs").getByText("Toolbox").click();
  await p.waitForSelector(".tile");
  await p.setViewportSize({ width: 1360, height: 900 });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.getByTitle("Dark").first().click();
  await p.locator(".tile").nth(1).locator("button").first().click();
  await p.getByText("Sample", { exact: true }).click();
  await p.getByText("Format SQL", { exact: true }).click();
  await p.waitForSelector("pre .keyword");
  await shot("sql");
  await p.getByTitle("Light").first().click();
  for (let w of [390, 1280]) {
    await p.setViewportSize({ width: w, height: 850 });
    for (let id of [
      "compare",
      "sql",
      "json",
      "regex",
      "transform",
      "schema",
      "in",
      "convert",
      "time",
      "cron",
    ]) {
      await p.evaluate((n) => (location.hash = n), id);
      await p.waitForSelector(".workspace:not([hidden]) .panel:visible");
      if (id === "time") {
        const input = p.getByLabel("Time or pipeline timestamp");
        await input.fill("14:30");
        await p.locator(".quick-result strong").getByText("20:00").waitFor();
        await input.fill("2026-12-31T20:15:00.1234567Z");
        await p
          .locator(".quick-result")
          .filter({ hasText: "01:45:00.123" })
          .filter({ hasText: "Next day" })
          .waitFor();
        await p.getByRole("button", { name: "Swap zones" }).click();
        await p
          .locator(".quick-result strong")
          .getByText("20:15:00.123")
          .waitFor();
        await p.getByRole("button", { name: "Swap zones" }).click();
        await input.fill("20:15");
        if (w === 390) await shot("mobiletime");
      }
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        throw Error("Overflow in " + id + " at " + w);
      if (
        (w === 390 && id === "compare") ||
        (w === 1280 && ["time", "cron"].includes(id))
      )
        await shot(id);
    }
  }
  await p.keyboard.press("Control+k");
  await p.locator("dialog input").fill("regex");
  await p.keyboard.press("Enter");
  await p.getByPlaceholder("Enter a JavaScript regex").fill("[0-9]+");
  await p.getByLabel("Test text", { exact: true }).fill("test 123");
  await p.getByText("Matches · 1", { exact: true }).waitFor();
  await p.locator("mark").filter({ hasText: "123" }).waitFor();
  await p.getByText("SQL Formatter", { exact: true }).first().click();
  await p.waitForSelector("pre .keyword");
  await p.reload();
  await p.waitForSelector(".panel");
  if ((await p.getByLabel("SQL input", { exact: true }).inputValue()) !== "")
    throw Error("Unexpected draft storage");
  if ((await p.locator("html").getAttribute("data-theme")) !== "Light")
    throw Error("Theme reset");
  if (errors.length) throw Error(errors.join(" "));
  console.log(
    "All tools loaded at both widths. SQL, regex, tabs and persistence passed.",
  );
} finally {
  await browser.close();
  await server.close();
}
