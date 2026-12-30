/**
 * 100% Offline Sweet Female Voice Engine (Browser-Local Web Speech API).
 * ZERO audio, ZERO text, ZERO telemetry ever leaves the user's device.
 */

const FEMALE_VOICE_HINTS = [
  "swara",
  "heera",
  "priya",
  "neerja",
  "kalpana",
  "google हिन्दी",
  "google uk english female",
  "zira",
  "samantha",
  "aria",
  "jenny",
  "female",
  "lekha",
  "veena",
];

export function isVoiceSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopVoice() {
  if (!isVoiceSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cleanly
  }
}

function pickSweetVoice(bcp47) {
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const target = String(bcp47 || "hi-IN").toLowerCase();
  const baseLang = target.split("-")[0];

  const exactLocale = voices.filter((v) => (v.lang || "").toLowerCase() === target);
  const sameLang = voices.filter((v) => (v.lang || "").toLowerCase().startsWith(baseLang));
  const pool = exactLocale.length ? exactLocale : sameLang.length ? sameLang : voices;

  for (const hint of FEMALE_VOICE_HINTS) {
    const match = pool.find((v) => (v.name || "").toLowerCase().includes(hint));
    if (match) return match;
  }
  return pool[0] || null;
}

export function speakSweetVoice(text, voiceProfile = {}, onEnd = null) {
  if (!isVoiceSupported()) return false;
  const cleanText = String(text || "").trim().slice(0, 600);
  if (!cleanText) return false;

  stopVoice();
  try {
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const bcp47 = voiceProfile?.bcp47 || "hi-IN";
    utterance.lang = bcp47;
    utterance.pitch = Number(voiceProfile?.pitch) || 1.08;
    utterance.rate = Number(voiceProfile?.rate) || 0.94;
    utterance.volume = 1.0;

    const chosen = pickSweetVoice(bcp47);
    if (chosen) utterance.voice = chosen;
    if (typeof onEnd === "function") {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
