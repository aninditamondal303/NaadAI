/**
 * Study a raag: alaap in three stages, a sargam geet and a bandish in
 * swaralipi (with what each is based on: raag, taal, laya, structure), and
 * as many extra sargam and alaap phrases as the student wants. Everything
 * can be played: a guide voice for the swaras, with the recorded tanpura,
 * and the recorded tabla for compositions.
 */
import { thaatLabel } from "../../i18n/terms";
import { useUi, useTr } from '../../i18n/ui';
import { Mic, Play, Square } from "lucide-react";
import { closeContext } from '../../audio/closeContext';
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { ComprehensiveRaag } from "../../data/allRaags";
import { RAAG_DETAILS } from "../../data/raagDetails";
import { ALAAP, compositionsForRaag, type Composition } from "../../data/compositions";
import { clapAt, TAALS } from "../../data/taals";
import { timeLines, timePhrases, type TimedNote } from "../../practice/swaralipi";
import { moreAlaap, moreSargams } from "../../practice/generate";
import { firstStringForRaag, TanpuraEngine } from "../../audio/tanpura";
import { TaalPlayer } from "../../audio/tabla";
import { scheduleSwaras } from "../../audio/swaraVoice";
import { useLang } from "../../i18n/lang";
import { Phrase, Swaralipi, type NoteScript } from "./Swaralipi";
import { UserBandishForm } from "./UserBandishForm";
import { loadUserBandishes, saveUserBandishes, type UserComposition } from "../../lib/userBandish";

const SYM_NAMES = ["Sa", "komal Re", "Re", "komal Ga", "Ga", "Ma", "tivra Ma", "Pa", "komal Dha", "Dha", "komal Ni", "Ni"];

type PlayingKey = string | null;

