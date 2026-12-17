import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StartScreen } from './components/StartScreen';
import { GameBoard } from './components/GameBoard';
import { SettingsModal } from './components/SettingsModal';
import { EndGameModal } from './components/EndGameModal';
import { ProfileModal } from './components/ProfileModal';
import { OnboardingOverlay } from './components/OnboardingOverlay';
import { AchievementToast } from './components/AchievementToast';
import { TsumegoHub } from './components/TsumegoHub';
import { TsumegoPlay } from './components/TsumegoPlay';
import { useSettings } from './hooks/useSettings';
import { useLocalProfile } from './hooks/useLocalProfile';
import { useAudio } from './hooks/useAudio';
import { useWebKataGo } from './ai/useWebKataGo';
import {
  attemptMove,
  calculateModelScore,
  calculateScore,
  calculateTerritory,
  createBoard,
  getBoardHash,
} from './core/goLogic';
import { generateSGF, parseSGF } from './core/sgf';
import { TSUMEGO_RAW } from './data/tsumego';
import type {
  BoardSize,
  GameMode,
  GameResult,
  HistoryItem,
  Player,
  Point,
  Sign,
} from './types';

const DIFF_LABEL: Record<string, string> = { Easy: '轻松', Medium: '认真', Hard: '困难' };
const opposite = (p: Player): Player => (p === 'black' ? 'white' : 'black');

