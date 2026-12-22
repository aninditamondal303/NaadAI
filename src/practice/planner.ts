/**
 * Daily riyaz planner. The order follows a common riyaz routine:
 * aakar warm-up -> Sa sadhana -> kharaj -> paltas -> raag practice -> taans
 * -> ear training. Time given to each step adapts to the singer's real
 * measurements, and each step says which measurement it is based on.
 * With no measurements yet, it says so and uses an even split.
 */
import type { ComprehensiveRaag } from "../data/allRaags";
import type { PracticeRecord } from "../lib/practiceHistory";
import { raagsForHour } from "./raagTime";
import { weakSwaras } from "./weakSwaras";
import type { Lang } from "../i18n/strings";

const pick = (l: Lang, en: string, hi: string, bn: string) => (l === "hi" ? hi : l === "bn" ? bn : en);

export interface PlanStep {
  id: "aakar" | "sa-sadhana" | "kharaj" | "paltas" | "raag" | "taans" | "ear";
  title: string;
  minutes: number;
  /** Why this step got this much time, citing real measurements only. */
  reason: string;
  /** Where in the app to do it. */
  goTo: { tab: "analyzer" | "practice" | "tanpura"; mode?: string };
}

const SPEEDS = ["", "thah", "dugun", "tigun", "chaugun"];

