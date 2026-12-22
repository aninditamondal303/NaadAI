/** Shared microphone hook and level meter for the Analyzer modes. */
import React, { useEffect, useRef, useState } from 'react';
import { MicSession } from '../../audio/mic';
import { useTr } from '../../i18n/ui';

/** One microphone session per component; closed automatically on unmount. */
export function useMic() {
  const ref = useRef<MicSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tr = useTr();
  const open = async () => {
    setError(null);
    if (ref.current) return ref.current;
    try {
      ref.current = await MicSession.open();
      return ref.current;
    } catch (e: any) {
      setError(e?.name === "NotAllowedError"
        ? tr("Microphone permission was denied. Please allow microphone access in your browser and try again.", "माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में माइक्रोफ़ोन की अनुमति दें और फिर प्रयास करें।", "মাইক্রোফোনের অনুমতি দেওয়া হয়নি। অনুগ্রহ করে ব্রাউজারে মাইক্রোফোনের অনুমতি দিয়ে আবার চেষ্টা করুন।")
        : e?.name === "NotFoundError"
          ? tr("No microphone was found. Connect one and try again.", "कोई माइक्रोफ़ोन नहीं मिला। माइक्रोफ़ोन जोड़कर फिर प्रयास करें।", "কোনো মাইক্রোফোন পাওয়া যায়নি। একটি যুক্ত করে আবার চেষ্টা করুন।")
          : tr(`Couldn't open the microphone: ${e?.message || e}`, `माइक्रोफ़ोन नहीं खुल सका: ${e?.message || e}`, `মাইক্রোফোন খোলা গেল না: ${e?.message || e}`));
      return null;
    }
  };
  const close = async () => {
    const m = ref.current;
    ref.current = null;
    if (m) await m.close();
  };
  useEffect(() => () => { void close(); }, []);
  return { open, close, error, session: ref };
}

export const LevelMeter: React.FC<{ level: number }> = ({ level }) => {
  // dBFS from -60 to 0 mapped to 0..100%
  const db = level > 0 ? 20 * Math.log10(level) : -100;
  const pct = Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
  return (
    <div className="w-full max-w-md h-2 rounded-full bg-slate-900 overflow-hidden" title={`${db.toFixed(0)} dB`}>
      <div className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500 transition-[width] duration-75" style={{ width: `${pct}%` }} />
    </div>
  );
};

