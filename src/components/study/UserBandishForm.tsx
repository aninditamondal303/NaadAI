/** Enter a bandish from one's guru or a book, in swaralipi, to read and play alongside the raag. */
import { useLang } from '../../i18n/lang';
import { useTr } from '../../i18n/ui';
import React, { useState } from "react";
import type { ComprehensiveRaag } from "../../data/allRaags";
import { TAALS } from "../../data/taals";
import { outsideRaag } from "../../practice/swaralipi";
import { checkBlock, checkWords, loadUserBandishes, saveUserBandishes, type UserComposition } from "../../lib/userBandish";

export const UserBandishForm: React.FC<{ raag: ComprehensiveRaag; onSaved: () => void }> = ({ raag, onSaved }) => {
  const L = useTr();
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [taalId, setTaalId] = useState("teentaal");
  const [laya, setLaya] = useState<"vilambit" | "madhya" | "drut">("madhya");
  const [bpm, setBpm] = useState(80);
  const [sthayi, setSthayi] = useState("");
  const [sthayiWords, setSthayiWords] = useState("");
  const [antara, setAntara] = useState("");
  const [antaraWords, setAntaraWords] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const taal = TAALS.find(t => t.id === taalId)!;

  const save = () => {
    const s = checkBlock(sthayi, taal.matras, lang), a = checkBlock(antara, taal.matras, lang);
    const sw = checkWords(sthayiWords, taal.matras, s.lines.length, lang), aw = checkWords(antaraWords, taal.matras, a.lines.length, lang);
    const ST = L("Sthayi", "स्थायी", "স্থায়ী"), AN = L("Antara", "अंतरा", "অন্তরা");
    const errs = [
      ...(title.trim() ? [] : [L("Give the bandish a title (its first words).", "बंदिश का शीर्षक दीजिए (उसके पहले शब्द)।", "বন্দিশের শিরোনাম দিন (তার প্রথম শব্দ)।")]),
      ...(s.lines.length ? [] : [L("Write at least one line of the sthayi.", "स्थायी की कम से कम एक पंक्ति लिखिए।", "স্থায়ীর অন্তত একটি লাইন লিখুন।")]),
      ...s.errors.map(e => `${ST}: ${e}`), ...sw.errors.map(e => `${ST}: ${e}`),
      ...a.errors.map(e => `${AN}: ${e}`), ...aw.errors.map(e => `${AN}: ${e}`),
    ];
    if (errs.length) { setErrors(errs); return; }
    const outside = [...s.lines, ...a.lines].flatMap(l => outsideRaag(l, raag.allowedSwaras));
    const list = [...new Set(outside)].join(", ");
    if (outside.length && !window.confirm(L(`These swaras are not in ${raag.name}: ${list}. Save anyway?`, `ये स्वर ${raag.name} में नहीं हैं: ${list}। फिर भी सहेजें?`, `এই স্বরগুলি ${raag.name}-এ নেই: ${list}। তবুও সংরক্ষণ করবেন?`))) return;
    const c: UserComposition = {
      id: `user-${Date.now()}`, raagId: raag.id, kind: "bandish", title: title.trim(), taalId, laya, bpm,
      sthayi: s.lines.map((notes, i) => ({ notes, words: sw.lines[i] })), antara: a.lines.map((notes, i) => ({ notes, words: aw.lines[i] })),
      user: true, source: source.trim(),
    };
    saveUserBandishes([...loadUserBandishes(), c]);
    setOpen(false); setErrors([]); setTitle(""); setSthayi(""); setSthayiWords(""); setAntara(""); setAntaraWords(""); setSource("");
    onSaved();
  };

  if (!open) {
    return (
      <section className="st-sec">
        <h3 className="st-h">{L("Bandishes from your guru", "आपके गुरु की बंदिशें", "আপনার গুরুর বন্দিশ")}</h3>
        <p className="st-lede">{L("Enter a bandish as taught by your guru or as written in a book of notation (for example Pt. V. N. Bhatkhande's Kramik Pustak Malika). It is saved in this browser for your profile, shown in swaralipi and can be played with the tanpura and tabla.", "गुरु से सीखी या स्वरलिपि की किसी पुस्तक (जैसे पं. वि. ना. भातखंडे की क्रमिक पुस्तक मालिका) में लिखी बंदिश दर्ज कीजिए। यह इसी ब्राउज़र में आपकी प्रोफ़ाइल के लिए सहेजी जाती है, स्वरलिपि में दिखती है और तानपुरे व तबले के साथ बजाई जा सकती है।", "গুরুর কাছে শেখা বা স্বরলিপির কোনো বইয়ে (যেমন পণ্ডিত বি. না. ভাতখণ্ডের ক্রমিক পুস্তক মালিকা) লেখা বন্দিশ লিখুন। এটি এই ব্রাউজারে আপনার প্রোফাইলের জন্য সংরক্ষিত থাকে, স্বরলিপিতে দেখা যায় এবং তানপুরা ও তবলার সঙ্গে বাজানো যায়।")}</p>
        <button type="button" className="st-more" onClick={() => setOpen(true)}>{L("Enter a bandish", "बंदिश दर्ज करें", "বন্দিশ লিখুন")}</button>
      </section>
    );
  }
  return (
    <section className="st-sec ub">
      <h3 className="st-h">{L(`Enter a bandish in ${raag.name.replace(/^Raag\s+/i, "")}`, `${raag.name.replace(/^Raag\s+/i, "")} में बंदिश दर्ज करें`, `${raag.name.replace(/^Raag\s+/i, "")}-এ বন্দিশ লিখুন`)}</h3>
      <p className="st-lede">
        {L(`One avartan per line, one entry per matra, separated by spaces, starting from sam. Write swaras as S r R g G m M P d D n N (lowercase komal, M tivra), "," after a swara for mandra (N,) and "'" for taar (S'). Use "-" where a swara is held (ऽ), "_" for an empty matra before the mukhda, and join swaras sung in one matra with "." (for example G.m). Words go on matching lines, one syllable per matra.`,
          `हर पंक्ति में एक आवर्तन, हर मात्रा की एक प्रविष्टि, रिक्त स्थान से अलग, सम से आरंभ। स्वर S r R g G m M P d D n N के रूप में लिखें (छोटे अक्षर कोमल, M तीव्र), मंद्र के लिए स्वर के बाद "," (N,) और तार के लिए "'" (S')। जहाँ स्वर ठहरे वहाँ "-" (ऽ), मुखड़े से पहले की ख़ाली मात्रा के लिए "_", और एक मात्रा में गाए स्वर "." से जोड़ें (जैसे G.m)। बोल मेल खाती पंक्तियों में, हर मात्रा पर एक अक्षर।`,
          `প্রতি লাইনে একটি আবর্তন, প্রতি মাত্রায় একটি এন্ট্রি, ফাঁকা জায়গা দিয়ে আলাদা, সম থেকে শুরু। স্বর লিখুন S r R g G m M P d D n N হিসেবে (ছোট হাতের কোমল, M তীব্র), মন্দ্রের জন্য স্বরের পরে "," (N,) আর তারের জন্য "'" (S')। যেখানে স্বর ধরা থাকে সেখানে "-" (ঽ), মুখড়ার আগের খালি মাত্রার জন্য "_", আর এক মাত্রায় গাওয়া স্বর "." দিয়ে জুড়ুন (যেমন G.m)। বাণী মিলিয়ে লাইনে, প্রতি মাত্রায় একটি অক্ষর।`)}
      </p>
      <div className="ub-grid">
        <label className="tp-field"><span>{L("Title (first words)", "शीर्षक (पहले शब्द)", "শিরোনাম (প্রথম শব্দ)")}</span><input value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className="tp-field"><span>{L("Source (guru or book)", "स्रोत (गुरु या पुस्तक)", "উৎস (গুরু বা বই)")}</span><input value={source} onChange={e => setSource(e.target.value)} placeholder={L("e.g. as taught by my guru", "जैसे मेरे गुरु से सीखी", "যেমন আমার গুরুর কাছে শেখা")} /></label>
        <label className="tp-field"><span>{L("Taal", "ताल", "তাল")}</span>
          <select value={taalId} onChange={e => setTaalId(e.target.value)}>{TAALS.map(t => <option key={t.id} value={t.id}>{t.name}, {t.matras} {L("matras", "मात्राएँ", "মাত্রা")}</option>)}</select>
        </label>
        <label className="tp-field"><span>{L("Laya", "लय", "লয়")}</span>
          <select value={laya} onChange={e => setLaya(e.target.value as typeof laya)}><option value="vilambit">{L("Vilambit", "विलंबित", "বিলম্বিত")}</option><option value="madhya">{L("Madhya", "मध्य", "মধ্য")}</option><option value="drut">{L("Drut", "द्रुत", "দ্রুত")}</option></select>
        </label>
        <label className="tp-field"><span>{L("Matras per minute", "प्रति मिनट मात्राएँ", "মিনিটে মাত্রা")}</span><input type="number" min={20} max={320} value={bpm} onChange={e => setBpm(Number(e.target.value))} /></label>
      </div>
      <div className="ub-grid ub-two">
        <label className="tp-field"><span>{L("Sthayi swaras", "स्थायी के स्वर", "স্থায়ীর স্বর")}</span><textarea rows={4} value={sthayi} onChange={e => setSthayi(e.target.value)} spellCheck={false} /></label>
        <label className="tp-field"><span>{L("Sthayi words (optional)", "स्थायी के बोल (वैकल्पिक)", "স্থায়ীর বাণী (ঐচ্ছিক)")}</span><textarea rows={4} value={sthayiWords} onChange={e => setSthayiWords(e.target.value)} /></label>
        <label className="tp-field"><span>{L("Antara swaras", "अंतरे के स्वर", "অন্তরার স্বর")}</span><textarea rows={4} value={antara} onChange={e => setAntara(e.target.value)} spellCheck={false} /></label>
        <label className="tp-field"><span>{L("Antara words (optional)", "अंतरे के बोल (वैकल्पिक)", "অন্তরার বাণী (ঐচ্ছিক)")}</span><textarea rows={4} value={antaraWords} onChange={e => setAntaraWords(e.target.value)} /></label>
      </div>
      {errors.length > 0 && <ul className="tp-error">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
      <div className="tp-row">
        <button type="button" className="st-more" onClick={save}>{L("Save bandish", "बंदिश सहेजें", "বন্দিশ সংরক্ষণ করুন")}</button>
        <button type="button" className="tp-link" onClick={() => { setOpen(false); setErrors([]); }}>{L("Cancel", "रद्द करें", "বাতিল")}</button>
      </div>
    </section>
  );
};
