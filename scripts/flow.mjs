/**
 * Dev-only flow check for the fixture-backed address search, pricing and
 * simulated tracking. Start the server with NEXT_PUBLIC_DELIVERY_SEARCH_DEMO=1.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = ".screenshots";

/** Mirrors DELIVERY_DURATION_MS in src/lib/delivery.ts. */
const DELIVERY_DURATION_MS = 90_000;

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();
page.setDefaultTimeout(8000);
const pageErrors = [];
page.on("pageerror", (err) => pageErrors.push(err.message));
page.on("console", (msg) => {
  if (msg.type() === "error") console.error(`console: ${msg.text()}`);
});

/**
 * Progress is derived from `now - placedAt`, so backdating the persisted order
 * jumps the courier to any point in the run. Beats sleeping for real minutes.
 */
async function seekTo(progress) {
  await page.evaluate(
    ({ progress, duration }) => {
      const raw = localStorage.getItem("pickup-bengaluru-v1");
      if (!raw) throw new Error("no persisted Bengaluru demo state");
      const parsed = JSON.parse(raw);
      const order = parsed.state.orders[0];
      if (!order) throw new Error("no order to seek");
      order.placedAt = Date.now() - progress * duration;
      localStorage.setItem("pickup-bengaluru-v1", JSON.stringify(parsed));
    },
    { progress, duration: DELIVERY_DURATION_MS },
  );
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(600);
}

async function capture(name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`${name}:`, await page.locator("h1").innerText());
}

const address = page.getByRole("textbox", { name: "Delivery address", exact: true });
const confirmation = page.getByRole("button", { name: /Check delivery to continue|Buy and request delivery/ });
const manualCheck = page.getByRole("button", { name: "Check delivery", exact: true });
const available = page.getByRole("status").filter({ hasText: "Delivery is available for this demo address." });
const order = () => page.evaluate(() =>
  JSON.parse(localStorage.getItem("pickup-bengaluru-v1")).state.orders[0],
);
const price = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(value);

await page.goto(BASE, { waitUntil: "load" });
await page.getByRole("heading", { name: "Good finds. Delivered." }).waitFor();
await page.screenshot({ path: `${OUT}/delivery-search.png`, caret: "initial" });
await address.fill("   ");
await address.press("Enter");
await page.getByText("Enter your street address to continue.").waitFor();
await address.fill("zzzz");
await page.getByRole("button", { name: "Find address" }).click();
await page.getByText(/No address found/).waitFor();
await address.fill("demo timeout");
await address.press("Enter");
await page.getByText(/timed out/).waitFor();
await page.getByRole("button", { name: "Retry", exact: true }).click();
await page.getByRole("list", { name: "Matching addresses" }).waitFor();
await address.press("Escape");
assert.equal(await address.inputValue(), "demo timeout");

await address.fill("Koramangala");
await address.press("Enter");
await address.fill("Temple");
await address.press("Enter");
await page.getByRole("button", { name: /Temple Road/ }).click();
await manualCheck.click();
await page.getByText(/outside the demo delivery area/).waitFor();
assert.equal(await page.getByRole("button", { name: /Koramangala/ }).count(), 0);

await address.fill("Hebbal");
await page.getByRole("button", { name: "Find address" }).click();
await page.getByRole("button", { name: /Service Road/ }).click();
await manualCheck.click();
await page.getByText(/availability is unknown/).waitFor();

await address.fill("80 Feet Road");
await address.press("Enter");
const firstMatch = page.getByRole("button", { name: /80 Feet Road, Koramangala/ });
await firstMatch.waitFor();
await address.press("ArrowDown");
assert.equal(await firstMatch.evaluate((button) => button === document.activeElement), true);
assert.equal(await address.inputValue(), "80 Feet Road");
await firstMatch.press("Enter");
await manualCheck.click();
await available.waitFor();

