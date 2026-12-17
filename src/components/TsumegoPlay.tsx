import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardState, GameSettings, Point } from '../types';
import { attemptMove, createBoard } from '../core/goLogic';
import { parseTsumego } from '../core/sgf';
import type { RawTsumegoLevel } from '../data/tsumego';
import { TSUMEGO_RAW } from '../data/tsumego';
import { COL_LABELS } from '../utils/themes';
import { GameBoard } from './GameBoard';

interface TsumegoPlayProps {
  level: RawTsumegoLevel;
  settings: GameSettings;
  onBack: () => void;
  onNext?: () => void;
  onSolved: (levelId: string) => void;
  onFeedback: (kind: 'ok' | 'wrong' | 'win' | 'capture') => void;
}

export const TsumegoPlay = ({ level, settings, onBack, onNext, onSolved, onFeedback }: TsumegoPlayProps) => {
  const solution = useMemo(() => parseTsumego(level.sgf), [level.sgf]);
  const [board, setBoard] = useState<BoardState>(() => (solution ? solution.board.map((r) => [...r]) : createBoard(9)));
  const [moveIndex, setMoveIndex] = useState(0);
  const [lastMove, setLastMove] = useState<Point | null>(null);
  const [solved, setSolved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solvedRef = useRef(false);

  const userColor = solution?.toPlay ?? 'white';
  const totalMoves = solution?.moves.length ?? 0;
  const levelIndex = TSUMEGO_RAW.findIndex((l) => l.id === level.id);
  const levelNo = levelIndex === -1 ? 1 : levelIndex + 1;

  useEffect(() => {
    setBoard(solution ? solution.board.map((r) => [...r]) : createBoard(9));
    setMoveIndex(0);
    setLastMove(null);
    setSolved(false);
    setError(null);
    setHint(null);
    setAttempts(0);
    setBusy(false);
    solvedRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
  }, [solution, level.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const notifySolved = () => {
    if (solvedRef.current) return;
    solvedRef.current = true;
    setSolved(true);
    onSolved(level.id);
    onFeedback('win');
  };

  const autoPlayOpponent = (currentBoard: BoardState, startIndex: number) => {
    if (!solution) return;
    if (startIndex >= totalMoves) {
      notifySolved();
      return;
    }
    const nextMove = solution.moves[startIndex];
    if (nextMove.color === userColor) {
      setBusy(false);
      return;
    }
    setBusy(true);
    timerRef.current = setTimeout(() => {
      const res = attemptMove(currentBoard, nextMove.x, nextMove.y, nextMove.color);
      const nextBoard = res ? res.newBoard : currentBoard;
      setBoard(nextBoard);
      setLastMove({ x: nextMove.x, y: nextMove.y });
      const nextIdx = startIndex + 1;
      setMoveIndex(nextIdx);
      onFeedback('ok');
      if (nextIdx >= totalMoves) {
        setBusy(false);
        notifySolved();
      } else if (solution.moves[nextIdx].color === userColor) {
        setBusy(false);
      } else {
        autoPlayOpponent(nextBoard, nextIdx);
      }
    }, 220);
  };

  const handlePlace = (x: number, y: number) => {
    if (!solution || solved || busy) return;
    const expected = solution.moves[moveIndex];
    if (!expected || expected.x !== x || expected.y !== y) {
      setAttempts((a) => a + 1);
      setError('这一步不对哦，再想想～');
      onFeedback('wrong');
      return;
    }
    const res = attemptMove(board, x, y, expected.color);
    if (!res) {
      setAttempts((a) => a + 1);
      setError('这里暂时不能落子');
      onFeedback('wrong');
      return;
    }
    setError(null);
    setHint(null);
    const nextBoard = res.newBoard;
    setBoard(nextBoard);
    setLastMove({ x, y });
    const nextIdx = moveIndex + 1;
    setMoveIndex(nextIdx);
    onFeedback(res.captured > 0 ? 'capture' : 'ok');
    if (nextIdx >= totalMoves) {
      notifySolved();
    } else {
      autoPlayOpponent(nextBoard, nextIdx);
    }
  };

  const retry = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setBoard(solution ? solution.board.map((r) => [...r]) : createBoard(9));
    setMoveIndex(0);
    setLastMove(null);
    setSolved(false);
    setError(null);
    setHint(null);
    setBusy(false);
    solvedRef.current = false;
  };

  const showHint = () => {
    if (!solution || solved) return;
    const expected = solution.moves[moveIndex];
    if (!expected) return;
    const coord = `${COL_LABELS[expected.x]} ${solution.size - expected.y}`;
    setHint(`试试 ${coord}：${expected.color === 'white' ? '白棋' : '黑棋'}落在这里。`);
  };

  const nextRaw = levelIndex >= 0 ? TSUMEGO_RAW[levelIndex + 1] : undefined;

  if (!solution) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7e7ce] p-6 text-center text-sm font-bold text-[#5c4033]">
        <div>
          <p>本题解析失败</p>
          <button type="button" onClick={onBack} className="btn-retro mt-4 h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] px-4">返回列表</button>
        </div>
      </div>
    );
  }

  const turnLabel = solution.moves[moveIndex]?.color ?? userColor;
  const feedbackColor = error ? 'text-[#b5533c]' : 'text-[#8c6b38]';

  return (
    <div className="relative min-h-screen w-full bg-[#f7e7ce] text-[#5c4033]">
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col px-4 pb-8 pt-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onBack} aria-label="返回列表" className="btn-retro flex h-10 w-10 items-center justify-center rounded-xl border-[#cba367] bg-[#fcf6ea] text-xl font-black text-[#5c4033]">‹</button>
          <h1 className="text-[15px] font-black">第 {levelNo} 关 · {solution.size} 路</h1>
          <button type="button" onClick={showHint} className="btn-retro h-8 rounded-xl border-[#cba367] bg-[#fcf6ea] px-3 text-[11px] font-black text-[#8c6b38]">提示</button>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#5d4037] px-4 py-3 text-[#fcf6ea]">
          <span className={`h-4 w-4 rounded-full border ${userColor === 'black' ? 'border-black bg-[#2a2a2a]' : 'border-[#d8cbb6] bg-[#f5f0e6]'}`} />
          <div>
            <div className="text-sm font-black">{userColor === 'white' ? '白先' : '黑先'} · 找出唯一要点</div>
            <div className="text-[10.5px] opacity-75">点击空交叉点落子，走错可重试</div>
          </div>
        </div>

        <div className="mt-3">
          <GameBoard
            board={board}
            lastMove={lastMove}
            settings={{ ...settings, showCoordinates: false, showTerritory: false }}
            disabled={solved || busy}
            onPlace={handlePlace}
          />
        </div>

        <div className="mt-3 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#cba367] bg-[#fcf6ea] px-3 py-1.5 text-xs font-bold">
            <span className={`h-3 w-3 rounded-full border ${turnLabel === 'black' ? 'border-black bg-[#2a2a2a]' : 'border-[#d8cbb6] bg-[#f5f0e6]'}`} />
            {solved ? '通关成功！' : busy ? '对手应手中…' : `轮到${turnLabel === 'black' ? '黑棋' : '白棋'} · 已尝试 ${attempts} 次`}
          </div>
          <span className="text-[10.5px] text-[#8c6b38]">进度已保存</span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2.5">
          <button type="button" onClick={retry} className="btn-retro h-12 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">重试</button>
          <button type="button" onClick={showHint} className="btn-retro h-12 rounded-xl border-[#b89355] bg-[#e3c086] text-xs font-black text-[#5c4033]">提示</button>
          <button type="button" onClick={onBack} className="btn-retro h-12 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">返回列表</button>
        </div>

        <div className={`mt-3 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] px-4 py-3 ${feedbackColor}`}>
          <div className="text-xs font-black text-[#5c4033]">{solved ? '通关成功' : '题面提示'}</div>
          <div className="mt-1 text-[11px] leading-5">
            {error ? error : hint ? hint : solved ? `完成第 ${levelNo} 关！可以继续下一关。` : '白棋需要做活：找到唯一的要点。走对后对手会自动应手，继续应对直到成功；走错不会扣次数，可重试或看提示。'}
          </div>
          {solved && (
            <div className="mt-3 flex gap-2">
              {nextRaw ? (
                <button type="button" onClick={onNext} className="btn-retro h-11 flex-1 rounded-xl border-[#5c4033] bg-[#8c6b38] text-xs font-black text-[#fcf6ea]">下一关</button>
              ) : (
                <button type="button" onClick={onBack} className="btn-retro h-11 flex-1 rounded-xl border-[#5c4033] bg-[#8c6b38] text-xs font-black text-[#fcf6ea]">返回列表</button>
              )}
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-[10px] text-[#8c6b38]">通关后解锁下一关，并计入成就「死活初通」</p>
      </div>
    </div>
  );
};
