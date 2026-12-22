/**
 * Full analysis of one recording, including how Sa is chosen, as one pure
 * function. Runs in a Web Worker in the app (so long recordings don't freeze
 * the page) and directly in tests.
 */
import { centsBetween } from "./music";
import { summariseTake, type TakeMeasurements } from "./summary";
import { trackPitch } from "./track";
import type { PitchTrack } from "./types";

export interface AnalyseRequest {
  samples: Float32Array;
  sampleRate: number;
  /** The singer's Sa from their profile. */
  saHz: number;
  /** "mine": measure against the profile Sa; "detect": find Sa in the recording. */
  saChoice: "mine" | "detect";
  allowedSwaras: number[];
  /** Language for the notes: English (default), Hindi or Bengali. */
  lang?: "en" | "hi" | "bn";
}

export interface AnalyseResult {
  m: TakeMeasurements;
  track: PitchTrack;
  /** Plain-language notes about how Sa was chosen or data quality. */
  notes: string[];
}

export function analyseRecording(req: AnalyseRequest): AnalyseResult {
  const { samples, sampleRate, saHz, saChoice, allowedSwaras } = req;
  const lang = req.lang ?? "en";
  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);
  const track = trackPitch(samples, sampleRate, "mpm");
  const notes: string[] = [];
  let m = summariseTake(track, saChoice === "mine"
    ? { saHz, expectedSaHz: saHz, allowedSwaras }
    : { expectedSaHz: saHz, allowedSwaras });
  const det = m.saDetection;

  if (saChoice === "detect") {
    if (!det || det.saHz === null || det.unsure) {
      const guess = det && det.saHz ? { hz: det.saHz.toFixed(1), c: (det.confidence * 100).toFixed(0) } : null;
      notes.push(L(
        `Couldn't detect Sa confidently from this recording${guess ? ` (best guess ${guess.hz} Hz, confidence ${guess.c}%)` : ""}. Measured against your Sa (${saHz.toFixed(1)} Hz) instead.`,
        `इस रिकॉर्डिंग से सा भरोसे से नहीं मिल सका${guess ? ` (सबसे निकट अनुमान ${guess.hz} Hz, विश्वास ${guess.c}%)` : ""}। इसलिए आपके सा (${saHz.toFixed(1)} Hz) के सापेक्ष मापा गया।`,
        `এই রেকর্ডিং থেকে সা নিশ্চিতভাবে পাওয়া যায়নি${guess ? ` (সবচেয়ে কাছের অনুমান ${guess.hz} Hz, আস্থা ${guess.c}%)` : ""}। তাই আপনার সা (${saHz.toFixed(1)} Hz) ধরে মাপা হয়েছে।`));
      m = summariseTake(track, { saHz, expectedSaHz: saHz, allowedSwaras });
    } else {
      const hz = det.saHz.toFixed(1), c = (det.confidence * 100).toFixed(0), sec = det.steadySec.toFixed(0);
      notes.push(L(
        `Sa detected from the recording: ${hz} Hz (confidence ${c}%, based on ${sec} s of steady singing).`,
        `रिकॉर्डिंग से मिला सा: ${hz} Hz (विश्वास ${c}%, ${sec} s के स्थिर गायन पर आधारित)।`,
        `রেকর্ডিং থেকে পাওয়া সা: ${hz} Hz (আস্থা ${c}%, ${sec} s স্থির গানের ভিত্তিতে)।`));
    }
  } else if (det && det.saHz !== null && !det.unsure && Math.abs(centsBetween(det.saHz, saHz)) > 50) {
    const hz = det.saHz.toFixed(1), mine = saHz.toFixed(1);
    notes.push(L(
      `This recording seems to use a different Sa (about ${hz} Hz) from yours (${mine} Hz). If so, choose "Find Sa in the recording" and analyse again.`,
      `लगता है इस रिकॉर्डिंग का सा (लगभग ${hz} Hz) आपके सा (${mine} Hz) से अलग है। ऐसा हो तो "रिकॉर्डिंग से सा खोजें" चुनकर फिर से विश्लेषण कीजिए।`,
      `মনে হচ্ছে এই রেকর্ডিংয়ের সা (প্রায় ${hz} Hz) আপনার সা (${mine} Hz) থেকে আলাদা। তাই হলে "রেকর্ডিং থেকে সা খুঁজুন" বেছে আবার বিশ্লেষণ করুন।`));
  }
  if (m.voicedSec < 2) notes.push(L(
    "Very little clear singing was found in this recording, so these numbers are based on very little data.",
    "इस रिकॉर्डिंग में बहुत कम साफ़ गायन मिला, इसलिए ये आँकड़े बहुत कम डेटा पर आधारित हैं।",
    "এই রেকর্ডিংয়ে খুব কম স্পষ্ট গান পাওয়া গেছে, তাই এই সংখ্যাগুলি খুব কম তথ্যের ভিত্তিতে।"));
  return { m, track, notes };
}
