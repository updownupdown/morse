import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MorseContext, Setting } from "../context/MorseContext";
import { clamp } from "../utils/utils";
import { buildSchedule } from "../morse/timing";
import { alphaToMorse } from "../data/alphaToMorse";
import {
  flashSchedule,
  setLight,
  vibrate,
  vibrateSchedule,
} from "../morse/signal";

// Singleton AudioContext instance
let singletonAudioContext: AudioContext | null = null;
function getAudioContext() {
  if (!singletonAudioContext) {
    singletonAudioContext = new AudioContext();
  }
  return singletonAudioContext;
}

const maxPressTime = 1200; // ms
// Tones fade in and out to avoid clicks
const fadeDurationInSec = {
  min: 0.005, // 5 ms
  max: 0.02, // 20 ms
};
// Small lead time so the first tone isn't clipped
const scheduleLeadInSec = 0.03;
const silence = 0.0001;

export const initCode = "init";

export type IsPlaying = "symbol" | "char" | "word" | undefined;

export type PlayOptions = {
  // Override the settings for this message only
  unitTime?: number;
  farnsworth?: number;
  frequency?: number;
  // Like real radio: static, slow fading and another station nearby
  conditions?: boolean;
};

// Static, fading and a second station, laid over a message from `startAt`
// to `endAt`. Returns the sources, so they can be stopped early.
function addConditions(
  ctx: AudioContext,
  voice: Voice,
  options: {
    startAt: number;
    endAt: number;
    frequency: number;
    volume: number;
    unitTime: number;
  },
): AudioScheduledSourceNode[] {
  const { startAt, endAt, frequency, volume, unitTime } = options;
  const sources: AudioScheduledSourceNode[] = [];

  // Fading (QSB): the signal swells and sinks every few seconds
  const fade = ctx.createGain();
  fade.gain.value = 0.7;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.12 + Math.random() * 0.15;
  const depth = ctx.createGain();
  depth.gain.value = 0.3;
  lfo.connect(depth).connect(fade.gain);
  voice.gain.disconnect();
  voice.gain.connect(fade).connect(ctx.destination);
  lfo.start(startAt);
  lfo.stop(endAt + 0.05);
  sources.push(lfo);

  // Static (QRN): band-limited noise around the tone
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = frequency;
  band.Q.value = 0.8;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = volume * 0.35;
  noise.connect(band).connect(noiseGain).connect(ctx.destination);
  noise.start(Math.max(startAt - 0.3, ctx.currentTime));
  noise.stop(endAt + 0.4);
  sources.push(noise);

  // Another station (QRM), a little off frequency, faster and quieter
  const other = ctx.createOscillator();
  other.frequency.value =
    frequency + (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 220);
  const otherGain = ctx.createGain();
  otherGain.gain.value = 0.0001;
  other.connect(otherGain).connect(ctx.destination);
  const otherUnit = unitTime * (0.75 + Math.random() * 0.3);
  const otherSchedule = buildSchedule(
    alphaToMorse("CQ TEST DE K9QRM K9QRM TEST"),
    otherUnit,
  );
  const level = volume * 0.3;
  let offset = startAt + Math.random() * 1.5;
  while (offset < endAt) {
    for (const tone of otherSchedule.tones) {
      const on = offset + tone.start / 1000;
      const off = on + tone.duration / 1000;
      if (on >= endAt) break;
      otherGain.gain.setValueAtTime(0.0001, on);
      otherGain.gain.exponentialRampToValueAtTime(level, on + 0.005);
      otherGain.gain.setValueAtTime(level, off - 0.005);
      otherGain.gain.exponentialRampToValueAtTime(0.0001, off);
    }
    offset += otherSchedule.duration / 1000 + 1.2;
  }
  other.start(startAt);
  other.stop(endAt + 0.05);
  sources.push(other);

  return sources;
}

type Voice = { osc: OscillatorNode; gain: GainNode };

function classifyPlayback(morse: string): IsPlaying {
  const chars = morse.trim().split(/[ /]+/).filter(Boolean);
  if (chars.length > 1) return "word";
  return morse.trim().length > 1 ? "char" : "symbol";
}

