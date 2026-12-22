/**
 * Progress: built only from the practice history saved in this browser
 * (analyses, Sa checks and timed riyaz sessions). A new user sees empty
 * charts with an explanation, never sample data.
 */
import { WeeklyReport } from './progress/WeeklyReport';
import React, { useEffect, useMemo, useState } from 'react';
import { SwaraRing, RiyazThread } from './progress/SwaraRing';
import { useTr, useUi } from '../i18n/ui';
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { loadHistory, onHistoryChange, type PracticeRecord } from '../lib/practiceHistory';
import { minutesPerDay, practiceStreakDays } from '../lib/stats';
import { centsBetween } from '../analysis/music';

const tooltipStyle = { backgroundColor: '#062327', borderColor: '#334155', borderRadius: '12px', fontSize: 11 };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="h-full flex items-center justify-center text-center text-xs text-slate-500 px-6">{children}</div>
);

export const ProgressTab: React.FC = () => {
  const u = useUi();
  const L = useTr();
  const HIGHEST = L("Highest", "सबसे ऊँचा", "সবচেয়ে উঁচু");
  const [history, setHistory] = useState<PracticeRecord[]>(() => loadHistory());
  useEffect(() => onHistoryChange(() => setHistory(loadHistory())), []);

  const analyses = useMemo(() => history.filter((r): r is Extract<PracticeRecord, { kind: "analysis" }> => r.kind === "analysis"), [history]);

  const totalMinutes = useMemo(() => history.reduce((s, r) =>
    s + (r.kind === "riyaz-timer" ? r.minutes : "durationSec" in r ? r.durationSec / 60 : 0), 0), [history]);
  const streak = practiceStreakDays(history);
  const raags = new Set(analyses.map(a => a.raagId)).size;
  const week = minutesPerDay(history, 7).map(d => ({ ...d, minutes: Number(d.minutes.toFixed(1)) }));

  const accuracy = analyses.slice(-20).map((a, i) => ({
    n: `#${analyses.length - Math.min(20, analyses.length) + i + 1}`,
    date: shortDate(a.dateIso),
    within20: a.heldWithin20CentsPct === null ? null : Number(a.heldWithin20CentsPct.toFixed(1)),
    medianCents: a.medianAbsDeviationCents === null ? null : Number(a.medianAbsDeviationCents.toFixed(1)),
  }));

  const sadhana = history
    .filter((r): r is Extract<PracticeRecord, { kind: "sa-sadhana" }> => r.kind === "sa-sadhana")
    .slice(-20)
    .map(r => ({ date: shortDate(r.dateIso), hold: Number(r.longestHoldSec.toFixed(1)), wobble: Number(r.wobbleCents.toFixed(1)) }));

  const breath = analyses
    .filter(a => typeof a.longestPhraseSec === "number")
    .slice(-20)
    .map(a => ({ date: shortDate(a.dateIso), longest: Number(a.longestPhraseSec!.toFixed(1)), typical: a.medianPhraseSec == null ? null : Number(a.medianPhraseSec.toFixed(1)) }));

  // Highest clean speed (score >= 85) per palta / pakad, with the date it was first reached
  const ladder = useMemo(() => {
    const map = new Map<string, { raag: string; exercise: string; speed: number; date: string; attempts: number }>();
    for (const r of history) {
      if (r.kind !== "palta" && r.kind !== "pakad") continue;
      const key = `${r.raagId}:${r.exerciseId}`;
      const e = map.get(key) ?? { raag: r.raagName, exercise: r.exerciseName, speed: 0, date: "", attempts: 0 };
      e.attempts++;
      if (r.score >= 85 && r.speed > e.speed) { e.speed = r.speed; e.date = shortDate(r.dateIso); }
      map.set(key, e);
    }
    return [...map.values()].sort((a, b) => a.raag.localeCompare(b.raag) || a.exercise.localeCompare(b.exercise));
  }, [history]);
  const SPEEDS = ["–", L("Thah", "ठाह", "ঠাহ"), L("Dugun", "दुगुन", "দুগুন"), L("Tigun", "तिगुन", "তিগুন"), L("Chaugun", "चौगुन", "চৌগুন")];

  // Range in cents relative to each session's Sa, so different Sa values compare fairly.
  const range = analyses.filter(a => a.lowest && a.highest).slice(-20).map((a, i) => ({
    n: `#${i + 1}`,
    date: shortDate(a.dateIso),
    low: Number((centsBetween(a.lowest!.hz, a.saHz) / 100).toFixed(1)),
    high: Number((centsBetween(a.highest!.hz, a.saHz) / 100).toFixed(1)),
    lowLabel: a.lowest!.label,
    highLabel: a.highest!.label,
  }));

  return (
    <div className="space-y-6">
      <header className="pg-head">
        <h1 className="pg-title">{u("progressTitle")}</h1>
        <p className="pg-figures">
          <span><b>{totalMinutes >= 60 ? `${(totalMinutes / 60).toFixed(1)} h` : `${Math.round(totalMinutes)} min`}</b> {u("ofRiyaz")}</span>
          <span><b>{streak}</b> {u("daysInRow", streak)}</span>
          <span><b>{analyses.length}</b> {u("recordingsAnalysed")}</span>
          <span><b>{raags}</b> {u("raagsCount", raags)}</span>
        </p>
      </header>
      <WeeklyReport history={history} />
      <section className="pg-hero">
        <SwaraRing analyses={analyses} />
        <RiyazThread days={minutesPerDay(history, 56)} />
      </section>

      <p className="text-[11px] text-slate-500 px-1">
        {L("Built from what you have saved in this browser: recordings analysed in the Analyzer, Sa checks, Sa sadhana, paltas and timed riyaz sessions.", "इस ब्राउज़र में सहेजी गई जानकारी से बना: विश्लेषित रिकॉर्डिंग, सा की जाँच, सा साधना, पलटे और समयबद्ध रियाज़ सत्र।", "এই ব্রাউজারে সংরক্ষিত তথ্য থেকে তৈরি: বিশ্লেষিত রেকর্ডিং, সা যাচাই, সা সাধনা, পাল্টা ও সময়-ধরা রেওয়াজের সেশন।")}
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#0D3A40] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-200">{L("Swara accuracy per recording", "हर रिकॉर्डिंग में स्वरों की शुद्धता", "প্রতিটি রেকর্ডিংয়ে স্বরের নির্ভুলতা")}</h4>
            <span className="text-[10px] font-mono text-slate-500">{L("Held-note time within ±20 cents (%) and median distance from the swara (cents), last 20 recordings", "±20 सेंट के भीतर ठहरे स्वरों का समय (%) और स्वर से माध्यिका दूरी (सेंट), पिछली 20 रिकॉर्डिंग", "±২০ সেন্টের মধ্যে ধরা স্বরের সময় (%) ও স্বর থেকে মধ্যমা দূরত্ব (সেন্ট), শেষ ২০টি রেকর্ডিং")}</span>
          </div>
          <div className="h-56">
            {accuracy.length === 0 ? <Empty>{L("Analyse a recording in the Analyzer to see your swara accuracy here.", "यहाँ स्वरों की शुद्धता देखने के लिए \"विश्लेषण\" में एक रिकॉर्डिंग जाँचिए।", "এখানে স্বরের নির্ভুলতা দেখতে \"বিশ্লেষণ\"-এ একটি রেকর্ডিং বিশ্লেষণ করুন।")}</Empty> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={accuracy} margin={{ left: -20, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <YAxis yAxisId="pct" domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 9 }} />
                  <YAxis yAxisId="cents" orientation="right" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line yAxisId="pct" name={L("Within ±20 cents (%)", "±20 सेंट के भीतर (%)", "±২০ সেন্টের মধ্যে (%)")} dataKey="within20" stroke="#C9A227" strokeWidth={2} dot connectNulls={false} />
                  <Line yAxisId="cents" name={L("Median distance (cents)", "माध्यिका दूरी (सेंट)", "মধ্যমা দূরত্ব (সেন্ট)")} dataKey="medianCents" stroke="#8CC7BD" strokeWidth={1.5} dot connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-[#0D3A40] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-200">{L("Practice time, last 7 days", "अभ्यास का समय, पिछले 7 दिन", "অনুশীলনের সময়, শেষ ৭ দিন")}</h4>
            <span className="text-[10px] font-mono text-slate-500">{L("Minutes from timed riyaz sessions and analysed recordings", "समयबद्ध रियाज़ और विश्लेषित रिकॉर्डिंग के मिनट", "সময়-ধরা রেওয়াজ ও বিশ্লেষিত রেকর্ডিংয়ের মিনিট")}</span>
          </div>
          <div className="h-56">
            {totalMinutes === 0 ? <Empty>{L("Start a timed riyaz on the Home tab or analyse a recording to log practice time.", "अभ्यास का समय दर्ज करने के लिए \"आज\" में समयबद्ध रियाज़ शुरू करें या कोई रिकॉर्डिंग विश्लेषित करें।", "অনুশীলনের সময় লিখে রাখতে \"আজ\"-এ সময়-ধরা রেওয়াজ শুরু করুন বা একটি রেকর্ডিং বিশ্লেষণ করুন।")}</Empty> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={week} margin={{ left: -20, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 9 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar name={L("Minutes", "मिनट", "মিনিট")} dataKey="minutes" fill="#8CC7BD" radius={[4, 4, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-[#0D3A40] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-200">{L("Sa sadhana", "सा साधना", "সা সাধনা")}</h4>
            <span className="text-[10px] font-mono text-slate-500">{L("Longest steady hold of Sa (s) and its wobble (cents), last 20 sessions", "सा का सबसे लंबा स्थिर ठहराव (s) और उसका कंपन (सेंट), पिछले 20 सत्र", "সা-র দীর্ঘতম স্থির ধরে রাখা (s) ও তার কম্পন (সেন্ট), শেষ ২০টি সেশন")}</span>
          </div>
          <div className="h-56">
            {sadhana.length === 0 ? <Empty>{L("Use \"Sa sadhana\" in the Analyzer to track how long and how steadily you hold Sa.", "सा कितनी देर और कितनी स्थिरता से ठहरता है, यह देखने के लिए \"विश्लेषण\" में \"सा साधना\" का उपयोग करें।", "সা কতক্ষণ ও কত স্থিরভাবে ধরে রাখেন তা দেখতে \"বিশ্লেষণ\"-এ \"সা সাধনা\" ব্যবহার করুন।")}</Empty> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sadhana} margin={{ left: -20, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <YAxis yAxisId="s" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <YAxis yAxisId="c" orientation="right" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line yAxisId="s" name={L("Longest hold (s)", "सबसे लंबा ठहराव (s)", "দীর্ঘতম ধরে রাখা (s)")} dataKey="hold" stroke="#D9B45F" strokeWidth={2} dot />
                  <Line yAxisId="c" name={L("Wobble (cents)", "कंपन (सेंट)", "কম্পন (সেন্ট)")} dataKey="wobble" stroke="#8CC7BD" strokeWidth={1.5} dot />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-[#0D3A40] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-200">{L("Breath per phrase", "हर वाक्यांश में साँस", "প্রতি বাক্যাংশে শ্বাস")}</h4>
            <span className="text-[10px] font-mono text-slate-500">{L("Longest and typical phrase between breaths (s), per analysed recording", "साँसों के बीच सबसे लंबा और सामान्य वाक्यांश (s), हर विश्लेषित रिकॉर्डिंग में", "শ্বাসের মাঝে দীর্ঘতম ও সাধারণ বাক্যাংশ (s), প্রতিটি বিশ্লেষিত রেকর্ডিংয়ে")}</span>
          </div>
          <div className="h-56">
            {breath.length === 0 ? <Empty>{L("Analyse a recording to see how long your phrases are between breaths.", "साँसों के बीच आपके वाक्यांश कितने लंबे हैं, यह देखने के लिए कोई रिकॉर्डिंग विश्लेषित करें।", "শ্বাসের মাঝে আপনার বাক্যাংশ কত লম্বা তা দেখতে একটি রেকর্ডিং বিশ্লেষণ করুন।")}</Empty> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={breath} margin={{ left: -20, right: 10, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 9 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line name={L("Longest phrase (s)", "सबसे लंबा वाक्यांश (s)", "দীর্ঘতম বাক্যাংশ (s)")} dataKey="longest" stroke="#C9A227" strokeWidth={2} dot />
                  <Line name={L("Typical phrase (s)", "सामान्य वाक्यांश (s)", "সাধারণ বাক্যাংশ (s)")} dataKey="typical" stroke="#8CC7BD" strokeWidth={1.5} dot connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 bg-[#0D3A40] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-3">
          <div>
            <h4 className="text-sm font-bold text-slate-200">{L("Laya ladder", "लय की सीढ़ी", "লয়ের সিঁড়ি")}</h4>
            <span className="text-[10px] font-mono text-slate-500">{L("Highest speed sung cleanly (score 85+) for each palta and pakad", "हर पलटे और पकड़ की सबसे तेज़ साफ़ गाई गई लय (85+ अंक)", "প্রতিটি পাল্টা ও পকড়ের সবচেয়ে দ্রুত পরিষ্কার গাওয়া লয় (৮৫+ নম্বর)")}</span>
          </div>
          {ladder.length === 0 ? <p className="text-xs text-slate-500">{L("Practise a palta in the Paltas tab to start your laya ladder.", "लय की सीढ़ी शुरू करने के लिए \"रियाज़\" में कोई पलटा गाइए।", "লয়ের সিঁড়ি শুরু করতে \"রেওয়াজ\"-এ একটি পাল্টা অনুশীলন করুন।")}</p> : (
            <div className="overflow-x-auto"><table className="w-full text-xs font-mono whitespace-nowrap">
              <thead><tr className="text-[9px] uppercase tracking-widest text-slate-500 text-left"><th className="py-1.5">{L("Raag", "राग", "রাগ")}</th><th>{L("Exercise", "अभ्यास", "অনুশীলন")}</th><th>{L("Highest clean speed", "सबसे तेज़ साफ़ लय", "সবচেয়ে দ্রুত পরিষ্কার লয়")}</th><th>{L("Reached", "पहुँचे", "পৌঁছেছেন")}</th><th>{L("Attempts", "प्रयास", "চেষ্টা")}</th></tr></thead>
              <tbody>
                {ladder.map(l => (
                  <tr key={l.raag + l.exercise} className="border-t border-slate-800 text-slate-200">
                    <td className="py-1.5">{l.raag}</td><td>{l.exercise}</td><td>{SPEEDS[l.speed]}</td><td>{l.date || "–"}</td><td>{l.attempts}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </div>

        <div className="lg:col-span-2 bg-[#0D3A40] p-5 rounded-2xl border border-slate-800 shadow-xl space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-200">{L("Range of held notes", "ठहरे स्वरों का विस्तार", "ধরা স্বরের পরিসর")}</h4>
            <span className="text-[10px] font-mono text-slate-500">{L("Lowest and highest held note per recording, in semitones from Sa (0 = Sa, 12 = taar Sa, −5 = mandra Pa)", "हर रिकॉर्डिंग का सबसे नीचा और सबसे ऊँचा ठहरा स्वर, सा से सेमिटोन में (0 = सा, 12 = तार सा, −5 = मंद्र प)", "প্রতিটি রেকর্ডিংয়ের সবচেয়ে নিচের ও ওপরের ধরা স্বর, সা থেকে সেমিটোনে (0 = সা, 12 = তার সা, −5 = মন্দ্র পা)")}</span>
          </div>
          <div className="h-48">
            {range.length === 0 ? <Empty>{L("Your range will appear here after you analyse recordings with held notes.", "ठहरे स्वरों वाली रिकॉर्डिंग विश्लेषित करने के बाद आपका विस्तार यहाँ दिखेगा।", "ধরা স্বরসহ রেকর্ডিং বিশ্লেষণের পরে আপনার পরিসর এখানে দেখা যাবে।")}</Empty> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={range} margin={{ left: -20, right: 15, top: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 9 }} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: any, name: any, p: any) => [`${v} (${name === HIGHEST ? p.payload.highLabel : p.payload.lowLabel})`, name]}
                  />
                  <Line name={HIGHEST} dataKey="high" stroke="#D9B45F" strokeWidth={2} dot />
                  <Line name={L("Lowest", "सबसे नीचा", "সবচেয়ে নিচু")} dataKey="low" stroke="#8CC7BD" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
