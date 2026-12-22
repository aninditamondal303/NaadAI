/**
 * Bandishes entered by the singer (from their guru or a book), saved in this
 * browser for the current profile. Stored in the same swaralipi format as
 * the app's compositions (see src/data/compositions.ts).
 */
import type { Composition } from "../data/compositions";
import { currentProfileId } from "./profiles";
import { parseLine } from "../practice/swaralipi";

const key = () => `naad.userBandish.v1.${currentProfileId() ?? "guest"}`;

export interface UserComposition extends Composition { user: true; source: string }

export function loadUserBandishes(): UserComposition[] {
  try { return JSON.parse(localStorage.getItem(key()) ?? "[]"); } catch { return []; }
}

export function saveUserBandishes(list: UserComposition[]) {
  localStorage.setItem(key(), JSON.stringify(list));
}

/** Check a swaralipi block: one avartan per line, every token a swara, "-" or "_". */
type Lang = "en" | "hi" | "bn";
const pick = (l: Lang, en: string, hi: string, bn: string) => (l === "hi" ? hi : l === "bn" ? bn : en);

export function checkBlock(text: string, matras: number, lang: Lang = "en"): { lines: string[]; errors: string[] } {
  const lines = text.split(/\r?\n/).map(l => l.trim().replace(/\s+/g, " ")).filter(Boolean);
  const errors: string[] = [];
  lines.forEach((l, i) => {
    const n = l.split(" ").length;
    if (n !== matras) errors.push(pick(lang, `Line ${i + 1} has ${n} matras; this taal has ${matras}.`, `पंक्ति ${i + 1} में ${n} मात्राएँ हैं; इस ताल में ${matras} हैं।`, `লাইন ${i + 1}-এ ${n} মাত্রা আছে; এই তালে ${matras}।`));
    try { parseLine(l); } catch { errors.push(pick(lang, `Line ${i + 1} has a token that is not a swara.`, `पंक्ति ${i + 1} में कुछ ऐसा है जो स्वर नहीं है।`, `লাইন ${i + 1}-এ এমন কিছু আছে যা স্বর নয়।`)); }
    if (/[^SrRgGmMPdDnN,'.\-_ ]/.test(l)) errors.push(pick(lang, `Line ${i + 1}: use S r R g G m M P d D n N, "," for mandra, "'" for taar, "-" to hold, "." to join swaras in one matra.`, `पंक्ति ${i + 1}: S r R g G m M P d D n N लिखें, मंद्र के लिए ",", तार के लिए "'", ठहराव के लिए "-", एक मात्रा में स्वर जोड़ने के लिए "."।`, `লাইন ${i + 1}: S r R g G m M P d D n N লিখুন, মন্দ্রের জন্য ",", তারের জন্য "'", ধরে রাখতে "-", এক মাত্রায় স্বর জুড়তে "."।`));
  });
  return { lines, errors };
}

export function checkWords(text: string, matras: number, count: number, lang: Lang = "en"): { lines: string[]; errors: string[] } {
  const lines = text.split(/\r?\n/).map(l => l.trim().replace(/\s+/g, " ")).filter(Boolean);
  const errors: string[] = [];
  if (lines.length && lines.length !== count) errors.push(pick(lang, `There are ${lines.length} lines of words for ${count} lines of swaras.`, `स्वरों की ${count} पंक्तियों के लिए बोलों की ${lines.length} पंक्तियाँ हैं।`, `স্বরের ${count}টি লাইনের জন্য বাণীর ${lines.length}টি লাইন আছে।`));
  lines.forEach((l, i) => { const n = l.split(" ").length; if (n !== matras) errors.push(pick(lang, `Words line ${i + 1} has ${n} syllables; it needs ${matras} (use "-" for a held syllable).`, `बोलों की पंक्ति ${i + 1} में ${n} अक्षर हैं; ${matras} चाहिए (ठहरे अक्षर के लिए "-")।`, `বাণীর লাইন ${i + 1}-এ ${n}টি অক্ষর আছে; ${matras}টি দরকার (ধরা অক্ষরের জন্য "-")।`)); });
  return { lines, errors };
}
