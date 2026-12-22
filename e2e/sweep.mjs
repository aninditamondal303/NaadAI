/**
 * A wide sweep of the built app in Chrome, for finding breakage that the
 * flow tests don't reach: every screen, every raag page, every library
 * section, in English, Hindi and Bengali, on a desktop and a phone.
 *
 * For each view it records page errors, console errors, failed requests,
 * a page wider than the window, text such as "undefined" or "NaN", and
 * dictionary keys shown raw (e.g. "rdRowNotes").
 *
 *   npm run build:site && npm run e2e:sweep
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const PORT = 4181;
const BASE = `http://localhost:${PORT}/`;
const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium-browser", "/usr/bin/chromium"].find(p => p && existsSync(p));
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await wait(500); }
const browser = await puppeteer.launch({ executablePath: chrome, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });

const problems = [];
const english = new Map(); // text -> where, for Hindi/Bengali runs
const seen = new Set();
const note = (where, what) => { const k = `${where} | ${what}`; if (!seen.has(k)) { seen.add(k); problems.push(k); } };

async function open(viewport, lang) {
  const p = await browser.newPage();
  await p.setViewport(viewport);
  const tag = () => `${viewport.width}px ${lang} ${p.__view ?? "start"}`;
  p.on("pageerror", e => note(tag(), `page error: ${e.message}`));
  p.on("console", m => { if (m.type() === "error") note(tag(), `console: ${m.text().slice(0, 200)}`); });
  p.on("requestfailed", r => note(tag(), `request failed: ${r.url()} ${r.failure()?.errorText}`));
  p.on("response", r => { if (r.status() >= 400) note(tag(), `HTTP ${r.status()}: ${r.url()}`); });
  await p.evaluateOnNewDocument(l => { if (!sessionStorage.getItem("sw")) { localStorage.clear(); localStorage.setItem("naad.lang", l); sessionStorage.setItem("sw", "1"); } }, lang);
  await p.goto(BASE, { waitUntil: "networkidle0" });
  return p;
}

async function check(p, view, viewport) {
  p.__view = view;
  await wait(500);
  const r = await p.evaluate(() => {
    const main = document.body.innerText;
    const raw = [...new Set(main.match(/\b(?:rd|rf|rg|rh|ln|lib|tr|az|pr|nv|tb|jr|cb|ts)[A-Z][A-Za-z]+\b/g) ?? [])];
    const bad = [...new Set(main.match(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|Infinity/g) ?? [])];
    const wide = document.documentElement.scrollWidth;
    const imgs = [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src);
    // elements poking out to the right of the window
    const out = [...document.querySelectorAll("body *")].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > innerWidth + 2 && getComputedStyle(e).position !== "fixed"; })
      .slice(0, 3).map(e => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const eng = [];
    for (let n; (n = walker.nextNode());) {
      const t = n.textContent.trim();
      if (/(?:\b[A-Za-z][a-z]{1,}\b[ ,.'’-]+){3,}/.test(t) && n.parentElement && n.parentElement.offsetParent !== null) eng.push(t.slice(0, 90));
    }
    for (const el of document.querySelectorAll("[aria-label],[title],[placeholder]")) for (const a of ["aria-label", "title", "placeholder"]) { const v = el.getAttribute(a); if (v && /(?:\b[A-Za-z][a-z]+\b\s+){2,}/.test(v)) eng.push(`@${a}: ${v.slice(0, 80)}`); }
    return { raw, bad, wide, imgs, out, eng };
  });
  const where = `${viewport.width}px ${await p.evaluate(() => localStorage.getItem("naad.lang"))} ${view}`;
  if (r.raw.length) note(where, `raw keys: ${r.raw.join(", ")}`);
  if (r.bad.length) note(where, `bad text: ${r.bad.join(", ")}`);
  if (r.wide > viewport.width + 2) note(where, `page ${r.wide}px wide; e.g. ${r.out.join(", ")}`);
  if (!where.includes(" en ")) for (const t of r.eng) if (!english.has(t)) english.set(t, where);
  if (r.imgs.length) note(where, `broken images: ${r.imgs.join(", ")}`);
}

async function enter(p) {
  await (await p.waitForSelector(".ln-open")).click();
  await p.waitForSelector(".pp-field input");
  await p.type(".pp-field input", "Sweep");
  await (await p.$("button[type=submit]")).click();
  await p.waitForSelector(".app-main h1", { timeout: 15000 });
}

/** Every library section, then raag pages: all of them in English on a desktop, a dozen otherwise. */
async function sweepLibrary(p, vp, lang) {
  const sections = await p.$$eval(".lib-sections button", bs => bs.length);
  for (let s = 1; s < sections; s++) {
    await p.$$eval(".lib-sections button", (bs, s) => bs[s].click(), s);
    await wait(600);
    await check(p, `library section ${s}`, vp);
  }
  await p.$$eval(".lib-sections button", bs => bs[0].click());
  await wait(400);
  const count = await p.$$eval(".lib-index li button", bs => bs.length);
  if (count < 125) note(`${vp.width}px ${lang}`, `library lists ${count} raags`);
  const step = lang === "en" && vp.width > 1000 ? 1 : Math.ceil(count / 12);
  for (let i = 0; i < count; i += step) {
    const name = await p.$$eval(".lib-index li button", (bs, i) => { const b = bs[i]; b.click(); return b.querySelector(".lib-name")?.textContent; }, i);
    await p.waitForSelector(".lib-back", { timeout: 5000 }).catch(() => note(`${vp.width}px ${lang}`, `raag ${name} did not open`));
    await check(p, `raag ${name}`, vp);
    await p.$eval(".lib-back", b => b.click()).catch(() => {});
    await p.waitForSelector(".lib-index", { timeout: 5000 }).catch(() => {});
  }
}

