import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { chromium } from "playwright";

const root = path.resolve("dist");
const art = path.resolve("docs");
fs.mkdirSync(art, { recursive: true });

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url, "http://localhost").pathname,
  );
  const file = path.resolve(
    root,
    `.${pathname === "/" ? "/index.html" : pathname}`,
  );
  if (!file.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403).end();
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader(
      "Content-Type",
      mime[path.extname(file)] ?? "application/octet-stream",
    );
    response.setHeader("Cache-Control", "no-store");
    response.end(data);
  });
});

let browser;
let context;
let page;
let origin;
const external = [];
const errors = [];

async function waitForToast(fragment) {
  await page.waitForFunction(
    (text) =>
      (document.querySelector(".toast")?.textContent ?? "").includes(text),
    fragment,
  );
}

before(async () => {
  assert.ok(
    fs.existsSync(path.join(root, "index.html")),
    "Build the demo before testing: npm run build",
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${server.address().port}`;

  browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {},
  );
  context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
  });
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (
      url.startsWith(origin) ||
      url.startsWith("data:") ||
      url.startsWith("blob:")
    ) {
      return route.continue();
    }
    external.push(url);
    await route.abort();
  });

  page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
});

beforeEach(async () => {
  await page.goto(origin, { waitUntil: "networkidle" });
});

after(async () => {
  if (browser) await browser.close();
  server.closeAllConnections?.();
  server.close();
  assert.deepEqual(external, [], "The demo must not request external resources");
  assert.deepEqual(errors, [], "The demo must not log browser errors");
});

test("opens as a clearly synthetic tour with no external assets", async () => {
  assert.equal(await page.title(), "ClipVault · interactive demonstration");

  const body = await page.locator("body").innerText();
  assert.match(body, /Synthetic demo/);
  assert.match(body, /synthetic product tour/i);
  assert.match(body, /does not contact a[\s\S]{0,40}server/i);
  assert.match(body, /WebCrypto/);

  assert.equal(await page.getByTestId("clip").count(), 6);
  assert.equal(
    await page.locator(".presence-item").count(),
    4,
    "All four synthetic devices are present",
  );

  await page.screenshot({
    path: path.join(art, "demo-preview.png"),
    fullPage: true,
  });

  await page.keyboard.press("Tab");
  assert.match(
    await page.evaluate(() => document.activeElement?.textContent ?? ""),
    /Skip to the sync bench/,
  );
});

test("a double form submission still creates exactly one clip", async () => {
  const text = "Double-submit probe 4471";
  await page.locator("#clip-text").fill(text);
  await page
    .locator(".device-choice")
    .getByRole("button", { name: "Phone" })
    .click();

  await page.evaluate(() => {
    const form = document.querySelector(".composer");
    form.requestSubmit();
    form.requestSubmit();
  });

  await waitForToast("Sent from Phone to Laptop, MacBook and iPad.");
  await page.waitForFunction(
    (value) =>
      Array.from(document.querySelectorAll(".clip-text")).filter(
        (node) => node.textContent === value,
      ).length === 1,
    text,
  );

  assert.equal(await page.getByTestId("clip").count(), 7);
  assert.equal(
    await page
      .locator(".clip-text")
      .filter({ hasText: text })
      .count(),
    1,
    "The repeated submit must not stack a duplicate card",
  );
});

test("a file chosen on the iPad propagates to all four device screens", async () => {
  assert.equal(await page.getByTestId("demo-device").count(), 4);
  await page.locator('[data-device="iPad"] input[type="file"]').setInputFiles({
    name: "synthetic-floor-plan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("Synthetic demo metadata, never uploaded."),
  });

  await waitForToast("Sent from iPad to Phone, Laptop and MacBook.");
  assert.equal(await page.getByTestId("clip").count(), 7);
  for (const device of ["Phone", "Laptop", "MacBook", "iPad"]) {
    assert.match(await page.locator(`[data-device="${device}"]`).innerText(), /synthetic-floor-plan.pdf/);
  }
  assert.match(await page.getByTestId("clip").first().innerText(), /PDF/);
  await page.locator(".hardware-screen").first().screenshot({ path: path.join(art, "demo-device.png") }).catch(async () => {
    await page.screenshot({ path: path.join(art, "demo-device.png") });
  });
});

test("filters and search narrow the shared history", async () => {
  await page.getByRole("button", { name: "Files", exact: true }).click();
  assert.equal(await page.getByTestId("clip").count(), 1);
  assert.equal(await page.getByTestId("clip").getAttribute("data-kind"), "file");
  assert.equal(
    await page.getByRole("button", { name: "Files", exact: true }).getAttribute("aria-pressed"),
    "true",
  );

  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("searchbox").fill("dashboard");
  assert.equal(await page.getByTestId("clip").count(), 1);
  assert.equal(
    await page.getByTestId("clip").getAttribute("data-kind"),
    "image",
  );

  await page.getByRole("searchbox").fill("nothing matches this");
  await page.getByText("Nothing in this view.").waitFor();
  await page.getByRole("button", { name: "Clear filters" }).click();
  assert.equal(await page.getByTestId("clip").count(), 6);
});

test("pin, copy and delete work on a synthetic clip", async () => {
  const gate = page.getByTestId("clip").filter({ hasText: "Studio gate code" });

  await gate.getByRole("button", { name: "Pin" }).click();
  await waitForToast("Pinned.");
  assert.match(await gate.innerText(), /Pinned/);
  assert.match(await gate.innerText(), /kept/);

  await gate.getByRole("button", { name: "Copy", exact: true }).click();
  await waitForToast("Copied to this browser.");
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /4417/,
  );

  await gate.getByRole("button", { name: "Unpin" }).click();
  assert.doesNotMatch(await gate.innerText(), /Pinned/);
  assert.match(await gate.innerText(), /h left/);

  await gate.getByRole("button", { name: "Delete" }).click();
  await waitForToast("Clip deleted from this demo.");
  assert.equal(await page.getByTestId("clip").count(), 5);
});

test("the vault stores ciphertext only and reopens with its password", async () => {
  await page.locator("#vault-password").fill("short");
  await page.locator("#vault-repeat").fill("short");
  await page.getByRole("button", { name: "Create vault" }).click();
  await page.getByText("Use at least 10 characters.").waitFor();

  const password = "recruiter-demo-passphrase";
  await page.locator("#vault-password").fill(password);
  await page.locator("#vault-repeat").fill(password);
  await page.getByRole("button", { name: "Create vault" }).click();

  await page
    .getByRole("button", { name: "Seal secret" })
    .waitFor({ timeout: 30_000 });

  const vault = page.locator("#vault");
  await vault.getByRole("button", { name: "Use a sample" }).click();
  await page.getByRole("button", { name: "Seal secret" }).click();
  await page.getByTestId("secret").waitFor();

  assert.match(
    await page.getByTestId("secret").innerText(),
    /Staging API token/,
  );

  const payload = await page.getByTestId("payload").textContent();
  assert.ok(payload, "The payload panel is rendered");
  assert.ok(!payload.includes("demo-token-9f2a-not-real"));
  assert.ok(!payload.includes("Staging API token"));
  assert.match(payload, /"salt"/);
  assert.match(payload, /"iv"/);
  assert.match(payload, /"ct"/);

  await page.locator(".payload summary").click();
  await page.locator(".toast").waitFor({ state: "hidden", timeout: 5000 });
  await vault.screenshot({ path: path.join(art, "demo-vault.png") });

  await page.getByRole("button", { name: "Lock vault" }).click();
  await page.locator(".vault-state-locked").waitFor();
  assert.equal(await page.getByTestId("secret").count(), 0);

  await page.locator("#unlock-password").fill("this-is-not-the-password");
  await page.getByRole("button", { name: "Unlock vault" }).click();
  await page
    .getByText("That password does not open this vault.")
    .waitFor({ timeout: 30_000 });

  await page.locator("#unlock-password").fill(password);
  await page.getByRole("button", { name: "Unlock vault" }).click();
  await page.getByTestId("secret").waitFor({ timeout: 30_000 });
  assert.match(
    await page.getByTestId("secret").innerText(),
    /demo-token-9f2a-not-real/,
  );
});

test("the page fits a phone without sideways scrolling", async () => {
  const mobile = await context.newPage();
  const mobileErrors = [];
  mobile.on("pageerror", (error) => mobileErrors.push(error.message));
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(origin, { waitUntil: "networkidle" });

  const overflow = await mobile.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  assert.ok(overflow <= 1, `Mobile page overflows by ${overflow}px`);

  await mobile
    .locator(".composer")
    .getByRole("button", { name: "Send clip" })
    .waitFor();
  await mobile.screenshot({
    path: path.join(art, "demo-mobile.png"),
    fullPage: true,
  });
  assert.deepEqual(mobileErrors, []);
  await mobile.close();
});
