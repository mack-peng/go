import { OnnxEngine, type AnalysisResult } from './onnx-engine';
import { MicroBoard, type Sign } from './micro-board';
import { getAIConfig } from './aiConfig';
import { attemptMove } from '../core/goLogic';
import type { BoardState, Difficulty, Player } from '../types';

type WorkerMessage =
  | { type: 'init'; payload: { modelPath: string; wasmPath?: string; numThreads?: number } }
  | {
      type: 'compute';
      data: {
        requestId?: number;
        board: BoardState;
        history: { color: Sign; x: number; y: number }[];
        color: Player;
        size: number;
        komi?: number;
        difficulty?: Difficulty;
        previousHash?: string | null;
      };
    }
  | { type: 'reinit' }
  | { type: 'release' }
  | { type: 'stop' };

let engine: OnnxEngine | null = null;
let initPromise: Promise<void> | null = null;
let cachedConfig: { modelPath: string; wasmPath?: string; numThreads?: number } | null = null;
let cancelled = false;

const post = (msg: unknown) => self.postMessage(msg);

const ensureEngine = async (): Promise<void> => {
  if (engine) return;
  if (initPromise) return initPromise;
  if (!cachedConfig) throw new Error('AI 未初始化');
  engine = new OnnxEngine({
    modelPath: cachedConfig.modelPath,
    wasmPath: cachedConfig.wasmPath,
    numThreads: cachedConfig.numThreads,
    debug: false,
  });
  initPromise = engine.initialize((statusMsg) => post({ type: 'status', message: statusMsg }));
  try {
    await initPromise;
    post({ type: 'init-complete' });
  } finally {
    initPromise = null;
  }
};

const initFromPayload = async (payload: { modelPath: string; wasmPath?: string; numThreads?: number }) => {
  cachedConfig = payload;
  if (engine) {
    engine.dispose();
    engine = null;
  }
  try {
    post({ type: 'status', message: '正在启动 AI 引擎…' });
    await ensureEngine();
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : '模型初始化失败' });
  }
};

const sampleIndex = (weights: number[]): number => {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return i;
  }
  return weights.length - 1;
};

self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'init') {
    await initFromPayload(msg.payload);
    return;
  }
  if (msg.type === 'reinit') {
    try {
      await ensureEngine();
      post({ type: 'init-complete' });
    } catch (err) {
      post({ type: 'error', message: err instanceof Error ? err.message : '模型重新初始化失败' });
    }
    return;
  }
  if (msg.type === 'release') {
    if (engine) {
      engine.dispose();
      engine = null;
    }
    post({ type: 'released' });
    return;
  }
  if (msg.type === 'stop') {
    cancelled = true;
    return;
  }

  if (msg.type === 'compute') {
    const { requestId, board, history, color, size, komi = 7.5, difficulty = 'Easy', previousHash = null } = msg.data;
    cancelled = false;
    try {
      if (!engine) await ensureEngine();
      const mb = new MicroBoard(size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const s = board[y]?.[x];
          if (s) mb.set(x, y, s.color === 'black' ? 1 : -1);
        }
      }
      const cfg = getAIConfig(difficulty);
      const analysis: AnalysisResult = await engine!.analyze(mb, color === 'black' ? 1 : -1, {
        komi,
        history: history ?? [],
        difficulty,
        temperature: cfg.temperature,
      });
      if (cancelled) return;

      const maxPool = difficulty === 'Easy' ? 8 : difficulty === 'Medium' ? 3 : 1;
      const top: typeof analysis.moves = [];
      let passCandidate: (typeof analysis.moves)[number] | null = null;
      for (const m of analysis.moves) {
        if (m.x < 0 || m.y < 0) {
          if (difficulty === 'Hard' && top.length === 0) {
            top.push(m);
            break;
          }
          if (!passCandidate) passCandidate = m;
          continue;
        }
        if (top.length >= maxPool) break;
        if (attemptMove(board, m.x, m.y, color, previousHash) !== null) {
          top.push(m);
          if (top.length >= maxPool) break;
        }
      }
      if (top.length === 0 && passCandidate) top.push(passCandidate);
      let chosen = top[0];
      if (top.length > 1 && cfg.temperature > 0) {
        const weights = top.map((m, i) => {
          const base = (m as unknown as { weight?: number }).weight ?? m.prior;
          const bias = difficulty === 'Easy' ? Math.max(0.1, 1 - i * 0.18) : Math.max(0.25, 1 - i * 0.35);
          return Math.max(base, 0.0001) * bias;
        });
        chosen = top[sampleIndex(weights)];
      }

      const move = chosen && chosen.x >= 0 && chosen.y >= 0 ? { x: chosen.x, y: chosen.y } : null;
      const winRate = color === 'black' ? analysis.rootInfo.winrate : 100 - analysis.rootInfo.winrate;
      const lead = color === 'black' ? analysis.rootInfo.lead : -analysis.rootInfo.lead;
      const ownership = analysis.rootInfo.ownership ? Array.from(analysis.rootInfo.ownership) : null;
      post({
        type: 'ai-response',
        requestId,
        data: { move, winRate, lead, scoreStdev: analysis.rootInfo.scoreStdev, ownership },
      });
    } catch (err) {
      post({
        type: 'error',
        requestId,
        message: err instanceof Error ? err.message : 'AI 推理失败',
      });
    }
  }
};
