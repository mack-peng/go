import { useCallback, useEffect, useRef, useState } from 'react';

type SfxName = 'move' | 'capture' | 'win' | 'lose' | 'error';

export const useAudio = (volume: number, muted: boolean, bgmEnabled: boolean, haptics: boolean) => {
  const ctxRef = useRef<AudioContext | null>(null);
  const buffersRef = useRef<Partial<Record<SfxName | 'bgm', AudioBuffer>>>({});
  const bgmSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const bgmGainRef = useRef<GainNode | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [bgmLoaded, setBgmLoaded] = useState(false);

  useEffect(() => {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    ctxRef.current = ctx;
    const load = async (url: string, key: SfxName | 'bgm') => {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        buffersRef.current[key] = await ctx.decodeAudioData(buf);
        if (key === 'bgm') setBgmLoaded(true);
      } catch {
        // audio optional
      }
    };
    void Promise.all([
      load('./move.wav', 'move'),
      load('./capture.wav', 'capture'),
      load('./win.wav', 'win'),
      load('./lose.wav', 'lose'),
      load('./error.wav', 'error'),
      load('./bgm.mp3', 'bgm'),
    ]);
    return () => {
      void ctx.close();
    };
  }, []);

  useEffect(() => {
    const unlock = () => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().then(() => setUnlocked(true));
      else setUnlocked(true);
    };
    document.addEventListener('click', unlock);
    document.addEventListener('touchstart', unlock);
    document.addEventListener('keydown', unlock);
    return () => {
      document.removeEventListener('click', unlock);
      document.removeEventListener('touchstart', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || !bgmLoaded) return;
    const shouldPlay = bgmEnabled && !muted && volume > 0 && unlocked;
    if (shouldPlay) {
      if (!bgmSourceRef.current) {
        const buffer = buffersRef.current.bgm;
        if (!buffer) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start();
        bgmSourceRef.current = source;
        bgmGainRef.current = gain;
      } else if (bgmGainRef.current) {
        bgmGainRef.current.gain.setTargetAtTime(volume * 0.8, ctx.currentTime, 0.1);
      }
    } else if (bgmSourceRef.current) {
      try {
        bgmSourceRef.current.stop();
        bgmSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      bgmSourceRef.current = null;
      bgmGainRef.current = null;
    }
  }, [bgmEnabled, muted, volume, unlocked, bgmLoaded]);

  useEffect(() => {
    const onVis = () => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      if (document.hidden) void ctx.suspend();
      else if (unlocked) void ctx.resume();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [unlocked]);

  const playSfx = useCallback(
    (type: SfxName) => {
      if (muted || volume <= 0) return;
      const ctx = ctxRef.current;
      const buffer = buffersRef.current[type];
      if (!ctx || !buffer) return;
      if (ctx.state === 'suspended') void ctx.resume();
      try {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = Math.min(1, Math.max(0, volume + 0.2));
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0);
      } catch {
        // ignore
      }
    },
    [muted, volume]
  );

  const vibrate = useCallback(
    (pattern: number | number[]) => {
      if (!haptics) return;
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
    },
    [haptics]
  );

  return { playSfx, vibrate };
};