export function buildPlan(history: PracticeRecord[], raags: ComprehensiveRaag[], totalMinutes: number, now = new Date(), lang: Lang = "en"): PlanStep[] {
  const L = (en: string, hi: string, bn: string) => pick(lang, en, hi, bn);
  const sadhana = history.filter((r): r is Extract<PracticeRecord, { kind: "sa-sadhana" }> => r.kind === "sa-sadhana");
  const analyses = history.filter((r): r is Extract<PracticeRecord, { kind: "analysis" }> => r.kind === "analysis");
  const paltas = history.filter((r): r is Extract<PracticeRecord, { kind: "palta" | "pakad" }> => r.kind === "palta" || r.kind === "pakad");
  const quizzes = history.filter((r): r is Extract<PracticeRecord, { kind: "ear-quiz" }> => r.kind === "ear-quiz");

  // weights (relative); adjusted by measurements below
  const w = { aakar: 1, "sa-sadhana": 2, kharaj: 1.5, paltas: 2.5, raag: 3, taans: 1, ear: 1 };
  const reasons: Record<keyof typeof w, string> = {
    aakar: L("Open the voice gently on \"aa\" before measuring anything.", "कुछ भी मापने से पहले \"आ\" पर धीरे से आवाज़ खोलिए।", "কিছু মাপার আগে \"আ\"-তে আস্তে গলা খুলুন।"),
    "sa-sadhana": L("No Sa sadhana measured yet: start by holding Sa against the tanpura.", "अभी तक सा साधना नहीं मापी गई: तानपुरे के साथ सा ठहराकर शुरू कीजिए।", "এখনও সা সাধনা মাপা হয়নি: তানপুরার সঙ্গে সা ধরে শুরু করুন।"),
    kharaj: L("No recordings analysed yet, so your lower range isn't known.", "अभी तक कोई रिकॉर्डिंग विश्लेषित नहीं हुई, इसलिए आपकी निचली पहुँच ज्ञात नहीं है।", "এখনও কোনো রেকর্ডিং বিশ্লেষণ হয়নি, তাই আপনার নিচের সীমা জানা নেই।"),
    paltas: L("No paltas practised yet: start at thah.", "अभी तक कोई पलटा नहीं गाया: ठाह लय से शुरू कीजिए।", "এখনও কোনো পাল্টা অনুশীলন হয়নি: ঠাহ লয় থেকে শুরু করুন।"),
    raag: L("Practise the raag of this time of day.", "दिन के इस समय का राग गाइए।", "দিনের এই সময়ের রাগ অনুশীলন করুন।"),
    taans: L("Short fast passages as a guide; the app doesn't score taans.", "मार्गदर्शन के लिए छोटे तेज़ अंश; ऐप तानों को अंक नहीं देता।", "নির্দেশনার জন্য ছোট দ্রুত অংশ; অ্যাপ তানের নম্বর দেয় না।"),
    ear: L("No ear-training quiz taken yet.", "अभी तक कान की तालीम की कोई प्रश्नोत्तरी नहीं ली।", "এখনও কানের তালিমের কোনো কুইজ দেওয়া হয়নি।"),
  };

  const lastSadhana = sadhana[sadhana.length - 1];
  if (lastSadhana) {
    const unsteady = lastSadhana.wobbleCents > 8 || Math.abs(lastSadhana.medianOffsetCents) > 10;
    const short = lastSadhana.longestHoldSec < 10;
    w["sa-sadhana"] = unsteady || short ? 3 : 1.5;
    const hold = lastSadhana.longestHoldSec.toFixed(1), off = Math.abs(lastSadhana.medianOffsetCents).toFixed(0), wob = lastSadhana.wobbleCents.toFixed(1), sharp = lastSadhana.medianOffsetCents >= 0, extra = unsteady || short;
    reasons["sa-sadhana"] = L(
      `Last Sa sadhana: held ${hold} s, ${off} cents ${sharp ? "sharp" : "flat"}, wobble ±${wob} cents${extra ? ", so extra time today." : "."}`,
      `पिछली सा साधना: ${hold} s ठहराव, ${off} सेंट ${sharp ? "ऊँचा" : "नीचा"}, कंपन ±${wob} सेंट${extra ? ", इसलिए आज अधिक समय।" : "।"}`,
      `শেষ সা সাধনা: ${hold} s ধরে রাখা, ${off} সেন্ট ${sharp ? "চড়া" : "খাদে"}, কম্পন ±${wob} সেন্ট${extra ? ", তাই আজ বেশি সময়।" : "।"}`);
  }

  const withRange = analyses.filter(a => a.lowest);
  if (withRange.length) {
    const lowestSemis = Math.min(...withRange.map(a => 12 * Math.log2(a.lowest!.hz / a.saHz)));
    const reachesMandraPa = lowestSemis <= -5 + 0.5;
    w.kharaj = reachesMandraPa ? 1 : 2;
    const ls = lowestSemis.toFixed(0);
    reasons.kharaj = L(
      `Lowest held note so far is ${ls} semitones from Sa${reachesMandraPa ? " (mandra Pa or below)." : ", above mandra Pa, so extra kharaj today."}`,
      `अब तक का सबसे नीचा ठहरा स्वर सा से ${ls} सेमिटोन पर है${reachesMandraPa ? " (मंद्र प या उससे नीचे)।" : ", मंद्र प से ऊपर, इसलिए आज अधिक खरज।"}`,
      `এ পর্যন্ত সবচেয়ে নিচের ধরা স্বর সা থেকে ${ls} সেমিটোন${reachesMandraPa ? " (মন্দ্র পা বা তার নিচে)।" : ", মন্দ্র পা-র ওপরে, তাই আজ বেশি খরজ।"}`);
  }

  const weak = weakSwaras(history, lang).slice(0, 2);
  if (paltas.length) {
    const best = Math.max(0, ...paltas.filter(p => p.score >= 85).map(p => p.speed));
    reasons.paltas = best
      ? L(`Highest clean speed so far: ${SPEEDS[best]}.`, `अब तक की सबसे तेज़ साफ़ लय: ${SPEEDS[best]}।`, `এ পর্যন্ত সবচেয়ে দ্রুত পরিষ্কার লয়: ${SPEEDS[best]}।`)
      : L("No palta passed at 85 yet: stay at thah until it's clean.", "अभी तक कोई पलटा 85 पर पास नहीं हुआ: साफ़ होने तक ठाह पर रहिए।", "এখনও কোনো পাল্টা ৮৫-তে পাস হয়নি: পরিষ্কার না হওয়া পর্যন্ত ঠাহ-তে থাকুন।");
  }
  if (weak.length) {
    w.paltas += 1;
    const list = weak.map(s => `${s.name} (${s.reason})`);
    reasons.paltas += L(` Include weak-swara paltas for ${list.join(" and ")}.`, ` कमज़ोर स्वरों के पलटे भी गाइए: ${list.join(" और ")}।`, ` দুর্বল স্বরের পাল্টাও করুন: ${list.join(" ও ")}।`);
  }

  const timeRaags = raagsForHour(raags, now.getHours());
  if (timeRaags.length) { const names = timeRaags.slice(0, 4).map(r => r.name.replace(/^Raag\s+/i, "")).join(", "); reasons.raag = L(`Raags for this time of day: ${names}.`, `दिन के इस समय के राग: ${names}।`, `দিনের এই সময়ের রাগ: ${names}।`); }

  if (quizzes.length) {
    const last = quizzes[quizzes.length - 1];
    const pct = (100 * last.correct) / last.total;
    w.ear = pct < 70 ? 1.5 : 1;
    reasons.ear = L(`Last quiz: ${last.correct} of ${last.total} correct.`, `पिछली प्रश्नोत्तरी: ${last.total} में से ${last.correct} सही।`, `শেষ কুইজ: ${last.total}টির মধ্যে ${last.correct}টি ঠিক।`);
  }

  const order: (keyof typeof w)[] = ["aakar", "sa-sadhana", "kharaj", "paltas", "raag", "taans", "ear"];
  const totalW = order.reduce((s, k) => s + w[k], 0);
  const titles: Record<keyof typeof w, string> = {
    aakar: L("Aakar warm-up", "आकार से गला खोलना", "আকারে গলা খোলা"), "sa-sadhana": L("Sa sadhana", "सा साधना", "সা সাধনা"),
    kharaj: L("Kharaj (low notes)", "खरज (नीचे के स्वर)", "খরজ (নিচের স্বর)"), paltas: L("Paltas", "पलटे", "পাল্টা"),
    raag: L("Raag practice", "राग अभ्यास", "রাগ অনুশীলন"), taans: L("Taans", "तानें", "তান"), ear: L("Ear training", "कान की तालीम", "কানের তালিম"),
  };
  const goTo: Record<keyof typeof w, PlanStep["goTo"]> = {
    aakar: { tab: "tanpura" }, "sa-sadhana": { tab: "analyzer", mode: "sadhana" }, kharaj: { tab: "tanpura" },
    paltas: { tab: "practice" }, raag: { tab: "analyzer", mode: "singing" }, taans: { tab: "tanpura" }, ear: { tab: "practice", mode: "ear" },
  };
  return order.map(k => ({
    id: k,
    title: titles[k],
    minutes: Math.max(2, Math.round((w[k] / totalW) * totalMinutes)),
    reason: reasons[k],
    goTo: goTo[k],
  }));
}