const formatDuration = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const App = () => {
  const { settings, updateSettings } = useSettings();
  const { profile, recordGame, recordTsumegoSolved, unlockedToast, shiftToast, achievements } = useLocalProfile();
  const { playSfx, vibrate } = useAudio(settings.volume, settings.muted, settings.bgmEnabled, settings.haptics);

  const [screen, setScreen] = useState<'home' | 'game' | 'tsumego-hub' | 'tsumego-play'>('home');
  const [tsumegoIndex, setTsumegoIndex] = useState(0);
  const [mode, setMode] = useState<GameMode>('PvP');
  const [board, setBoard] = useState(() => createBoard(settings.boardSize));
  const [currentPlayer, setCurrentPlayer] = useState<Player>('black');
  const [lastMove, setLastMove] = useState<Point | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [blackCaptures, setBlackCaptures] = useState(0);
  const [whiteCaptures, setWhiteCaptures] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showSGF, setShowSGF] = useState(false);
  const [sgfTab, setSgfTab] = useState<'import' | 'export'>('import');
  const [sgfText, setSgfText] = useState('');
  const [sgfMessage, setSgfMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [confirm, setConfirm] = useState<null | 'pass' | 'resign'>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      return localStorage.getItem('cute-go:onboarded') !== '1';
    } catch {
      return true;
    }
  });

  const boardRef = useRef(board);
  const historyRef = useRef(history);
  const currentPlayerRef = useRef(currentPlayer);
  const resultRef = useRef(result);
  const modeRef = useRef(mode);
  const settingsRef = useRef(settings);
  const blackCapsRef = useRef(blackCaptures);
  const whiteCapsRef = useRef(whiteCaptures);
  const passesRef = useRef(0);
  const startTsRef = useRef(Date.now());
  const firstMoveCenterRef = useRef(false);
  const ownershipRef = useRef<Float32Array | null>(null);
  const commitMoveRef = useRef<(x: number, y: number, color: Player) => boolean>(() => false);
  const commitPassRef = useRef<(color: Player, auto?: boolean) => void>(() => {});

  boardRef.current = board;
  historyRef.current = history;
  currentPlayerRef.current = currentPlayer;
  resultRef.current = result;
  modeRef.current = mode;
  settingsRef.current = settings;
  blackCapsRef.current = blackCaptures;
  whiteCapsRef.current = whiteCaptures;

  const ai = useWebKataGo({
    onAiMove: (x, y) => {
      const aiColor: Player = settingsRef.current.userColor === 'black' ? 'white' : 'black';
      if (!commitMoveRef.current(x, y, aiColor)) commitPassRef.current(aiColor, true);
    },
    onAiPass: () => {
      const aiColor: Player = settingsRef.current.userColor === 'black' ? 'white' : 'black';
      commitPassRef.current(aiColor, true);
    },
    onAiError: (message) => setToast(message),
    onAnalysis: (data) => {
      ownershipRef.current = data.ownership;
    },
  });

  useEffect(() => {
    if (unlockedToast) playSfx('win');
  }, [unlockedToast, playSfx]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (screen !== 'game' || result) return;
    const timer = setInterval(() => {
      setElapsed(Math.max(0, Math.round((Date.now() - startTsRef.current) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [screen, result]);

  const firstNotCompletedIndex = (completed: string[]) => {
    const idx = TSUMEGO_RAW.findIndex((l) => !completed.includes(l.id));
    return idx === -1 ? 0 : idx;
  };

  const finishGame = useCallback(
    (winner: Player | null, reason: 'resign' | 'score', score: { black: number; white: number } | null) => {
      if (resultRef.current) return;
      const seconds = Math.max(0, Math.round((Date.now() - startTsRef.current) / 1000));
      const moves = historyRef.current.length;
      const res: GameResult = { winner, reason, score, moves, seconds };
      resultRef.current = res;
      setElapsed(seconds);
      setResult(res);
      setShowEnd(true);
      ai.stopThinking();
      const isPvP = modeRef.current === 'PvP';
      const userColor = settingsRef.current.userColor;
      const userWon = winner !== null && winner === userColor;
      const maxCaps = isPvP ? 0 : userColor === 'black' ? blackCapsRef.current : whiteCapsRef.current;
      recordGame({
        mode: modeRef.current,
        difficulty: settingsRef.current.difficulty,
        userColor,
        boardSize: boardRef.current.length,
        winner,
        reason,
        score,
        moves,
        seconds,
        firstMoveCenter: firstMoveCenterRef.current,
        maxCapturesByUser: maxCaps,
      });
      if (isPvP) playSfx(winner ? 'win' : 'lose');
      else playSfx(winner === null ? 'win' : userWon ? 'win' : 'lose');
      vibrate([20, 40, 20]);
    },
    [ai, playSfx, recordGame, vibrate]
  );

  const commitMove = useCallback(
    (x: number, y: number, color: Player): boolean => {
      if (resultRef.current) return false;
      const b = boardRef.current;
      const prevHash = historyRef.current.length >= 2 ? getBoardHash(historyRef.current[historyRef.current.length - 2].board) : null;
      const res = attemptMove(b, x, y, color, prevHash);
      if (!res) return false;
      if (historyRef.current.length === 0) {
        const center = Math.floor(b.length / 2);
        if (x === center && y === center) firstMoveCenterRef.current = true;
      }
      const nextBlack = blackCapsRef.current + (color === 'black' ? res.captured : 0);
      const nextWhite = whiteCapsRef.current + (color === 'white' ? res.captured : 0);
      const item: HistoryItem = {
        board: res.newBoard,
        currentPlayer: color,
        lastMove: { x, y },
        blackCaptures: nextBlack,
        whiteCaptures: nextWhite,
        consecutivePasses: 0,
      };
      const nextHistory = [...historyRef.current, item];
      passesRef.current = 0;
      boardRef.current = res.newBoard;
      historyRef.current = nextHistory;
      blackCapsRef.current = nextBlack;
      whiteCapsRef.current = nextWhite;
      setBoard(res.newBoard);
      setHistory(nextHistory);
      setLastMove({ x, y });
      setCurrentPlayer(opposite(color));
      setBlackCaptures(nextBlack);
      setWhiteCaptures(nextWhite);
      playSfx(res.captured > 0 ? 'capture' : 'move');
      vibrate(res.captured > 0 ? [20, 20, 20] : 10);
      return true;
    },
    [playSfx, vibrate]
  );
  commitMoveRef.current = commitMove;

  const commitPass = useCallback(
    (color: Player, auto = false) => {
      if (resultRef.current) return;
      if (!auto && modeRef.current === 'PvAI' && color !== settingsRef.current.userColor) return;
      const passes = passesRef.current + 1;
      const item: HistoryItem = {
        board: boardRef.current,
        currentPlayer: color,
        lastMove: null,
        blackCaptures: blackCapsRef.current,
        whiteCaptures: whiteCapsRef.current,
        consecutivePasses: passes,
      };
      const nextHistory = [...historyRef.current, item];
      passesRef.current = passes;
      historyRef.current = nextHistory;
      setHistory(nextHistory);
      setLastMove(null);
      setCurrentPlayer(opposite(color));
      playSfx('move');
      vibrate(10);
      if (passes >= 2) {
        ai.stopThinking();
        const ownership = ownershipRef.current;
        const score =
          ownership && ownership.length === boardRef.current.length * boardRef.current.length
            ? calculateModelScore(boardRef.current, ownership, 7.5)
            : calculateScore(boardRef.current, undefined, 7.5);
        const winner: Player | null = score.black > score.white ? 'black' : score.white > score.black ? 'white' : null;
        finishGame(winner, 'score', score);
      }
    },
    [ai, finishGame, playSfx, vibrate]
  );
  commitPassRef.current = commitPass;

  const commitResign = useCallback(() => {
    if (resultRef.current) return;
    let winner: Player;
    if (modeRef.current === 'PvP') winner = opposite(currentPlayerRef.current);
    else winner = settingsRef.current.userColor === 'black' ? 'white' : 'black';
    finishGame(winner, 'resign', null);
  }, [finishGame]);

  const startGame = useCallback(
    (nextMode: GameMode, sizeOverride?: BoardSize) => {
      const size = sizeOverride ?? settingsRef.current.boardSize;
      ai.resetAI();
      setMode(nextMode);
      const fresh = createBoard(size);
      boardRef.current = fresh;
      historyRef.current = [];
      resultRef.current = null;
      currentPlayerRef.current = 'black';
      blackCapsRef.current = 0;
      whiteCapsRef.current = 0;
      passesRef.current = 0;
      ownershipRef.current = null;
      firstMoveCenterRef.current = false;
      setBoard(fresh);
      setHistory([]);
      setLastMove(null);
      setCurrentPlayer('black');
      setBlackCaptures(0);
      setWhiteCaptures(0);
      setResult(null);
      setShowEnd(false);
      setElapsed(0);
      startTsRef.current = Date.now();
      setScreen('game');
    },
    [ai]
  );

  const restartGame = useCallback(() => startGame(modeRef.current), [startGame]);

  const changeSettings = useCallback(
    (patch: Partial<typeof settings>) => {
      if (patch.boardSize && patch.boardSize !== settings.boardSize && screen === 'game') {
        updateSettings(patch);
        startGame(modeRef.current, patch.boardSize);
        return;
      }
      updateSettings(patch);
    },
    [screen, settings.boardSize, startGame, updateSettings]
  );

  const handleUndo = () => {
    if (ai.isThinking || resultRef.current) return;
    const hist = [...historyRef.current];
    if (hist.length === 0) return;
    ai.resetAI();
    if (modeRef.current === 'PvP') {
      hist.pop();
    } else {
      const userColor = settingsRef.current.userColor;
      while (hist.length > 0) {
        hist.pop();
        const nextToMove: Player = hist.length > 0 ? opposite(hist[hist.length - 1].currentPlayer) : 'black';
        if (nextToMove === userColor) break;
      }
    }
    const prev = hist[hist.length - 1];
    const nextBoard = prev ? prev.board : createBoard(settingsRef.current.boardSize);
    const nextPlayer = prev ? opposite(prev.currentPlayer) : 'black';
    const nextLast = prev ? prev.lastMove : null;
    const nextBlack = prev ? prev.blackCaptures : 0;
    const nextWhite = prev ? prev.whiteCaptures : 0;
    boardRef.current = nextBoard;
    historyRef.current = hist;
    passesRef.current = prev ? prev.consecutivePasses : 0;
    setBoard(nextBoard);
    setHistory(hist);
    setLastMove(nextLast);
    setCurrentPlayer(nextPlayer);
    setBlackCaptures(nextBlack);
    setWhiteCaptures(nextWhite);
    setResult(null);
    setShowEnd(false);
    ownershipRef.current = null;
    if (hist.length === 0) firstMoveCenterRef.current = false;
  };

  const humanPlace = (x: number, y: number) => {
    if (resultRef.current || ai.isThinking) return;
    const aiColor: Player = settings.userColor === 'black' ? 'white' : 'black';
    if (mode === 'PvAI' && currentPlayer === aiColor) return;
    if (!commitMove(x, y, currentPlayer)) {
      playSfx('error');
      vibrate([20]);
      setToast('这里不能落子');
    }
  };

  useEffect(() => {
    if (screen !== 'game' || mode !== 'PvAI' || result) return;
    const aiColor: Player = settings.userColor === 'black' ? 'white' : 'black';
    if (currentPlayer !== aiColor) return;
    if (ai.isThinking || ai.aiError || ai.isLoading || ai.isInitializing) return;
    const prevHash = history.length >= 2 ? getBoardHash(history[history.length - 2].board) : null;
    const modelHistory = history
      .slice(-10)
      .flatMap((h) =>
        h.lastMove
          ? [{ color: (h.currentPlayer === 'black' ? 1 : -1) as Sign, x: h.lastMove.x, y: h.lastMove.y }]
          : []
      );
    ai.requestMove({
      board,
      history: modelHistory,
      color: aiColor,
      size: board.length,
      komi: 7.5,
      difficulty: settings.difficulty,
      previousHash: prevHash,
    });
  }, [screen, mode, result, currentPlayer, settings.userColor, settings.difficulty, board, history, ai]);

  const shareReport = async () => {
    const text = profile.lastReport ?? 'CuteGo · 来下一局围棋吧！';
    const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string }) => Promise<void> };
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title: 'CuteGo 战绩', text });
        return;
      } catch {
        // fallback
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setToast('战报已复制');
    } catch {
      setToast('复制失败，请手动截屏分享');
    }
  };

  const openSGF = (tab: 'import' | 'export') => {
    setSgfTab(tab);
    setSgfMessage(null);
    setSgfText('');
    setShowSGF(true);
  };

  const importSGF = (text: string) => {
    const parsed = parseSGF(text);
    if ('error' in parsed) {
      setSgfMessage({ kind: 'error', text: parsed.error });
      return;
    }
    ai.resetAI();
    const { board: importedBoard, currentPlayer: importedTurn, boardSize: importedSize, history: importedHistory, blackCaptures: bCaps, whiteCaptures: wCaps } = parsed;
    updateSettings({ boardSize: importedSize });
    const lastHist = importedHistory[importedHistory.length - 1];
    if (lastHist) {
      const sign = importedTurn === 'black' ? 'white' : 'black';
      const candidates = [...importedHistory]
        .reverse()
        .find((h) => h.lastMove);
      setLastMove(candidates?.lastMove ?? null);
      void sign;
    } else {
      setLastMove(null);
    }
    boardRef.current = importedBoard;
    historyRef.current = importedHistory;
    currentPlayerRef.current = importedTurn;
    resultRef.current = null;
    blackCapsRef.current = bCaps;
    whiteCapsRef.current = wCaps;
    passesRef.current = importedHistory[importedHistory.length - 1]?.consecutivePasses ?? 0;
    setMode('PvP');
    modeRef.current = 'PvP';
    setBoard(importedBoard);
    setHistory(importedHistory);
    setCurrentPlayer(importedTurn);
    setBlackCaptures(bCaps);
    setWhiteCaptures(wCaps);
    setResult(null);
    setShowEnd(false);
    ownershipRef.current = null;
    startTsRef.current = Date.now();
    setElapsed(0);
    setSgfMessage({ kind: 'ok', text: `解析成功 · ${importedSize} 路 · ${importedHistory.length} 手${parsed.skipped ? ` · 跳过 ${parsed.skipped} 手非法` : ''}` });
    setShowSGF(false);
    setScreen('game');
  };

  const exportSGF = () => {
    const sgf = generateSGF(
      history.map((h) => ({ currentPlayer: h.currentPlayer, lastMove: h.lastMove })),
      board.length,
      7.5
    );
    try {
      const blob = new Blob([sgf], { type: 'application/x-go-sgf;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cute-go-${new Date().toISOString().slice(0, 10)}.sgf`;
      a.click();
      URL.revokeObjectURL(url);
      setSgfMessage({ kind: 'ok', text: 'SGF 已导出到下载目录' });
    } catch {
      setSgfMessage({ kind: 'error', text: '导出失败，请重试' });
    }
  };

  const territoryForDisplay = useMemo(() => {
    if (!settings.showTerritory) return null;
    if (ai.aiTerritory) return ai.aiTerritory;
    if (screen !== 'game') return null;
    const size = board.length;
    const arr = new Float32Array(size * size);
    const t = calculateTerritory(board);
    t.black.forEach((p) => { arr[p.y * size + p.x] = 1; });
    t.white.forEach((p) => { arr[p.y * size + p.x] = -1; });
    return arr;
  }, [settings.showTerritory, ai.aiTerritory, board, screen]);

  const winRate = ai.aiWinRate;
  const winner = result?.winner ?? null;
  const userColor = settings.userColor;
  const aiColor: Player = userColor === 'black' ? 'white' : 'black';
  const blackActive = !result && currentPlayer === 'black';
  const whiteActive = !result && currentPlayer === 'white';

  const modalLayer = (
    <>
      <SettingsModal open={showSettings} settings={settings} onChange={changeSettings} onClose={() => setShowSettings(false)} />
      <ProfileModal
        open={showProfile}
        profile={profile}
        achievements={achievements}
        totalLevels={TSUMEGO_RAW.length}
        onClose={() => setShowProfile(false)}
        onShareReport={() => void shareReport()}
      />
      {unlockedToast && <AchievementToast achievement={unlockedToast} onClose={shiftToast} />}
      {toast && (
        <div className="fixed bottom-8 left-1/2 z-[70] -translate-x-1/2 rounded-full border-2 border-[#8c6b38] bg-[#5c4033] px-4 py-2 text-xs font-bold text-[#fcf6ea] shadow-lg">
          {toast}
        </div>
      )}
    </>
  );

  if (screen === 'home') {
    return (
      <div className="relative min-h-screen w-full">
        <StartScreen
          onStartPvP={() => startGame('PvP')}
          onStartAI={() => startGame('PvAI')}
          onOpenSGF={() => openSGF('import')}
          onOpenTsumego={() => setScreen('tsumego-hub')}
          onOpenProfile={() => setShowProfile(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenAbout={() => setShowAbout(true)}
        />
        {showOnboarding && <OnboardingOverlay onDone={() => setShowOnboarding(false)} />}
        {showAbout && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
            <div className="fade-in w-full max-w-[340px] rounded-3xl border-4 border-[#cba367] bg-[#f7e7ce] p-5 text-center shadow-2xl">
              <h2 className="text-xl font-black text-[#5c4033]">关于 CuteGo</h2>
              <p className="mt-3 text-xs leading-5 text-[#8c6b38]">治愈系围棋小应用：本地双人、本地 ONNX AI、可爱棋形、本地战绩、SGF 与死活小关卡。</p>
              <p className="mt-2 text-[11px] text-[#8c6b38]">规则、模型与视觉灵感继承自 MIT 项目 cute-go。</p>
              <button type="button" onClick={() => setShowAbout(false)} className="btn-retro mt-4 h-10 w-full rounded-xl border-[#5c4033] bg-[#8c6b38] text-sm font-black text-[#fcf6ea]">好的</button>
            </div>
          </div>
        )}
        {showSGF && <SGFModal tab={sgfTab} setTab={setSgfTab} text={sgfText} setText={setSgfText} message={sgfMessage} onImport={importSGF} onExport={exportSGF} onClose={() => setShowSGF(false)} currentSgf={generateSGF(history.map((h) => ({ currentPlayer: h.currentPlayer, lastMove: h.lastMove })), board.length, 7.5)} />}
        {modalLayer}
      </div>
    );
  }

  if (screen === 'tsumego-hub') {
    return (
      <div className="relative min-h-screen w-full">
        <TsumegoHub
          completed={profile.tsumegoCompleted}
          onSelect={(index) => {
            setTsumegoIndex(index);
            setScreen('tsumego-play');
          }}
          onClose={() => setScreen('home')}
        />
        {modalLayer}
      </div>
    );
  }

  if (screen === 'tsumego-play') {
    const current = TSUMEGO_RAW[tsumegoIndex] ?? TSUMEGO_RAW[firstNotCompletedIndex(profile.tsumegoCompleted)];
    return (
      <div className="relative min-h-screen w-full">
        <TsumegoPlay
          level={current}
          settings={settings}
          onBack={() => setScreen('tsumego-hub')}
          onNext={() => {
            const next = tsumegoIndex + 1;
            if (next < TSUMEGO_RAW.length) setTsumegoIndex(next);
          }}
          onSolved={(levelId) => {
            recordTsumegoSolved(levelId);
          }}
          onFeedback={(kind) => {
            if (kind === 'win') {
              playSfx('win');
              vibrate([20, 40, 20]);
            } else if (kind === 'wrong') {
              playSfx('error');
              vibrate(40);
            } else if (kind === 'capture') {
              playSfx('capture');
            } else {
              playSfx('move');
              vibrate(10);
            }
          }}
        />
        {modalLayer}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-[#f7e7ce] text-[#5c4033]">
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col px-4 pb-8 pt-4 sm:max-w-[560px]">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setScreen('home')} aria-label="返回首页" className="btn-retro flex h-10 w-10 items-center justify-center rounded-xl border-[#cba367] bg-[#fcf6ea] text-xl font-black text-[#5c4033]">‹</button>
          <h1 className="text-center text-[15px] font-black">{mode === 'PvP' ? '本地双人' : `AI 对战 · ${DIFF_LABEL[settings.difficulty]} · ${board.length} 路`}</h1>
          <button type="button" onClick={() => setShowSettings(true)} className="btn-retro h-8 rounded-xl border-[#cba367] bg-[#fcf6ea] px-3 text-[11px] font-black text-[#8c6b38]">设置</button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className={`rounded-2xl px-3 py-2.5 transition-colors ${blackActive ? 'bg-[#5d4037] text-[#fcf6ea]' : 'border-2 border-[#cba367] bg-[#fcf6ea] text-[#5c4033]'}`}>
            <div className="flex items-center gap-2">
              <span className="relative flex h-4 w-4 shrink-0 rounded-full border border-black bg-[#2a2a2a]">
                {blackActive && ai.isThinking && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#ffd45e] animate-ping" />}
              </span>
              <div>
                <div className="text-sm font-black leading-tight">黑子</div>
                <div className={`text-[10px] ${blackActive ? 'opacity-80' : 'text-[#8c6b38]'}`}>
                  提子 {blackCaptures} · {mode === 'PvP' ? '玩家' : userColor === 'black' ? '玩家' : 'AI'}
                </div>
              </div>
            </div>
          </div>
          <div className={`rounded-2xl px-3 py-2.5 transition-colors ${whiteActive ? 'bg-[#5d4037] text-[#fcf6ea]' : 'border-2 border-[#cba367] bg-[#fcf6ea] text-[#5c4033]'}`}>
            <div className="flex items-center justify-end gap-2 text-right">
              <div>
                <div className="text-sm font-black leading-tight">白子</div>
                <div className={`text-[10px] ${whiteActive ? 'opacity-80' : 'text-[#8c6b38]'}`}>
                  提子 {whiteCaptures} · {mode === 'PvP' ? '玩家' : userColor === 'white' ? '玩家' : 'AI'}
                </div>
              </div>
              <span className="relative flex h-4 w-4 shrink-0 rounded-full border border-[#d8cbb6] bg-[#f5f0e6]">
                {whiteActive && ai.isThinking && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#ffd45e] animate-ping" />}
              </span>
            </div>
          </div>
        </div>

        {settings.showWinRate && mode === 'PvAI' && !result && (
          <div className="mt-3">
            <div className="flex justify-between text-[11px] font-bold">
              <span>黑 {Math.round(winRate)}%</span>
              <span className="text-[#8c6b38]">白 {Math.round(100 - winRate)}%</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full border border-[#5c4033]/30 bg-[#e6d5b8]">
              <div className="h-full bg-gradient-to-r from-[#2a2a2a] to-[#5c4033] transition-all duration-700" style={{ width: `${winRate}%` }} />
            </div>
          </div>
        )}

        <div className="mt-3">
          <GameBoard
            board={board}
            lastMove={lastMove}
            settings={settings}
            disabled={Boolean(result) || ai.isThinking || (mode === 'PvAI' && currentPlayer === aiColor) || Boolean(ai.aiError)}
            territory={territoryForDisplay}
            onPlace={humanPlace}
          />
        </div>

        {ai.initStatus && !ai.isLoading && !ai.isInitializing && (
          <div className="mt-2 text-center text-[10px] text-[#8c6b38]">{ai.initStatus}</div>
        )}

        <div className="mt-3 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#cba367] bg-[#fcf6ea] px-3 py-1.5 text-xs font-bold">
            <span className={`h-3 w-3 rounded-full border ${currentPlayer === 'black' ? 'border-black bg-[#2a2a2a]' : 'border-[#d8cbb6] bg-[#f5f0e6]'}`} />
            {result ? '对局结束' : ai.isThinking ? 'AI 思考中…' : `轮到${currentPlayer === 'black' ? '黑子' : '白子'} · 第 ${history.length + 1} 手`}
          </div>
          <span className="text-[10.5px] text-[#8c6b38]">点击黑棋串 → 查看气</span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <button type="button" onClick={handleUndo} disabled={ai.isThinking || Boolean(result) || history.length === 0} className="btn-retro h-12 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033] disabled:opacity-50">撤销</button>
          <button
            type="button"
            onClick={() => setConfirm('pass')}
            disabled={Boolean(result) || ai.isThinking || (mode === 'PvAI' && currentPlayer !== userColor)}
            className="btn-retro h-12 rounded-xl border-[#b89355] bg-[#e3c086] text-xs font-black text-[#5c4033] disabled:opacity-50"
          >
            Pass
          </button>
          <button
            type="button"
            onClick={() => setConfirm('resign')}
            disabled={Boolean(result) || ai.isThinking}
            className="btn-retro h-12 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#9a4438] disabled:opacity-50"
          >
            认输
          </button>
          <button type="button" onClick={restartGame} className="btn-retro h-12 rounded-xl border-[#5c4033] bg-[#8c6b38] text-xs font-black text-[#fcf6ea]">重开</button>
        </div>

        {result && !showEnd && (
          <button type="button" onClick={() => setShowEnd(true)} className="btn-retro mt-3 h-11 rounded-xl border-[#b89355] bg-[#e3c086] text-sm font-black text-[#5c4033]">查看结果</button>
        )}

        <div className="mt-3 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs font-black">
            <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#4fc3f7] bg-[#e1f5fe]" />
            蓝色虚线 = 这块棋的气
          </div>
          <div className="mt-1 text-[11px] leading-5 text-[#8c6b38]">同色相连的棋子会融合成一整块，只长一张脸；气变少时表情会担心。</div>
        </div>
        <p className="mt-3 text-center text-[10px] text-[#8c6b38]">连续两次 Pass 进入数目结算</p>
      </div>

      {/* loading modal */}
      {(ai.isLoading || ai.isInitializing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#5c4033]/35 p-4 backdrop-blur-sm">
          <div className="fade-in w-full max-w-[320px] rounded-[26px] border-[4px] border-[#5c4033] bg-[#fcf6ea] p-5 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#e3c086] border-t-[#5c4033] animate-spin" />
            <h3 className="mt-3 text-lg font-black text-[#5c4033]">AI 引擎加载中</h3>
            <p className="mt-1 text-xs text-[#8c6b38]">首次使用 AI 对战，需要加载本地模型</p>
            <div className="mt-3 rounded-xl border border-[#cba367] bg-[#f7e7ce] px-3 py-2 text-[11px] font-bold text-[#8c6b38]">{ai.initStatus || '正在准备模型…'}</div>
            <p className="mt-3 text-[10px] text-[#8c6b38]">失败可点「重试」；本地双人不受影响</p>
          </div>
        </div>
      )}

      {ai.aiError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#5c4033]/35 p-4 backdrop-blur-sm">
          <div className="fade-in w-full max-w-[320px] rounded-[26px] border-[4px] border-[#5c4033] bg-[#fcf6ea] p-5 text-center shadow-2xl">
            <h3 className="text-lg font-black text-[#5c4033]">AI 暂时不可用</h3>
            <p className="mt-2 break-words text-xs text-[#8c6b38]">{ai.aiError}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setScreen('home')} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">返回首页</button>
              <button type="button" onClick={() => ai.retry()} className="btn-retro h-11 rounded-xl border-[#5c4033] bg-[#8c6b38] text-xs font-black text-[#fcf6ea]">重试</button>
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#5c4033]/35 p-4 backdrop-blur-sm">
          <div className="fade-in w-full max-w-[300px] rounded-3xl border-[4px] border-[#cba367] bg-[#f8eed8] p-5 text-center shadow-2xl">
            <h3 className="text-base font-black text-[#5c4033]">{confirm === 'pass' ? '确认 Pass？' : '确认认输？'}</h3>
            <p className="mt-2 text-xs leading-5 text-[#8c6b38]">
              {confirm === 'pass' ? '连续两次 Pass 将进入数目结算。' : '认输后本局立即判负并结束。'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirm(null)} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">取消</button>
              <button
                type="button"
                onClick={() => {
                  const action = confirm;
                  setConfirm(null);
                  if (action === 'pass') {
                    const color = modeRef.current === 'PvP' ? currentPlayerRef.current : settingsRef.current.userColor;
                    commitPass(color, false);
                  } else commitResign();
                }}
                className="btn-retro h-11 rounded-xl border-[#5c4033] bg-[#8c6b38] text-xs font-black text-[#fcf6ea]"
              >
                {confirm === 'pass' ? '确认 Pass' : '确认认输'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSGF && <SGFModal tab={sgfTab} setTab={setSgfTab} text={sgfText} setText={setSgfText} message={sgfMessage} onImport={importSGF} onExport={exportSGF} onClose={() => setShowSGF(false)} currentSgf={generateSGF(history.map((h) => ({ currentPlayer: h.currentPlayer, lastMove: h.lastMove })), board.length, 7.5)} />}

      <EndGameModal
        result={result ?? { winner: null, reason: 'score', score: null, moves: 0, seconds: 0 }}
        userColor={userColor}
        mode={mode}
        visible={Boolean(result) && showEnd}
        onRestart={restartGame}
        onViewBoard={() => setShowEnd(false)}
        onShare={() => void shareReport()}
      />
      {modalLayer}
    </div>
  );
};

interface SGFModalProps {
  tab: 'import' | 'export';
  setTab: (t: 'import' | 'export') => void;
  text: string;
  setText: (t: string) => void;
  message: { kind: 'ok' | 'error'; text: string } | null;
  onImport: (text: string) => void;
  onExport: () => void;
  onClose: () => void;
  currentSgf?: string;
}

const SGFModal = ({ tab, setTab, text, setText, message, onImport, onExport, onClose, currentSgf }: SGFModalProps) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
    <div className="fade-in flex max-h-[92vh] w-full max-w-[390px] flex-col overflow-hidden rounded-3xl border-4 border-[#cba367] bg-[#f7e7ce] shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" onClick={onClose} aria-label="关闭" className="btn-retro flex h-9 w-9 items-center justify-center rounded-xl border-[#cba367] bg-[#fcf6ea] text-lg font-bold text-[#5c4033]">×</button>
        <h2 className="text-base font-black text-[#5c4033]">棋谱 SGF</h2>
        <span className="w-9" />
      </div>
      <div className="custom-scrollbar flex-1 overflow-y-auto px-4 pb-4">
        <div className="mb-3 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] p-4">
          <div className="mb-3 grid grid-cols-2 rounded-xl border border-[#cba367] bg-[#d4b483] p-1">
            {(['import', 'export'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-lg py-2 text-xs font-black ${tab === t ? 'slider-block' : 'text-[#8c6b38]'}`}>
                {t === 'import' ? '导入棋谱' : '导出棋谱'}
              </button>
            ))}
          </div>

          {tab === 'import' ? (
            <>
              <div className="text-xs font-black text-[#5c4033]">选择 .sgf 文件</div>
              <label className="mt-2 flex h-24 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-[#cba367] bg-[#f7e7ce] text-center">
                <span className="text-lg font-black text-[#8c6b38]">↑</span>
                <span className="mt-1 text-[11px] font-bold text-[#5c4033]">点击选择 / 拖拽到这里</span>
                <span className="mt-1 text-[10px] text-[#8c6b38]">仅主线 SGF · 支持 9 / 13 / 15 / 19 路</span>
                <input
                  type="file"
                  accept=".sgf,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    void file.text().then((content) => {
                      setText(content);
                      onImport(content);
                    });
                  }}
                />
              </label>
              <div className="mt-3 text-xs font-black text-[#5c4033]">或粘贴 SGF 文本</div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="(;GM[1]FF[4]SZ[9]KM[7.5];B[ee];W[cc]...)"
                className="mt-2 h-28 w-full resize-none rounded-xl border border-[#cba367] bg-[#f7e7ce] p-3 text-[11px] text-[#5c4033] outline-none focus:border-[#5c4033]"
              />
              <button
                type="button"
                onClick={() => onImport(text)}
                disabled={!text.trim()}
                className="btn-retro mt-3 h-12 w-full rounded-xl border-[#5c4033] bg-[#8c6b38] text-sm font-black text-[#fcf6ea] disabled:opacity-50"
              >
                载入棋局
              </button>
              <p className="mt-2 text-center text-[10px] text-[#8c6b38]">导入失败会提示错误原因，不会覆盖当前对局</p>
            </>
          ) : (
            <>
              <div className="text-xs font-black text-[#5c4033]">当前棋谱预览</div>
              <textarea readOnly value={currentSgf ?? ''} className="mt-2 h-36 w-full resize-none rounded-xl border border-[#cba367] bg-[#f7e7ce] p-3 text-[10.5px] text-[#8c6b38] outline-none" />
              <button type="button" onClick={onExport} className="btn-retro mt-3 h-12 w-full rounded-xl border-[#5c4033] bg-[#8c6b38] text-sm font-black text-[#fcf6ea]">导出当前棋谱</button>
              <button
                type="button"
                onClick={() => {
                  if (currentSgf) {
                    void navigator.clipboard?.writeText(currentSgf).then(() => undefined);
                  }
                }}
                className="btn-retro mt-2 h-11 w-full rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]"
              >
                复制 SGF 文本
              </button>
              <p className="mt-2 text-center text-[10px] text-[#8c6b38]">导出主线棋谱，可在对局页或列表外继续使用</p>
            </>
          )}

          {message && (
            <div className={`mt-3 rounded-full border px-3 py-2 text-center text-[11px] font-bold ${message.kind === 'ok' ? 'border-[#7fa97a] bg-[#f1f5ec] text-[#5b7d57]' : 'border-[#c98a6a] bg-[#fbeee6] text-[#9a4438]'}`}>
              {message.text}
            </div>
          )}
        </div>
      </div>
    </div>
  </div>
);

export default App;
