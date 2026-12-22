import type { MicrobitTone } from '../types/jarvis';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playSequence(notes: Array<{ freq: number; dur: number; delay: number }>, type: OscillatorType = 'triangle') {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(note.freq, now + note.delay);
    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(0.08, now + note.delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.dur + 0.02);
  }
}

export function playMicrobitTone(tone: MicrobitTone) {
  switch (tone) {
    case 'OK':
      playSequence([
        { freq: 659, dur: 0.09, delay: 0 },
        { freq: 880, dur: 0.14, delay: 0.09 },
      ]);
      break;
    case 'HAPPY':
      playSequence([
        { freq: 523, dur: 0.08, delay: 0 },
        { freq: 659, dur: 0.08, delay: 0.08 },
        { freq: 1046, dur: 0.16, delay: 0.16 },
      ]);
      break;
    case 'ALERT':
      playSequence(
        [
          { freq: 440, dur: 0.12, delay: 0 },
          { freq: 330, dur: 0.16, delay: 0.14 },
        ],
        'square',
      );
      break;
    case 'ERROR':
      playSequence(
        [
          { freq: 220, dur: 0.16, delay: 0 },
          { freq: 185, dur: 0.2, delay: 0.17 },
        ],
        'sawtooth',
      );
      break;
    case 'BOOT':
      playSequence([
        { freq: 440, dur: 0.07, delay: 0 },
        { freq: 554, dur: 0.07, delay: 0.07 },
        { freq: 659, dur: 0.14, delay: 0.14 },
      ]);
      break;
    case 'CHIME':
    default:
      playSequence([{ freq: 784, dur: 0.18, delay: 0 }]);
      break;
  }
}

export function speakJarvisReply(text: string, preferredVoiceName?: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const chosen =
      (preferredVoiceName ? voices.find((v) => v.name === preferredVoiceName) : undefined) ||
      voices.find((v) => /en-GB/i.test(v.lang) && /ryan|daniel|george|oliver|arthur|male/i.test(v.name)) ||
      voices.find((v) => /en-GB/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    } else {
      utterance.lang = 'en-GB';
    }
    utterance.rate = 1.02;
    utterance.pitch = 0.96;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore browser speech synthesis playback errors
  }
}
