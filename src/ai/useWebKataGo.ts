import { useCallback, useEffect, useRef, useState } from 'react';
import type { BoardState, Difficulty, Player, Sign } from '../types';

interface UseWebKataGoOptions {
  onAiMove: (x: number, y: number) => void;
  onAiPass: () => void;
  onAiError?: (message: string) => void;
  onAnalysis?: (data: { winRate: number; lead: number; ownership: Float32Array | null }) => void;
}

const baseUrl = () => {
  const base = new URL(import.meta.env.BASE_URL || './', window.location.href).href;
  return base.endsWith('/') ? base : `${base}/`;
};

export const useWebKataGo = ({ onAiMove, onAiPass, onAiError, onAnalysis }: UseWebKataGoOptions) => {
  const [isWorkerReady, setIsWorkerReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [initStatus, setInitStatus] = useState('');
  const [aiWinRate, setAiWinRate] = useState(50);
  const [aiLead, setAiLead] = useState<number | null>(null);
  const [aiTerritory, setAiTerritory] = useState<Float32Array | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const readyRef = useRef(false);
  const initingRef = useRef(false);
  const expectingRef = useRef(false);
  const requestIdRef = useRef(0);
  const pendingRef = useRef<null | { payload: Record<string, unknown> }>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbacksRef = useRef({ onAiMove, onAiPass, onAiError, onAnalysis });
  callbacksRef.current = { onAiMove, onAiPass, onAiError, onAnalysis };

  const clearTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const sendRequest = useCallback((payload: Record<string, unknown>) => {
    const worker = workerRef.current;
    if (!worker) return;
    expectingRef.current = true;
    setIsThinking(true);
    setAiError(null);
    const requestId = ++requestIdRef.current;
    worker.postMessage({ type: 'compute', data: { ...payload, requestId } });
    clearTimer();
    timeoutRef.current = setTimeout(() => {
      if (!expectingRef.current) return;
      expectingRef.current = false;
      setIsThinking(false);
      const message = 'AI 响应超时，请重试';
      setAiError(message);
      callbacksRef.current.onAiError?.(message);
    }, 30000);
  }, []);

  const initializeAI = useCallback((needModel = true) => {
    if (workerRef.current || initingRef.current) return;
    initingRef.current = true;
    setIsInitializing(true);
    setIsLoading(needModel);
    setInitStatus(needModel ? '正在启动 AI 引擎…' : '正在启动…');
    setAiError(null);

    const base = baseUrl();
    const modelUrl = new URL('models/kata_dynamic.onnx', base).href;
    const wasmUrl = new URL('wasm/', base).href;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const isIsolated = typeof window !== 'undefined' && window.crossOriginIsolated;
    const numThreads = isMobile || !isIsolated ? 1 : Math.min(2, navigator.hardwareConcurrency || 2);

    try {
      const worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onerror = () => {
        initingRef.current = false;
        readyRef.current = false;
        expectingRef.current = false;
        setIsInitializing(false);
        setIsLoading(false);
        setIsThinking(false);
        setIsWorkerReady(false);
        const message = 'AI 线程异常，请重试';
        setInitStatus(message);
        setAiError(message);
        callbacksRef.current.onAiError?.(message);
      };
      worker.onmessage = (event: MessageEvent) => {
        const msg = event.data;
        if (!msg) return;
        if (msg.type === 'init-complete') {
          initingRef.current = false;
          readyRef.current = true;
          setIsWorkerReady(true);
          setIsLoading(false);
          setIsInitializing(false);
          setAiError(null);
          setInitStatus('AI 引擎就绪');
          setTimeout(() => setInitStatus(''), 1800);
          if (pendingRef.current) {
            const pending = pendingRef.current;
            pendingRef.current = null;
            sendRequest(pending.payload);
          }
        } else if (msg.type === 'status') {
          setInitStatus(String(msg.message ?? ''));
        } else if (msg.type === 'error') {
          initingRef.current = false;
          expectingRef.current = false;
          setIsLoading(false);
          setIsInitializing(false);
          setIsThinking(false);
          setAiError(String(msg.message ?? 'AI 出错'));
          setInitStatus('');
          if (msg.requestId && msg.requestId !== requestIdRef.current) return;
          callbacksRef.current.onAiError?.(String(msg.message ?? 'AI 出错'));
        } else if (msg.type === 'ai-response') {
          if (!expectingRef.current) return;
          if (msg.requestId !== requestIdRef.current) return;
          expectingRef.current = false;
          clearTimer();
          setIsThinking(false);
          const { move, winRate, lead, ownership } = msg.data;
          const territory = ownership ? new Float32Array(ownership) : null;
          setAiTerritory(territory);
          setAiWinRate(winRate ?? 50);
          setAiLead(typeof lead === 'number' ? lead : null);
          callbacksRef.current.onAnalysis?.({ winRate: winRate ?? 50, lead: lead ?? 0, ownership: territory });
          if (move) callbacksRef.current.onAiMove(move.x, move.y);
          else callbacksRef.current.onAiPass();
        }
      };
      worker.postMessage({
        type: 'init',
        payload: { modelPath: modelUrl, wasmPath: wasmUrl, numThreads },
      });
    } catch {
      initingRef.current = false;
      setIsInitializing(false);
      setIsLoading(false);
      const message = '无法创建 AI 线程';
      setAiError(message);
      callbacksRef.current.onAiError?.(message);
    }
  }, [sendRequest]);

  const requestMove = useCallback(
    (payload: {
      board: BoardState;
      history: { color: Sign; x: number; y: number }[];
      color: Player;
      size: number;
      komi?: number;
      difficulty?: Difficulty;
      previousHash?: string | null;
    }) => {
      if (expectingRef.current) return;
      setAiError(null);
      if (readyRef.current && workerRef.current) {
        sendRequest(payload);
        return;
      }
      pendingRef.current = { payload };
      setIsThinking(true);
      if (!workerRef.current && !initingRef.current) initializeAI(true);
    },
    [initializeAI, sendRequest]
  );

  const stopThinking = useCallback(() => {
    clearTimer();
    expectingRef.current = false;
    pendingRef.current = null;
    setIsThinking(false);
    workerRef.current?.postMessage({ type: 'stop' });
  }, []);

  const resetAI = useCallback(() => {
    stopThinking();
    setAiWinRate(50);
    setAiLead(null);
    setAiTerritory(null);
  }, [stopThinking]);

  const retry = useCallback(() => {
    clearTimer();
    expectingRef.current = false;
    pendingRef.current = null;
    setIsThinking(false);
    setAiError(null);
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    readyRef.current = false;
    initingRef.current = false;
    setIsWorkerReady(false);
    setIsInitializing(false);
    setIsLoading(false);
    setInitStatus('');
  }, []);

  const terminateAI = useCallback(() => {
    clearTimer();
    expectingRef.current = false;
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    readyRef.current = false;
    initingRef.current = false;
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) stopThinking();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      terminateAI();
    };
  }, [stopThinking, terminateAI]);

  return {
    isWorkerReady,
    isLoading,
    isInitializing,
    isThinking,
    initStatus,
    aiWinRate,
    aiLead,
    aiTerritory,
    aiError,
    requestMove,
    stopThinking,
    resetAI,
    retry,
    initializeAI,
  };
};
