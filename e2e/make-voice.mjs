/**
 * Writes a sung test phrase for the microphone tests: Raag Yaman aroh and
 * avaroh on "aa" (S R G M P D N S' and back), Sa = C3 (130.81 Hz), with a
 * gentle 5.5 Hz vibrato, as a 48 kHz mono WAV. Computer-generated, not a
 * real singer; it lets Chrome's fake microphone sing to the app.
 *
 *   node e2e/make-voice.mjs /tmp/voice.wav
 */
import { writeFileSync } from "node:fs";

const out = process.argv[2] ?? "voice.wav";
const SR = 48000, SA = 130.81, NOTE = 0.8, GAP = 0.12;
const semis = [0, 2, 4, 6, 7, 9, 11, 12, 11, 9, 7, 6, 4, 2, 0];
const samples = [];
let phase = 0;
for (const s of semis) {
  const n = Math.round(NOTE * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = SA * 2 ** ((s + 0.12 * Math.sin(2 * Math.PI * 5.5 * t)) / 12);
    phase += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t / 0.04, (NOTE - t) / 0.04);
    samples.push(env * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase) + 0.15 * Math.sin(4 * phase)));
  }
  for (let i = 0; i < Math.round(GAP * SR); i++) samples.push(0);
}
const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const data = Buffer.alloc(samples.length * 2);
samples.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * 0.6 * 32767), i * 2));
const h = Buffer.alloc(44);
h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8);
h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
h.write("data", 36); h.writeUInt32LE(data.length, 40);
writeFileSync(out, Buffer.concat([h, data]));
console.log(`wrote ${out}: ${(samples.length / SR).toFixed(1)} s`);