const desktop = { width: 1366, height: 860 };
const phone = { width: 390, height: 844, isMobile: true, hasTouch: true };

for (const lang of (process.env.LANGS ?? "en,hi,bn").split(",")) {
  for (const vp of [desktop, phone]) {
    const p = await open(vp, lang);
    await check(p, "landing", vp);
    await enter(p);
    let libraryDone = false;
    // every main screen
    const navSel = vp === desktop ? ".nv-link" : ".nv-tabbar button";
    const n = await p.$$eval(navSel, bs => bs.length);
    for (let i = 0; i < n; i++) {
      const name = await p.$$eval(navSel, (bs, i) => { bs[i].click(); return bs[i].textContent.trim(); }, i);
      await wait(900);
      await check(p, `screen ${i} ${name}`, vp);
      if (await p.$(".lib-head")) { await sweepLibrary(p, vp, lang); libraryDone = true; }
    }
    // phone: the account sheet's extra screens
    if (vp === phone) {
      const extra = await (async () => { await (await p.$(".nv-me-btn")).click(); await p.waitForSelector(".nv-sheet"); return p.$$eval(".nv-sheet-list button", bs => bs.length - 2); })(); // last two: method page, switch singer
      for (let i = 0; i < extra; i++) {
        if (i > 0) { await (await p.$(".nv-me-btn")).click(); await p.waitForSelector(".nv-sheet"); }
        const name = await p.$$eval(".nv-sheet-list button", (bs, i) => { bs[i].click(); return bs[i].textContent.trim(); }, i);
        await wait(900);
        await check(p, `sheet ${i} ${name}`, vp);
        if (!libraryDone && await p.$(".lib-head")) { await sweepLibrary(p, vp, lang); libraryDone = true; }
      }
      await (await p.$(".nv-me-btn")).click(); await p.waitForSelector(".nv-sheet");
      await p.$$eval(".nv-sheet-list button", bs => bs[bs.length - 2].click());
      await wait(900);
      await check(p, "method page", vp);
    }
    if (!libraryDone) note(`${vp.width}px ${lang}`, "library screen was not found");
    await p.close();
    console.log(`swept ${lang} ${vp.width}px`);
  }
}

await browser.close();
server.kill();
if (process.env.ENGLISH) console.log(`\nEnglish text in Hindi/Bengali views (${english.size}):\n` + [...english].map(([t, w]) => `${w} :: ${t}`).join("\n"));
console.log(problems.length ? `\n${problems.length} problems:\n` + problems.join("\n") : "\nNo problems found.");
process.exit(problems.length ? 1 : 0);