/** Plays guide swaras (and optionally tanpura and tabla); reports the current matra or phrase. */
function usePlayer(saHz: number, raag: ComprehensiveRaag) {
  const [key, setKey] = useState<PlayingKey>(null);
  const [pos, setPos] = useState<number | null>(null);
  const run = useRef<{ ctx: AudioContext; stop: () => void } | null>(null);

  const stop = () => {
    run.current?.stop();
    run.current = null;
    setKey(null);
    setPos(null);
  };
  useEffect(() => () => run.current?.stop(), []);

  const play = async (k: string, notes: TimedNote[], opts: { secPerUnit: number; taal?: { id: string; bpm: number }; units: number; voice?: boolean; loop?: () => void }) => {
    stop();
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new Ctx();
    const tanpura = new TanpuraEngine(ctx, ctx.destination, { saHz, firstString: firstStringForRaag(raag.allowedSwaras), cycleSec: 4.5, volume: 0.35 });
    await tanpura.loadSamples();
    tanpura.start();
    let taal: TaalPlayer | null = null;
    let t0 = ctx.currentTime + 1.5;
    if (opts.taal) {
      const tl = TAALS.find(x => x.id === opts.taal!.id)!;
      taal = new TaalPlayer(ctx, ctx.destination, { taal: tl, bpm: opts.taal.bpm, saHz, volume: 0.5 });
      await taal.loadSamples();
      // one avartan of theka first, then the composition from sam
      taal.start();
      t0 = taal.startedAt + tl.matras * opts.secPerUnit;
    }
    const stopVoice = opts.voice === false ? () => {} : scheduleSwaras(ctx, ctx.destination, notes, saHz, t0);
    const end = t0 + (notes.length ? Math.max(...notes.map(n => n.start + n.dur)) : 0);
    let raf = 0;
    const tick = () => {
      const t = ctx.currentTime;
      if (t > end + 0.4) { stop(); opts.loop?.(); return; }
      if (opts.taal) setPos(t >= t0 ? Math.floor((t - t0) / opts.secPerUnit) : null);
      else {
        const cur = notes.filter(n => n.start <= t - t0).pop();
        setPos(cur && t >= t0 ? cur.matra : null);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    run.current = {
      ctx,
      stop: () => {
        cancelAnimationFrame(raf);
        stopVoice();
        tanpura.disconnect();
        taal?.disconnect();
        window.setTimeout(() => closeContext(ctx), 400);
      },
    };
    setKey(k);
  };

  return { key, pos, play, stop };
}

export const RaagStudy: React.FC<{ raag: ComprehensiveRaag; saHz: number }> = ({ raag, saHz }) => {
  const L = useTr();
  const { lang } = useLang();
  const u = useUi();
  const [script, setScript] = useState<NoteScript>(lang === "bn" ? "beng" : lang === "en" ? "latin" : "deva");
  const d = RAAG_DETAILS[raag.id];
  const alaap = ALAAP[raag.id];
  const [userVersion, setUserVersion] = useState(0);
  const userComps = useMemo(() => loadUserBandishes().filter(c => c.raagId === raag.id), [raag.id, userVersion]);
  const comps = [...userComps, ...compositionsForRaag(raag)];
  const removeUser = (id: string) => {
    if (!window.confirm(u("stRemoveConfirm"))) return;
    saveUserBandishes(loadUserBandishes().filter(c => c.id !== id));
    setUserVersion(v => v + 1);
  };
  const player = usePlayer(saHz, raag);
  const [sargamSets, setSargamSets] = useState(1);
  const [alaapSets, setAlaapSets] = useState(1);
  const nyas = d?.nyas ?? [];
  const extraSargams = useMemo(() => Array.from({ length: sargamSets }, (_, i) => moreSargams(raag, i + 1, nyas)), [raag, sargamSets]);
  const extraAlaap = useMemo(() => Array.from({ length: alaapSets }, (_, i) => moreAlaap(raag, i + 1, nyas)), [raag, alaapSets]);

  useEffect(() => { player.stop(); setSargamSets(1); setAlaapSets(1); }, [raag.id]);

  const playPhrases = (k: string, phrases: string[]) =>
    player.key === k ? player.stop() : void player.play(k, timePhrases(phrases), { secPerUnit: 0.7, units: phrases.length });

  // Laya as a share of the composition's own tempo, and whether the guide voice sings
  const [layaPct, setLayaPct] = useState(100);
  const [loop, setLoop] = useState(false);
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const playComposition = (c: Composition, voice = true) => {
    const k = `${c.id}:${voice ? "v" : "s"}`;
    if (player.key === k) { player.stop(); return; }
    const lines = [...c.sthayi, ...c.antara].map(l => l.notes);
    const bpm = Math.round((c.bpm * layaPct) / 100);
    const spm = 60 / bpm;
    const again = () => { if (loopRef.current) playComposition(c, voice); };
    void player.play(k, timeLines(lines, spm).notes, { secPerUnit: spm, taal: { id: c.taalId, bpm }, units: lines.length * 16, voice, loop: again });
  };

  const scriptPicker = (
    <div className="st-script" role="radiogroup" aria-label={L("Notation", "स्वरलिपि", "স্বরলিপি")}>
      {([["deva", "सा रे ग"], ["beng", "সা রে গা"], ["latin", "S R G"]] as [NoteScript, string][]).map(([id, l]) => (
        <button key={id} type="button" role="radio" aria-checked={script === id} onClick={() => setScript(id)}>{l}</button>
      ))}
    </div>
  );

  return (
    <div className="st">
      <div className="st-bar">
        <p className="st-note">
          {L("The compositions on this page have been prepared for study according to the raag's aroh, avaroh and pakad; they are not traditional bandishes. The guide voice is synthesised. Traditional compositions should be learnt from one's guru, and this material should be verified with one's teacher.",
            "इस पृष्ठ की रचनाएँ राग के आरोह, अवरोह और पकड़ के अनुसार अध्ययन के लिए तैयार की गई हैं; ये पारंपरिक बंदिशें नहीं हैं। मार्गदर्शक स्वर संश्लेषित है। पारंपरिक रचनाएँ अपने गुरु से सीखें, और इस सामग्री की पुष्टि अपने शिक्षक से करें।",
            "এই পাতার রচনাগুলি রাগের আরোহ, অবরোহ ও পকড় অনুযায়ী অধ্যয়নের জন্য তৈরি; এগুলি প্রথাগত বন্দিশ নয়। নির্দেশক কণ্ঠ সংশ্লেষিত। প্রথাগত রচনা নিজের গুরুর কাছে শিখুন, এবং এই উপাদান শিক্ষকের সঙ্গে মিলিয়ে নিন।")}
        </p>
        {scriptPicker}
      </div>

      {/* ---------------------------------------------------------------- alaap */}
      {alaap && (
        <section className="st-sec">
          <h3 className="st-h">{u("stAlaap")}</h3>
          <p className="st-lede">{L("Alaap is sung in aakar, slowly and without taal. Each stage develops a further region of the raag. The sign ऽ indicates that the swara is sustained.", "आलाप आकार में, धीरे और बिना ताल के गाया जाता है। हर चरण राग के एक और क्षेत्र का विस्तार करता है। चिह्न ऽ बताता है कि स्वर ठहराया जाता है।", "আলাপ আকারে, ধীরে ও তাল ছাড়া গাওয়া হয়। প্রতিটি ধাপ রাগের আরও একটি অঞ্চল বিস্তার করে। ঽ চিহ্ন বোঝায় স্বরটি ধরে রাখা হয়।")}</p>
          {alaap.map((stage, si) => {
            const k = `alaap-${si}`;
            return (
              <div key={si} className="st-stage">
                <div className="st-stage-head">
                  <h4>{stage.name}</h4>
                  <button type="button" className="st-play" onClick={() => playPhrases(k, stage.phrases)}>{player.key === k ? u("stStop") : u("stListen")}</button>
                </div>
                <p className="st-muted">{stage.about}</p>
                <ol className="st-phrases">
                  {stage.phrases.map((ph, i) => <li key={i}><Phrase text={ph} script={script} active={player.key === k && player.pos === i} /></li>)}
                </ol>
              </div>
            );
          })}
        </section>
      )}

      {/* ---------------------------------------------------------------- compositions */}
      {comps.map(c => {
        const taal = TAALS.find(t => t.id === c.taalId)!;
        const active = player.key?.startsWith(`${c.id}:`) ?? false;
        const playing = active ? player.pos : null;
        return (
          <section key={c.id} className="st-sec">
            <div className="st-stage-head">
              <h3 className="st-h">{c.kind === "bandish" ? u("stBandish", c.title) : c.id.endsWith("basic-sargam-geet") ? c.title : u("stSargamGeet")}</h3>
              {(c as UserComposition).user && <button type="button" className="tp-link" onClick={() => removeUser(c.id)}>{u("stRemove")}</button>}
            </div>
            <div className="st-practice" role="group" aria-label={u("stPractise")}>
              <button type="button" className="btn btn-primary" onClick={() => playComposition(c, true)}>
                {player.key === `${c.id}:v` ? <><Square size={14} fill="currentColor" aria-hidden /> {u("stStop")}</> : <><Play size={15} aria-hidden /> {u("stListen")}</>}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => playComposition(c, false)}>
                {player.key === `${c.id}:s` ? <><Square size={14} fill="currentColor" aria-hidden /> {u("stStop")}</> : <><Mic size={15} aria-hidden /> {u("stSingAlong")}</>}
              </button>
              <label className="st-laya">
                <span>{u("stLaya")}</span>
                <select value={layaPct} disabled={active} onChange={e => setLayaPct(Number(e.target.value))}>
                  {[60, 75, 90, 100, 115, 130].map(p => <option key={p} value={p}>{u("stPerMin", Math.round((c.bpm * p) / 100))}{p === 100 ? ` ${u("stAsWritten")}` : ""}</option>)}
                </select>
              </label>
              <label className="st-loop"><input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} /> {u("stRepeat")}</label>
            </div>
            {active && player.key!.endsWith(":s") && <p className="st-muted st-small" role="status">{u("stSingAlongNote")}</p>}

            {(c as UserComposition).user && <p className="st-muted">{L("Entered by you", "आपके द्वारा दर्ज", "আপনার লেখা")}{(c as UserComposition).source ? `, ${(c as UserComposition).source}` : ""}.</p>}
            <dl className="st-basis">
              <div><dt>{L("Raag", "राग", "রাগ")}</dt><dd>{raag.name.replace(/^Raag\s+/i, "")}, {raag.thaat === "Not defined" ? u("noThaat") : thaatLabel(raag.thaat, lang)}{raag.vadiGiven === false ? "" : <>; {L("vadi", "वादी", "বাদী")} {SYM_NAMES[raag.vadi]}, {L("samvadi", "संवादी", "সংবাদী")} {SYM_NAMES[raag.samvadi]}</>}</dd></div>
              <div><dt>{L("Taal", "ताल", "তাল")}</dt><dd>{(() => {
                const taali = taal.claps.map(x => (x === "0" ? null : `${x === "X" ? L("sam", "सम", "সম") : x}`)).filter(Boolean).join(", ");
                const khali = taal.claps.map((x, i) => (x === "0" ? i + 1 : null)).filter(Boolean).join(", ");
                const v = taal.vibhags.join(" + ");
                return L(`${taal.name}, ${taal.matras} matras in ${taal.vibhags.length} vibhags of ${v}; taali on ${taali}, khali on vibhag ${khali}`,
                  `${taal.name}, ${taal.matras} मात्राएँ, ${taal.vibhags.length} विभाग (${v}); ताली ${taali} पर, ख़ाली विभाग ${khali} पर`,
                  `${taal.name}, ${taal.matras} মাত্রা, ${taal.vibhags.length}টি বিভাগ (${v}); তালি ${taali}-তে, খালি বিভাগ ${khali}-তে`);
              })()}</dd></div>
              <div><dt>{L("Theka", "ठेका", "ঠেকা")}</dt><dd className="st-theka">{(() => { let i = 0; return taal.vibhags.map(v => taal.theka.slice(i, (i += v)).map(m => m.join(" ")).join(" ")).join("  |  "); })()}</dd></div>
              <div><dt>{L("Laya", "लय", "লয়")}</dt><dd>{(() => {
                const ly = c.laya === "vilambit" ? ["Vilambit", "विलंबित", "বিলম্বিত"] : c.laya === "madhya" ? ["Madhya", "मध्य", "মধ্য"] : ["Drut", "द्रुत", "দ্রুত"];
                return L(`${ly[0]} laya, approximately ${c.bpm} matras per minute. The composition begins on sam; in playback the tabla plays one avartan of theka first.`,
                  `${ly[1]} लय, लगभग ${c.bpm} मात्रा प्रति मिनट। रचना सम से आरंभ होती है; बजाते समय तबला पहले ठेके का एक आवर्तन बजाता है।`,
                  `${ly[2]} লয়, মিনিটে প্রায় ${c.bpm} মাত্রা। রচনা সম থেকে শুরু হয়; বাজানোর সময় তবলা প্রথমে ঠেকার একটি আবর্তন বাজায়।`);
              })()}</dd></div>
              <div><dt>{L("Form", "रूप", "গঠন")}</dt><dd>{c.id.endsWith("basic-sargam-geet")
                ? L("The raag's principal phrases (mukhya ang) in their published order, each beginning on a vibhag of Teentaal and sustained to its end. Sthayi: the phrases below taar Sa. Antara: the phrases reaching taar Sa, then the aroh and avaroh.",
                    "राग के मुख्य अंग उनके प्रचलित क्रम में, हर एक तीनताल के किसी विभाग से आरंभ होकर उसके अंत तक ठहरा हुआ। स्थायी: तार सा से नीचे के वाक्यांश। अंतरा: तार सा तक पहुँचने वाले वाक्यांश, फिर आरोह और अवरोह।",
                    "রাগের মুখ্য অঙ্গগুলি তাদের প্রচলিত ক্রমে, প্রতিটি তিনতালের একটি বিভাগ থেকে শুরু হয়ে তার শেষ পর্যন্ত ধরে রাখা। স্থায়ী: তার সা-র নিচের বাক্যাংশ। অন্তরা: তার সা পর্যন্ত পৌঁছানো বাক্যাংশ, তারপর আরোহ ও অবরোহ।")
                : L(`Sthayi in the mandra and madhya saptak (${c.sthayi.length} avartans); antara rising to the taar saptak (${c.antara.length} avartans); the sthayi is then repeated.`,
                    `स्थायी मंद्र और मध्य सप्तक में (${c.sthayi.length} आवर्तन); अंतरा तार सप्तक तक उठता है (${c.antara.length} आवर्तन); फिर स्थायी दोहराई जाती है।`,
                    `স্থায়ী মন্দ্র ও মধ্য সপ্তকে (${c.sthayi.length}টি আবর্তন); অন্তরা তার সপ্তকে ওঠে (${c.antara.length}টি আবর্তন); তারপর স্থায়ী আবার গাওয়া হয়।`)}</dd></div>
              {c.roman && <div><dt>{L("Words", "बोल", "বাণী")}</dt><dd>{c.roman}</dd></div>}
              {c.meaning && <div><dt>{L("Meaning", "अर्थ", "অর্থ")}</dt><dd>{c.meaning}</dd></div>}
            </dl>

            <h4 className="st-part">{u("stSthayi")}</h4>
            <Swaralipi taal={taal} lines={c.sthayi} script={script} playing={playing} offset={0} />
            <h4 className="st-part">{u("stAntara")}</h4>
            <Swaralipi taal={taal} lines={c.antara} script={script} playing={playing} offset={c.sthayi.length * taal.matras} />
            <p className="st-muted st-small">
              {(() => {
                const hold = script === "latin" ? "–" : "ऽ", b = c.kind === "bandish";
                return L(`Under each matra: the swara, ${b ? "the syllable, " : ""}and the taal mark (X sam, 0 khali, numbers taali). ${hold}: hold the previous swara${b ? " or syllable" : ""}. Two swaras in one cell share the matra.`,
                  `हर मात्रा के नीचे: स्वर, ${b ? "अक्षर, " : ""}और ताल-चिह्न (X सम, 0 ख़ाली, अंक ताली)। ${hold}: पिछला स्वर${b ? " या अक्षर" : ""} ठहराइए। एक खाने के दो स्वर एक ही मात्रा बाँटते हैं।`,
                  `প্রতিটি মাত্রার নিচে: স্বর, ${b ? "অক্ষর, " : ""}আর তাল-চিহ্ন (X সম, 0 খালি, সংখ্যা তালি)। ${hold}: আগের স্বর${b ? " বা অক্ষর" : ""} ধরে রাখুন। এক ঘরের দুটি স্বর একই মাত্রা ভাগ করে।`);
              })()}
            </p>
          </section>
        );
      })}

      <UserBandishForm raag={raag} onSaved={() => setUserVersion(v => v + 1)} />

      {/* ---------------------------------------------------------------- more */}
      <section className="st-sec">
        <h3 className="st-h">{u("stFurtherSargam")}</h3>
        <p className="st-lede">
          {L("These exercises are derived from the aroh and avaroh: ascending movement uses only the swaras of the aroh, descending movement only those of the avaroh, and each phrase ends on a nyas swara. They observe the raag's swaras but not every feature of its chalan, and are therefore offered as exercises, not as phrases of the raag.",
            "ये अभ्यास आरोह और अवरोह से बनाए गए हैं: चढ़ाव में केवल आरोह के स्वर, उतार में केवल अवरोह के स्वर, और हर वाक्यांश न्यास स्वर पर समाप्त होता है। ये राग के स्वरों का पालन करते हैं पर उसके चलन की हर विशेषता का नहीं, इसलिए इन्हें अभ्यास के रूप में दिया गया है, राग के वाक्यांशों के रूप में नहीं।",
            "এই অনুশীলনগুলি আরোহ ও অবরোহ থেকে তৈরি: আরোহণে শুধু আরোহের স্বর, অবরোহণে শুধু অবরোহের স্বর, এবং প্রতিটি বাক্যাংশ ন্যাস স্বরে শেষ হয়। এগুলি রাগের স্বর মানে কিন্তু তার চলনের প্রতিটি বৈশিষ্ট্য নয়, তাই এগুলি অনুশীলন হিসেবে দেওয়া, রাগের বাক্যাংশ হিসেবে নয়।")}
        </p>
        {extraSargams.map((set, si) => {
          const k = `sargam-${si}`;
          return (
            <div key={si} className="st-stage">
              <div className="st-stage-head">
                <h4>{L("Set", "समूह", "দল")} {si + 1}</h4>
                <button type="button" className="st-play" onClick={() => playPhrases(k, set)}>{player.key === k ? u("stStop") : u("stListen")}</button>
              </div>
              <ol className="st-phrases">{set.map((ph, i) => <li key={i}><Phrase text={ph} script={script} active={player.key === k && player.pos === i} /></li>)}</ol>
            </div>
          );
        })}
        <button type="button" className="st-more" onClick={() => setSargamSets(n => n + 1)}>{u("stShowSargam")}</button>
      </section>

      <section className="st-sec">
        <h3 className="st-h">{u("stFurtherAlaap")}</h3>
        <p className="st-lede">{L("Slow phrases with sustained nyas swaras, derived in the same manner. To be sung in aakar.", "उसी तरह बनाए गए धीमे वाक्यांश, ठहरे हुए न्यास स्वरों के साथ। आकार में गाने के लिए।", "একইভাবে তৈরি ধীর বাক্যাংশ, ধরে রাখা ন্যাস স্বরসহ। আকারে গাওয়ার জন্য।")}</p>
        {extraAlaap.map((set, si) => {
          const k = `more-alaap-${si}`;
          return (
            <div key={si} className="st-stage">
              <div className="st-stage-head">
                <h4>{L("Set", "समूह", "দল")} {si + 1}</h4>
                <button type="button" className="st-play" onClick={() => playPhrases(k, set)}>{player.key === k ? u("stStop") : u("stListen")}</button>
              </div>
              <ol className="st-phrases">{set.map((ph, i) => <li key={i}><Phrase text={ph} script={script} active={player.key === k && player.pos === i} /></li>)}</ol>
            </div>
          );
        })}
        <button type="button" className="st-more" onClick={() => setAlaapSets(n => n + 1)}>{u("stShowAlaap")}</button>
      </section>

      {!alaap && (
        <p className="st-muted">{L("Written alaap and a bandish are at present available for Yaman, Bhupali, Bhairav, Malkauns, Bhimpalasi, Bageshree, Marwa, Puriya and Todi. For this raag, the sargam above is arranged from its mukhya ang, aroh and avaroh; it is an exercise, not a traditional composition.",
            "लिखित आलाप और बंदिश अभी यमन, भूपाली, भैरव, मालकौंस, भीमपलासी, बागेश्री, मारवा, पूरिया और तोड़ी के लिए उपलब्ध हैं। इस राग के लिए ऊपर की सरगम उसके मुख्य अंग, आरोह और अवरोह से बनाई गई है; यह अभ्यास है, पारंपरिक रचना नहीं।",
            "লিখিত আলাপ ও বন্দিশ এখন ইমন, ভূপালি, ভৈরব, মালকোষ, ভীমপলশ্রী, বাগেশ্রী, মারোয়া, পূরিয়া ও তোড়ির জন্য আছে। এই রাগের জন্য ওপরের সরগম তার মুখ্য অঙ্গ, আরোহ ও অবরোহ থেকে সাজানো; এটি অনুশীলন, প্রথাগত রচনা নয়।")}</p>
      )}
    </div>
  );
};
