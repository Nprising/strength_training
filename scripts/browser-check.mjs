import { chromium } from "playwright";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const baseUrl = process.env.IRON_LOG_URL ?? "http://127.0.0.1:4175";
const edgePath =
  process.env.EDGE_PATH ??
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const temporaryDirectory = await mkdtemp(join(tmpdir(), "iron-log-e2e-"));
const exportPath = join(temporaryDirectory, "iron-log-export.json");
const screenshotPath =
  process.env.IRON_LOG_SCREENSHOT ?? join(process.cwd(), "browser-check.png");
const mobileScreenshotPath = screenshotPath.replace(/\.png$/, "-mobile.png");

const browser = await chromium.launch({
  executablePath: edgePath,
  headless: true,
});
let passed = false;

try {
  const context = await browser.newContext({
    acceptDownloads: true,
    viewport: { width: 1440, height: 1100 },
  });
  const page = await context.newPage();
  page.on("dialog", (dialog) => void dialog.accept());
  page.on("console", (message) => {
    if (message.type() === "error") {
      console.error(`Browser console: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    console.error(`Browser page error: ${error.message}`);
  });

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  try {
    await page.getByRole("heading", { name: /每一组/ }).waitFor();
  } catch (error) {
    console.error(`Page title: ${await page.title()}`);
    console.error(`Page URL: ${page.url()}`);
    console.error((await page.locator("body").innerText()).slice(0, 3000));
    throw error;
  }

  await page.getByRole("button", { name: "动作库", exact: true }).click();
  await page.getByLabel("新动作名称").fill("测试暂停深蹲");
  await page.getByLabel("新动作器械类型").selectOption("barbell");
  await page.getByRole("button", { name: "添加自定义动作" }).click();
  await page.getByRole("heading", { name: "测试暂停深蹲" }).waitFor();

  await page.getByRole("button", { name: "训练日志", exact: true }).click();
  await page.getByLabel("训练名称").fill("力量测试");
  await page.getByLabel("选择要添加的动作").selectOption({
    label: "测试暂停深蹲 · 杠铃",
  });
  await page.getByRole("button", { name: "添加动作" }).click();
  await page.getByLabel("测试暂停深蹲 第 1 组重量").fill("100");
  await page.getByLabel("测试暂停深蹲 第 1 组次数").fill("5");
  await page.getByRole("button", { name: "保存本次训练" }).click();
  await page.getByRole("heading", { name: "力量测试" }).waitFor();

  await page.getByRole("button", { name: "趋势洞察", exact: true }).click();
  await page.getByLabel("趋势动作").selectOption({ label: "测试暂停深蹲" });
  await page.getByRole("heading", { name: "测试暂停深蹲 · 负荷趋势" }).waitFor();
  await page.locator(".line-chart").waitFor();
  await page.getByText("1 个数据点", { exact: true }).waitFor();

  await page.getByRole("button", { name: /数据/ }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /导出 JSON/ }).click();
  const download = await downloadPromise;
  await download.saveAs(exportPath);

  await page.getByRole("button", { name: /清空/ }).click();
  await page.getByText("0 次训练已自动保存在此浏览器").waitFor();

  await page.locator('input[type="file"]').setInputFiles(exportPath);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "训练日志", exact: true }).click();
  await page.getByRole("heading", { name: "力量测试" }).waitFor();
  await page.getByText("测试暂停深蹲", { exact: true }).first().waitFor();

  await page.getByRole("button", { name: "配重计算", exact: true }).click();
  await page.getByLabel("配重目标总重").fill("100");
  await page.getByText("精确可达", { exact: true }).waitFor();
  await page.getByText("25 kg × 1", { exact: true }).waitFor();
  await page.getByText("15 kg × 1", { exact: true }).waitFor();

  await page.getByRole("button", { name: "训练日志", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: screenshotPath,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  if (horizontalOverflow > 1) {
    throw new Error(`Mobile layout overflows horizontally by ${horizontalOverflow}px`);
  }
  await page.screenshot({
    path: mobileScreenshotPath,
    fullPage: false,
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        flow: [
          "create custom exercise",
          "record workout",
          "view PR and chart",
          "export JSON",
          "clear all data",
          "import JSON and restore",
          "verify plate calculator",
        ],
        exportPath,
        screenshotPath,
        mobileScreenshotPath,
      },
      null,
      2,
    ),
  );
  passed = true;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
  // Some Edge builds emit a late TargetClosed event after a clean close.
  // Ending the short-lived test process avoids turning that event into a false failure.
  process.exit(passed ? 0 : 1);
}
