/**
 * The microphone paths, end to end, with Chrome's fake microphone playing a
 * sung Yaman aroh and avaroh (generated, Sa = C3). Checks that:
 *   - the Analyzer records from the microphone and produces a report
 *   - Riyaz (paltas) runs with the microphone and scores notes
 *   - the tanpura starts and stops
 * Any page error fails the run.
 *
 *   npm run build:site && npm run e2e:mic
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const wav = process.argv[2];
if (!wav || !existsSync(wav)) { console.error("Usage: node e2e/mic.mjs <voice.wav>"); process.exit(1); }
const PORT = 4183;
const BASE = `http://localhost:${PORT}/`;
const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find(p => p && existsSync(p));
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await wait(500); }
const browser = await puppeteer.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`],
});
const errors = [];
let passed = 0, failed = 0;
async function flow(name, fn) {
  const before = errors.length;
  try {
    await fn();
    if (errors.length > before) throw new Error(`page error: ${errors.slice(before).join("; ")}`);
    passed++; console.log(`  ok  ${name}`);
  } catch (e) { failed++; console.log(`  FAIL ${name}: ${e.message}`); }
}
async function open() {
  const p = await browser.newPage();
  await p.setViewport({ width: 1366, height: 900 });
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
  await p.evaluateOnNewDocument(() => { if (!sessionStorage.getItem("mic")) { localStorage.clear(); localStorage.setItem("naad.lang", "en"); sessionStorage.setItem("mic", "1"); } });
  await p.goto(BASE, { waitUntil: "networkidle0" });
  await (await p.waitForSelector(".ln-open")).click();
  await p.waitForSelector(".pp-field input");
  await p.type(".pp-field input", "Mic test");
  await (await p.$("button[type=submit]")).click();
  await p.waitForSelector(".app-main h1", { timeout: 15000 });
  return p;
}
const go = (p, label) => p.$$eval(".nv-link", (bs, l) => bs.find(b => b.textContent.includes(l)).click(), label);

await flow("Analyzer records from the microphone and reports the take", async () => {
  const p = await open();
  await go(p, "Analysis");
  await p.waitForSelector(".az-rec-btn");
  await p.click(".az-rec-btn");
  await wait(9000);
  await p.click(".az-rec-btn");
  await p.waitForSelector(".tr-summary", { timeout: 60000 });
  const pct = await p.$eval(".tr-gauge-n", e => e.textContent.trim());
  const n = parseInt(pct, 10);
  if (!(n >= 50)) throw new Error(`in-tune share ${pct} for a clean synthetic aroh`);
  console.log(`      in tune: ${pct}`);
  await p.close();
});

await flow("an uploaded recording is analysed, shared as a link, and the link opens", async () => {
  const p = await open();
  await go(p, "Analysis");
  const input = await p.waitForSelector("[data-testid=audio-upload]");
  await input.uploadFile(wav);
  await p.waitForSelector(".tr-summary", { timeout: 60000 });
  await p.evaluate(() => { try { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); } catch { /* fine */ } });
  const shareBtn = await p.waitForSelector("xpath/.//button[contains(., 'Share') or contains(., 'link')]", { timeout: 8000 });
  await shareBtn.click();
  await p.waitForSelector(".sh-link", { timeout: 8000 });
  const url = await p.$eval(".sh-link", e => e.value);
  if (!url.includes("#take=")) throw new Error(`share link ${url}`);
  const v = await browser.newPage();
  v.on("pageerror", e => errors.push(e.message));
  await v.goto(url.replace(/^https?:\/\/[^/]+\//, BASE), { waitUntil: "networkidle0" });
  await v.waitForSelector(".st-shared", { timeout: 15000 });
  const h = await v.$eval(".st-shared h1", e => e.textContent);
  if (!/Yaman|Riyaz/.test(h)) throw new Error(`shared view heading ${h}`);
  await v.close(); await p.close();
});

await flow("Riyaz runs a palta with the microphone and scores notes", async () => {
  const p = await open();
  await go(p, "Riyaz");
  const start = await p.waitForSelector("xpath/.//button[contains(., 'Start')]");
  await start.click();
  await wait(14000);
  const stop = await p.$("xpath/.//button[contains(., 'Stop')]");
  if (stop) await stop.click();
  await wait(1500);
  const scored = await p.$$eval(".pr-controls ~ * [class*=bg-], .flex.flex-wrap.gap-1\\.5 > *", els => els.filter(e => /−|\+|±|\d/.test(e.textContent)).length).catch(() => 0);
  const body = await p.evaluate(() => document.body.innerText);
  if (/Microphone|permission|not allowed/i.test(body) && /error/i.test(body)) throw new Error("microphone error shown");
  if (scored < 3) throw new Error(`only ${scored} notes were scored`);
  console.log(`      note cells with a reading: ${scored}`);
  await p.close();
});

await flow("tanpura starts and stops", async () => {
  const p = await open();
  await go(p, "Tanpura");
  const play = await p.waitForSelector("xpath/.//button[contains(., 'Play') or contains(., 'Start')]", { timeout: 8000 });
  await play.click();
  await wait(2500);
  const running = await p.evaluate(() => document.body.innerText.includes("Stop"));
  if (!running) throw new Error("no Stop button after starting");
  const stop = await p.$("xpath/.//button[contains(., 'Stop')]");
  await stop.click();
  await wait(800);
  await p.close();
});

await browser.close();
server.kill();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
