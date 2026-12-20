import { chromium } from "playwright";
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert";

const PORT = 3093;
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = path.resolve(process.cwd(), "artifacts", "simplify");
fs.mkdirSync(OUT_DIR, { recursive: true });

function httpCheck(route: string): Promise<{ status: number; location?: string }> {
  return new Promise((resolve) => {
    http
      .get(`${BASE_URL}${route}`, (res) => {
        res.resume();
        resolve({ status: res.statusCode || 500, location: res.headers.location });
      })
      .on("error", () => resolve({ status: 500 }));
  });
}

async function waitForServer(retries = 30): Promise<boolean> {
  for (let i = 0; i < retries; i++) {
    const res = await httpCheck("/dashboard");
    if (res.status === 200) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function main() {
  const srv = spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["next", "start", "-p", String(PORT)], {
    stdio: "pipe",
    shell: true,
  });

  const ready = await waitForServer();
  if (!ready) {
    srv.kill();
    throw new Error("Server failed to start on port " + PORT);
  }

  try {
    // 1. Route crawl & Redirect checks
    const redirectChecks = [
      { from: "/library", expectedLoc: "/my-prompts" },
      { from: "/evaluate", expectedLoc: "/labs/compare" },
      { from: "/challenges", expectedLoc: "/dashboard" },
      { from: "/labs/security", expectedLoc: "/arena" },
      { from: "/labs/workflow", expectedLoc: "/workflow" },
    ];
    for (const rc of redirectChecks) {
      const res = await httpCheck(rc.from);
      assert.ok(res.status >= 300 && res.status < 400, `${rc.from} should redirect (got ${res.status})`);
      assert.ok(res.location?.includes(rc.expectedLoc), `${rc.from} should redirect to ${rc.expectedLoc} (got ${res.location})`);
      console.log(`✓ Redirect ${rc.from} -> ${res.location} [HTTP ${res.status}]`);
    }

    const coreRoutes = ["/", "/academy", "/labs", "/workflow", "/my-prompts", "/dashboard", "/arena", "/labs/compare"];
    for (const route of coreRoutes) {
      const res = await httpCheck(route);
      assert.strictEqual(res.status, 200, `${route} must return 200`);
      console.log(`✓ Route ${route} [HTTP 200]`);
    }

    const browser = await chromium.launch({ channel: "msedge", headless: true });

    // 2. After Nav + Dashboard 1440 screenshot
    const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctxDesktop.newPage();
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "after-nav-1440.png"), clip: { x: 0, y: 0, width: 1440, height: 90 } });
    await page.screenshot({ path: path.join(OUT_DIR, "dashboard-1440.png"), fullPage: true });

    const dashSections = await page.locator("main section, div.mx-auto > section").count();
    const dashText = await page.locator("body").innerText();
    assert.strictEqual(dashSections, 6, `Dashboard must have exactly 6 sections, found ${dashSections}`);
    assert.ok(dashText.includes("Continue"), "Dashboard has Continue button");
    assert.ok(dashText.includes("Module progress"), "Dashboard has Module progress");
    assert.ok(dashText.includes("Last three experiments"), "Dashboard has Last three experiments");
    assert.ok(dashText.includes("Badges"), "Dashboard has Badges");
    assert.ok(dashText.includes("My Prompts"), "Dashboard has Saved prompts / My Prompts");
    console.log(`✓ Dashboard 1440 verified (exactly ${dashSections} sections)`);
    await ctxDesktop.close();

    // 3. Dashboard 360 screenshot
    const ctxMobile = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const mPage = await ctxMobile.newPage();
    await mPage.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
    await mPage.waitForTimeout(500);
    await mPage.screenshot({ path: path.join(OUT_DIR, "dashboard-360.png"), fullPage: true });
    console.log("✓ Captured dashboard-360.png");
    await ctxMobile.close();

    // 4. Workflow Builder Screen Recording: add 3 nodes, connect, press Run
    const ctxVideo = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: OUT_DIR, size: { width: 1280, height: 720 } },
    });
    const wPage = await ctxVideo.newPage();
    await wPage.goto(`${BASE_URL}/workflow`, { waitUntil: "networkidle" });
    await wPage.waitForTimeout(400);

    // Click Blank
    await wPage.getByRole("button", { name: "Blank", exact: true }).click();
    await wPage.waitForTimeout(250);

    // Add 3 boxes: Input, Prompt, Output
    await wPage.getByRole("button", { name: "Input", exact: true }).click();
    await wPage.waitForTimeout(200);
    await wPage.getByRole("button", { name: "Prompt", exact: true }).click();
    await wPage.waitForTimeout(200);
    await wPage.getByRole("button", { name: "Output", exact: true }).click();
    await wPage.waitForTimeout(250);

    // Click Auto-layout so nodes are cleanly separated
    await wPage.getByRole("button", { name: /Auto-layout/i }).click();
    await wPage.waitForTimeout(300);

    // Connect node 0 -> node 1 -> node 2 using mouse drag between handles
    const sourceHandles = wPage.locator(".react-flow__handle-right");
    const targetHandles = wPage.locator(".react-flow__handle-left");
    const s0 = await sourceHandles.nth(0).boundingBox();
    const t0 = await targetHandles.nth(0).boundingBox();
    if (s0 && t0) {
      await wPage.mouse.move(s0.x + s0.width / 2, s0.y + s0.height / 2);
      await wPage.mouse.down();
      await wPage.mouse.move(t0.x + t0.width / 2, t0.y + t0.height / 2, { steps: 10 });
      await wPage.mouse.up();
    }
    await wPage.waitForTimeout(250);
    const s1 = await sourceHandles.nth(1).boundingBox();
    const t1 = await targetHandles.nth(1).boundingBox();
    if (s1 && t1) {
      await wPage.mouse.move(s1.x + s1.width / 2, s1.y + s1.height / 2);
      await wPage.mouse.down();
      await wPage.mouse.move(t1.x + t1.width / 2, t1.y + t1.height / 2, { steps: 10 });
      await wPage.mouse.up();
    }
    await wPage.waitForTimeout(300);

    // Press Run
    await wPage.getByRole("button", { name: /^Run$/ }).click();
    await wPage.waitForTimeout(1500);

    const videoPath = await wPage.video()?.path();

    // 5. Drag 20 nodes FPS benchmark
    for (let i = 0; i < 17; i++) {
      await wPage.getByRole("button", { name: "Input", exact: true }).click();
    }
    await wPage.waitForTimeout(300);
    const nodeCount = await wPage.locator(".react-flow__node").count();
    assert.ok(nodeCount >= 20, `Expected >= 20 nodes, got ${nodeCount}`);

    // Measure rAF FPS while dragging node 0 across canvas
    const dragBox = await wPage.locator(".react-flow__node").first().boundingBox();
    await wPage.evaluate(`
      window.__frames = 0;
      window.__running = true;
      (function tick() {
        if (!window.__running) return;
        window.__frames++;
        requestAnimationFrame(tick);
      })();
    `);
    const tStart = Date.now();
    if (dragBox) {
      await wPage.mouse.move(dragBox.x + 40, dragBox.y + 16);
      await wPage.mouse.down();
      for (let step = 1; step <= 30; step++) {
        await wPage.mouse.move(dragBox.x + 40 + step * 6, dragBox.y + 16 + (step % 5) * 4);
      }
      await wPage.mouse.up();
    }
    const elapsedSec = (Date.now() - tStart) / 1000;
    const frames = (await wPage.evaluate(`
      window.__running = false;
      window.__frames;
    `)) as number;
    const fps = Math.round(frames / Math.max(elapsedSec, 0.1));
    console.log(`✓ Dragging ${nodeCount} nodes measured at ~${fps} FPS (${frames} frames in ${elapsedSec.toFixed(2)}s)`);

    await ctxVideo.close();
    if (videoPath && fs.existsSync(videoPath)) {
      const targetWebm = path.join(OUT_DIR, "workflow-run.webm");
      if (fs.existsSync(targetWebm)) fs.unlinkSync(targetWebm);
      fs.renameSync(videoPath, targetWebm);
      console.log(`✓ Saved screen recording: artifacts/simplify/workflow-run.webm`);
    }

    await browser.close();
    console.log("\nALL SIMPLIFY & SMOOTH ACCEPTANCE CHECKS PASSED!");
  } finally {
    srv.kill();
  }
}

main().catch((err) => {
  console.error("ACCEPTANCE FAILED:", err);
  process.exit(1);
});