export function useAudio() {
  const { settings } = useContext(MorseContext);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [audioInitialized, setAudioInitialized] = useState(false);
  const [isPlaying, setIsPlaying] = useState<IsPlaying>(undefined);

  // Scheduled playback (a whole message on the audio clock)
  const playbackRef = useRef<{
    voice: Voice;
    timer: number;
    finish: () => void;
    // Stops the vibration and light that go with it
    quiet: () => void;
  } | null>(null);

  // Held key (straight key)
  const [isPressed, setIsPressed] = useState(false);
  const pressTimeoutRef = useRef<number | null>(null);
  const pressVoiceRef = useRef<Voice | null>(null);

  function fadeDuration(unitTime: number) {
    return clamp(
      unitTime / 4 / 1000,
      fadeDurationInSec.min,
      fadeDurationInSec.max,
    );
  }

  function createVoice(ctx: AudioContext, frequency: number): Voice {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.value = silence;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      gain.disconnect();
      osc.disconnect();
    };

    return { osc, gain };
  }

  // Fades a voice out from wherever it is now, then stops it
  function releaseVoice(ctx: AudioContext, voice: Voice, fade: number) {
    const now = ctx.currentTime;
    const { gain, osc } = voice;

    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(gain.gain.value, silence), now);
      gain.gain.exponentialRampToValueAtTime(silence, now + fade);
      osc.stop(now + fade + 0.005);
    } catch {}
  }

  function resume(ctx: AudioContext) {
    if (ctx.state === "suspended") {
      // Required by browsers; only succeeds after a user gesture
      ctx.resume().catch(() => {});
    }
    setAudioInitialized(true);
  }

  // ========== Held key =========== //
  function startPress() {
    stopPlayback();

    if (pressVoiceRef.current) return; // Already sounding

    const ctx = getAudioContext();
    resume(ctx);

    const { Frequency, Volume, UnitTime } = settingsRef.current;
    const voice = createVoice(ctx, Frequency);
    const now = ctx.currentTime;

    voice.gain.gain.setValueAtTime(silence, now);
    voice.gain.gain.exponentialRampToValueAtTime(
      Math.max(Volume / 100, silence),
      now + fadeDuration(UnitTime),
    );
    voice.osc.start();
    if (settingsRef.current.Vibrate) vibrate(maxPressTime);
    if (settingsRef.current.Flash) setLight(true);

    pressVoiceRef.current = voice;
    setIsPlaying("symbol");
  }

  function stopPress() {
    const voice = pressVoiceRef.current;
    if (!voice) return;

    releaseVoice(
      getAudioContext(),
      voice,
      fadeDuration(settingsRef.current.UnitTime),
    );
    pressVoiceRef.current = null;
    if (settingsRef.current.Vibrate) vibrate(0);
    setLight(false);
    setIsPlaying(undefined);
  }

  useEffect(() => {
    if (pressTimeoutRef.current) {
      clearTimeout(pressTimeoutRef.current);
      pressTimeoutRef.current = null;
    }

    if (isPressed) {
      startPress();

      pressTimeoutRef.current = window.setTimeout(() => {
        setIsPressed(false);
      }, maxPressTime);
    } else {
      stopPress();
    }
  }, [isPressed]);

  // ========== Scheduled playback =========== //
  function stopPlayback() {
    const playback = playbackRef.current;
    if (!playback) return;

    playbackRef.current = null;
    clearTimeout(playback.timer);
    playback.quiet();
    releaseVoice(
      getAudioContext(),
      playback.voice,
      fadeDuration(settingsRef.current.UnitTime),
    );
    playback.finish();
  }

  const stopMorse = useCallback(() => {
    stopPress();
    stopPlayback();
    setIsPlaying(undefined);
  }, []);

  // Resolves when the message has finished playing, or was stopped
  const playMorse = useCallback((morse: string, options: PlayOptions = {}) => {
    stopPress();
    stopPlayback();

    const ctx = getAudioContext();
    resume(ctx);

    if (morse === initCode) {
      // Only here to unlock audio from a user gesture
      return Promise.resolve();
    }

    const current = settingsRef.current;
    const unitTime = options.unitTime ?? current.UnitTime;
    const farnsworth = options.farnsworth ?? current.Farnsworth;
    const frequency = options.frequency ?? current.Frequency;
    const volume = Math.max(current.Volume / 100, silence);

    const schedule = buildSchedule(morse, unitTime, farnsworth);
    if (schedule.tones.length === 0) {
      setIsPlaying(undefined);
      return Promise.resolve();
    }

    // One oscillator for the whole message; the gain envelope, scheduled
    // on the audio clock, shapes it into dits and dahs. Timing is then
    // sample-accurate, however busy the main thread is.
    const voice = createVoice(ctx, frequency);
    const fade = fadeDuration(unitTime);
    // A single keyed element should sound at once; a message can afford
    // a short lead so its first tone is never clipped
    const startAt =
      ctx.currentTime +
      (schedule.tones.length === 1 ? 0.005 : scheduleLeadInSec);

    voice.gain.gain.setValueAtTime(silence, ctx.currentTime);
    schedule.tones.forEach((tone) => {
      const on = startAt + tone.start / 1000;
      const off = on + tone.duration / 1000;
      // Keep very short tones audible at high speeds
      const edge = Math.min(fade, tone.duration / 1000 / 3);

      voice.gain.gain.setValueAtTime(silence, on);
      voice.gain.gain.exponentialRampToValueAtTime(volume, on + edge);
      voice.gain.gain.setValueAtTime(volume, off - edge);
      voice.gain.gain.exponentialRampToValueAtTime(silence, off);
    });

    const endAt = startAt + schedule.duration / 1000;
    voice.osc.start(startAt);
    voice.osc.stop(endAt + 0.01);

    const extras = options.conditions
      ? addConditions(ctx, voice, {
          startAt,
          endAt,
          frequency,
          volume,
          unitTime,
        })
      : [];

    const leadMs = (startAt - ctx.currentTime) * 1000;
    const stopFlash = current.Flash
      ? flashSchedule(schedule, leadMs)
      : undefined;
    if (current.Vibrate) vibrateSchedule(schedule);

    const quiet = () => {
      extras.forEach((source) => {
        try {
          source.stop();
        } catch {}
      });
      stopFlash?.();
      if (current.Vibrate) vibrate(0);
    };

    setIsPlaying(classifyPlayback(morse));

    return new Promise<void>((resolve) => {
      const timer = window.setTimeout(
        () => {
          if (playbackRef.current?.voice === voice) {
            playbackRef.current = null;
            setIsPlaying(undefined);
          }
          resolve();
        },
        (endAt - ctx.currentTime) * 1000,
      );

      playbackRef.current = { voice, timer, finish: resolve, quiet };
    });
  }, []);

  // Stop everything if the provider unmounts
  useEffect(() => stopMorse, []);

  // A stable value, so screens using the audio only re-render when
  // something about it actually changes
  return useMemo(
    () => ({
      playMorse,
      stopMorse,
      setIsPressed,
      isPressed,
      audioInitialized,
      isPlaying,
    }),
    [playMorse, stopMorse, isPressed, audioInitialized, isPlaying],
  );
}