const sofa = page.getByRole("link", { name: /cognac leather two-seater/i }).first();
await sofa.click();
await page.getByRole("link", { name: "Buy now" }).click();
await page.waitForURL(/\/checkout\//);
assert.match(await address.inputValue(), /Koramangala/);
assert.equal(await confirmation.isDisabled(), true);
await manualCheck.click();
await available.waitFor();
assert.equal(await confirmation.isEnabled(), true);

await address.fill("80 Feet Road");
assert.equal(await confirmation.isDisabled(), true);
await page.getByRole("button", { name: "Enter manually" }).click();
await manualCheck.click();
await page.getByText("Enter your street address.").waitFor();
assert.equal(await page.getByRole("textbox", { name: "Street address", exact: true })
  .evaluate((field) => field === document.activeElement), true);
await page.getByRole("textbox", { name: "Street address", exact: true }).fill("80 Feet Road, HAL 3rd Stage");
await page.getByRole("textbox", { name: /Apartment/ }).fill("Unit 4");
await page.getByRole("textbox", { name: "City / town", exact: true }).fill("Bengaluru");
await page.getByRole("textbox", { name: "Postal code", exact: true }).fill("560075");
await manualCheck.click();
await available.waitFor();
const displayedTotal = await confirmation.innerText();
const displayedFee = await page.getByText("Delivery", { exact: true })
  .locator("xpath=self::dt/parent::*").innerText();
await confirmation.click();
await page.waitForURL(/\/delivery\//);
console.log("landed on", new URL(page.url()).pathname);

const delivery = await order();
assert.equal(delivery.fulfillment, "delivery");
assert.equal(delivery.destination.id, "hal-80:unit 4");
assert.equal(delivery.destination.source, "manual");
assert.deepEqual(delivery.destination.coordinates, { lat: 12.9728, lng: 77.6487 });
assert.equal(delivery.dropoffAddress, delivery.destination.label);
assert.equal(delivery.deliveryFee, 1570);
assert.ok(displayedFee.includes(price(delivery.deliveryFee)));
assert.ok(displayedTotal.includes(price(delivery.total)));
await page.getByText(`To ${delivery.dropoffAddress}`).waitFor();

await page.waitForTimeout(600);
await capture("delivery-early");

await seekTo(0.55);
await capture("delivery-mid");

await seekTo(1);
await capture("delivery-done");

await page.goto(`${BASE}/purchases`, { waitUntil: "load" });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/purchases.png` });

await page.goto(`${BASE}/checkout/oval-sunglasses`);
const pickup = page.getByRole("button", { name: /Buy for pickup/ });
await pickup.waitFor();
const pickupTotal = await pickup.innerText();
assert.equal(await address.count(), 0);
await pickup.click();
await page.getByText("Pickup confirmed").waitFor();
const pickupOrder = await order();
assert.equal(pickupOrder.fulfillment, "pickup");
assert.equal(pickupOrder.deliveryFee, 0);
assert.equal(pickupOrder.total, pickupOrder.itemPrice);
assert.ok(pickupTotal.includes(price(pickupOrder.itemPrice)));

await page.goto(`${BASE}/checkout/cognac-leather-sofa`);
await confirmation.waitFor();
assert.equal(await address.inputValue(), "");
assert.equal(await confirmation.isDisabled(), true);

await page.evaluate((id) => {
  const key = "pickup-bengaluru-v1";
  const data = JSON.parse(localStorage.getItem(key));
  delete data.state.orders.find((entry) => entry.id === id).destination;
  localStorage.setItem(key, JSON.stringify(data));
}, delivery.id);
await page.goto(`${BASE}/delivery/${delivery.id}`);
await page.getByRole("heading", { name: "Past delivery order" }).waitFor();
await page.getByText(`To ${delivery.dropoffAddress}`).waitFor();
assert.equal(await page.locator(".maplibregl-map").count(), 0);
assert.deepEqual(pageErrors, []);
console.log("Passed delivery search, checkout handoff, pickup pricing and legacy order checks.");

await browser.close();
