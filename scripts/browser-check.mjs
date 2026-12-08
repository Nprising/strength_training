import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const baseUrl = "http://127.0.0.1:4173";
const browser = await chromium.launch({ channel: "msedge", headless: true });

try {
  await mkdir("artifacts", { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") pageErrors.push(message.text());
  });

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  assert.match(await page.title(), /FORGE/);

  await page.getByLabel("自定义动作名称").fill("暂停卧推");
  await page.getByLabel("自定义动作器械类型").selectOption("barbell");
  await page.getByRole("button", { name: "添加", exact: true }).click();
  await page.getByRole("status").filter({ hasText: "暂停卧推" }).waitFor();
  assert.equal(
    await page.getByLabel("选择训练动作").locator("option:checked").textContent(),
    "暂停卧推",
  );

  await page.getByLabel("第 1 组次数").fill("5");
  await page.getByLabel("第 1 组重量").fill("100");
  await page.getByLabel("第 1 组 RPE").fill("8");
  await page.getByRole("button", { name: /添加一组/ }).click();
  await page.getByLabel("第 2 组次数").fill("5");
  await page.getByLabel("第 2 组重量").fill("102.5");
  await page.getByLabel("第 2 组 RPE").fill("9");
  await page.getByRole("button", { name: /完成并保存训练/ }).click();
  await page.getByRole("status").filter({ hasText: "训练已保存" }).waitFor();

  assert.equal(await page.locator(".point-weight").count(), 1);
  assert.equal(await page.locator(".point-estimate").count(), 1);
  assert.equal(await page.locator(".volume-bar").count(), 8);
  assert.match(await page.locator(".primary-pr").innerText(), /102\.5/);
  assert.match(await page.locator(".estimate-pr").innerText(), /119\.583/);

  await page.getByRole("button", { name: "生成可粘贴备份" }).click();
  const exported = await page.getByLabel("导出的 JSON").inputValue();
  const exportedData = JSON.parse(exported);
  assert.equal(exportedData.workouts.length, 1);
  assert.equal(exportedData.exercises.at(-1).name, "暂停卧推");
  assert.equal(exportedData.workouts[0].sets.length, 2);

  await page.getByRole("button", { name: "清空数据", exact: true }).click();
  await page.getByRole("button", { name: "再次点击确认清空" }).click();
  await page.getByRole("status").filter({ hasText: "数据已清空" }).waitFor();
  assert.match(await page.locator(".record-count").innerText(), /0/);

  await page.getByLabel("待导入 JSON").fill(exported);
  await page.getByRole("button", { name: "校验并导入" }).click();
  await page.getByRole("status").filter({ hasText: "导入成功" }).waitFor();
  assert.match(await page.locator(".primary-pr").innerText(), /102\.5/);
  const restoredData = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("forge-strength-log:v1") ?? "{}"),
  );
  assert.equal(restoredData.workouts.length, 1);
  assert.equal(restoredData.exercises.at(-1).name, "暂停卧推");

  await page.screenshot({ path: "artifacts/forge-desktop.png", fullPage: true });

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobile.goto(baseUrl, { waitUntil: "networkidle" });
  await mobile.screenshot({ path: "artifacts/forge-mobile.png", fullPage: true });
  assert.equal(await mobile.locator(".app-shell").count(), 1);
  await mobile.close();

  assert.deepEqual(pageErrors, []);
  console.log("Browser flow passed: create exercise -> record -> PR/charts -> export -> clear -> import.");
  await context.close();
} finally {
  await browser.close();
}
