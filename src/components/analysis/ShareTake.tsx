/** Share a take's measurements (no audio) as a link, for a guru to open. */
import React, { useState } from "react";
import type { TakeMeasurements } from "../../analysis/summary";
import type { PitchTrack } from "../../analysis/types";
import { Share2 } from "lucide-react";
import { toast } from "../shell/Toaster";
import { useUi, useTr } from '../../i18n/ui';
import { encodeTake, shareUrl, summariseForShare } from "../../lib/shareTake";

export const ShareTake: React.FC<{ m: TakeMeasurements; track: PitchTrack; raagName: string; allowedSwaras: number[] }> = ({ m, track, raagName, allowedSwaras }) => {
  const u = useUi();
  const L = useTr();
  const [link, setLink] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const make = async () => {
    const url = shareUrl(await encodeTake(summariseForShare(m, track, raagName.replace(/^Raag\s+/i, ""), allowedSwaras)));
    setLink(url);
    try {
      if (navigator.share) { await navigator.share({ title: L(`Riyaz in ${raagName}`, `${raagName} में रियाज़`, `${raagName}-এ রেওয়াজ`), text: L("My riyaz, measured by Naad AI", "मेरा रियाज़, Naad AI से मापा गया", "আমার রেওয়াজ, Naad AI-তে মাপা"), url }); setStatus(L("Shared.", "साझा किया गया।", "শেয়ার করা হয়েছে।")); return; }
    } catch { /* cancelled; fall back to copying */ }
    try { await navigator.clipboard.writeText(url); setStatus(L("Paste it in a message to your guru.", "इसे अपने गुरु को संदेश में चिपकाकर भेजें।", "এটি আপনার গুরুকে বার্তায় পেস্ট করে পাঠান।")); toast(u("linkCopied")); }
    catch { setStatus(L("Copy the link below and send it to your guru.", "नीचे का लिंक कॉपी करके अपने गुरु को भेजें।", "নিচের লিংকটি কপি করে আপনার গুরুকে পাঠান।")); }
  };

  return (
    <section className="rg">
      <div className="tr-share">
        <div>
          <h3 className="rg-h">{u("shareH")}</h3>
          <p className="rg-muted">{u("shareP")}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void make()}><Share2 size={16} aria-hidden /> {u("shareBtn")}</button>
      </div>
      {status && <p className="rg-muted" role="status">{status}</p>}
      {link && <input className="sh-link" readOnly value={link} onFocus={e => e.currentTarget.select()} aria-label={L("Share link", "साझा करने का लिंक", "শেয়ারের লিংক")} />}
    </section>
  );
};
