/**
 * Music terms stored in English in the raag data (thaat, jati, time), shown
 * in Hindi or Bengali when that language is chosen.
 */
import type { Lang } from "./strings";
import { parseTimeRange } from "../practice/raagTime";

const THAAT: Record<string, [string, string]> = {
  Bilawal: ["बिलावल", "বিলাবল"], Kalyan: ["कल्याण", "কল্যাণ"], Khamaj: ["खमाज", "খাম্বাজ"], Kafi: ["काफ़ी", "কাফি"],
  Asavari: ["आसावरी", "আশাবরী"], Bhairavi: ["भैरवी", "ভৈরবী"], Bhairav: ["भैरव", "ভৈরব"], Todi: ["तोड़ी", "তোড়ি"],
  Marwa: ["मारवा", "মারোয়া"], Poorvi: ["पूर्वी", "পূরবী"],
};

/** "Kalyan" → "कल्याण" (Hindi) / "কল্যাণ" (Bengali); other names are returned unchanged. */
export function thaatName(t: string, lang: Lang): string {
  const e = THAAT[t];
  return !e || lang === "en" ? t : e[lang === "hi" ? 0 : 1];
}

/** "Kalyan thaat" in the chosen language. */
export function thaatLabel(t: string, lang: Lang): string {
  return lang === "hi" ? `${thaatName(t, lang)} थाट` : lang === "bn" ? `${thaatName(t, lang)} ঠাট` : `${t} thaat`;
}

const JATI: Record<string, [string, string]> = {
  sampurna: ["संपूर्ण", "সম্পূর্ণ"], sampoorna: ["संपूर्ण", "সম্পূর্ণ"], shadav: ["षाडव", "ষাড়ব"], shadava: ["षाडव", "ষাড়ব"],
  audav: ["औडव", "ঔড়ব"], audava: ["औडव", "ঔড়ব"], odav: ["औडव", "ঔড়ব"], vakra: ["वक्र", "বক্র"],
};

/** "Audav - Sampurna" → "औडव - संपूर्ण"; unknown words are kept. */
export function jatiLabel(j: string, lang: Lang): string {
  if (lang === "en") return j;
  return j.replace(/[A-Za-z]+/g, w => JATI[w.toLowerCase()]?.[lang === "hi" ? 0 : 1] ?? w);
}

const part = (h: number, lang: Lang) => {
  const hi = h >= 4 && h < 12 ? "सुबह" : h >= 12 && h < 16 ? "दोपहर" : h >= 16 && h < 19 ? "शाम" : "रात";
  const bn = h >= 4 && h < 12 ? "সকাল" : h >= 12 && h < 16 ? "দুপুর" : h >= 16 && h < 19 ? "বিকেল" : "রাত";
  return lang === "hi" ? hi : bn;
};
const clock = (h: number) => (h % 12 === 0 ? 12 : h % 12);

/**
 * The raag's time in the chosen language. English keeps the library's own
 * wording; Hindi and Bengali give the prahar and the clock hours, e.g.
 * "रात का दूसरा प्रहर (रात 9 से 12 बजे)". Times without clock hours (by
 * season or occasion) are left as written.
 */
export function timeLabel(time: string, lang: Lang): string {
  if (lang === "en") return time;
  const r = parseTimeRange(time);
  if (!r) return time;
  const [s, e] = r;
  const idx = Math.floor((((s - 6) % 24) + 24) % 24 / 3); // prahar from the start hour
  const night = idx >= 4, n = (idx % 4) + 1;
  const ordHi = ["पहला", "दूसरा", "तीसरा", "चौथा"][n - 1], ordBn = ["প্রথম", "দ্বিতীয়", "তৃতীয়", "চতুর্থ"][n - 1];
  const prahar = lang === "hi" ? `${night ? "रात" : "दिन"} का ${ordHi} प्रहर` : `${night ? "রাতের" : "দিনের"} ${ordBn} প্রহর`;
  const sameSide = part(s, lang) === part(e, lang);
  const hours = lang === "hi"
    ? `${part(s, lang)} ${clock(s)} से ${sameSide ? "" : `${part(e, lang)} `}${clock(e)} बजे`
    : `${part(s, lang)} ${clock(s)}টা থেকে ${sameSide ? "" : `${part(e, lang)} `}${clock(e)}টা`;
  return `${prahar} (${hours})`;
}
