import { useCallback, useRef, useState } from 'react';
import type { AchievementDef, Difficulty, GameMode, Player, ProfileData } from '../types';

const STORAGE_KEY = 'cute-go:profile';

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-game', name: '初出茅庐', description: '完成第一局', glyph: '★' },
  { id: 'first-win', name: '首尝胜果', description: '首次获胜', glyph: '♥' },
  { id: 'tengen', name: '天元开局', description: '首手落在天元', glyph: '◎' },
  { id: 'big-eater', name: '大胃王', description: '单局提子 ≥ 20', glyph: '♛' },
  { id: 'half-point', name: '半目险胜', description: '0.5 目差距取胜', glyph: '✦' },
  { id: 'tsumego-3', name: '死活初通', description: '完成 3 道死活题', glyph: '♞' },
];

const EMPTY_PROFILE: ProfileData = {
  games: 0,
  wins: 0,
  losses: 0,
  currentStreak: 0,
  bestStreak: 0,
  unlocked: [],
  tsumegoCompleted: [],
  lastReport: null,
};

const loadProfile = (): ProfileData => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROFILE;
    const p = JSON.parse(raw) as Partial<ProfileData>;
    return {
      games: Number(p.games) || 0,
      wins: Number(p.wins) || 0,
      losses: Number(p.losses) || 0,
      currentStreak: Number(p.currentStreak) || 0,
      bestStreak: Number(p.bestStreak) || 0,
      unlocked: Array.isArray(p.unlocked) ? p.unlocked.filter((x) => typeof x === 'string') : [],
      tsumegoCompleted: Array.isArray(p.tsumegoCompleted)
        ? p.tsumegoCompleted.filter((x) => typeof x === 'string')
        : [],
      lastReport: typeof p.lastReport === 'string' ? p.lastReport : null,
    };
  } catch {
    return EMPTY_PROFILE;
  }
};

const saveProfile = (profile: ProfileData) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
};

export interface RecordGoGameInput {
  mode: GameMode;
  difficulty: Difficulty;
  userColor: Player;
  boardSize: number;
  winner: Player | null;
  reason: 'resign' | 'score';
  score: { black: number; white: number } | null;
  moves: number;
  seconds: number;
  firstMoveCenter: boolean;
  maxCapturesByUser: number;
}

const fmtDuration = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const buildGoReportText = (input: RecordGoGameInput): string => {
  const modeText = input.mode === 'PvP' ? '本地双人' : `AI 对战（${input.difficulty}）`;
  const resultText = input.winner === null ? '平局' : input.winner === 'black' ? '黑方胜' : '白方胜';
  const scoreText = input.score ? `${input.score.black} : ${input.score.white} 目` : input.reason === 'resign' ? '认输' : '结束';
  return `CuteGo · ${input.boardSize} 路 · ${modeText} · ${resultText} · ${scoreText} · ${input.moves} 手 · 用时 ${fmtDuration(input.seconds)}`;
};

export const useLocalProfile = () => {
  const [profile, setProfile] = useState<ProfileData>(loadProfile);
  const [unlockedQueue, setUnlockedQueue] = useState<AchievementDef[]>([]);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const unlockIn = (next: ProfileData, id: string, out: AchievementDef[]) => {
    if (next.unlocked.includes(id)) return;
    next.unlocked = [...next.unlocked, id];
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) out.push(def);
  };

  const recordGame = useCallback((input: RecordGoGameInput) => {
    const prev = profileRef.current;
    const newly: AchievementDef[] = [];
    const isPvP = input.mode === 'PvP';
    const userWon = isPvP ? input.winner !== null : input.winner === input.userColor;
    const userLost = !isPvP && input.winner !== null && input.winner !== input.userColor;
    const next: ProfileData = {
      ...prev,
      games: prev.games + 1,
      wins: prev.wins + (isPvP ? (input.winner ? 1 : 0) : userWon ? 1 : 0),
      losses: prev.losses + (userLost ? 1 : 0),
      currentStreak: userWon ? prev.currentStreak + 1 : 0,
      bestStreak: Math.max(prev.bestStreak, userWon ? prev.currentStreak + 1 : prev.bestStreak),
      lastReport: buildGoReportText(input),
    };
    if (next.games >= 1) unlockIn(next, 'first-game', newly);
    if (userWon) unlockIn(next, 'first-win', newly);
    if (input.firstMoveCenter) unlockIn(next, 'tengen', newly);
    if (input.maxCapturesByUser >= 20) unlockIn(next, 'big-eater', newly);
    if (userWon && input.score) {
      const diff = Math.abs(input.score.black - input.score.white);
      if (diff === 0.5) unlockIn(next, 'half-point', newly);
    }
    saveProfile(next);
    profileRef.current = next;
    setProfile(next);
    if (newly.length > 0) setUnlockedQueue((q) => [...q, ...newly]);
  }, []);

  const recordTsumegoSolved = useCallback((levelId: string) => {
    const prev = profileRef.current;
    if (prev.tsumegoCompleted.includes(levelId)) return;
    const newly: AchievementDef[] = [];
    const next: ProfileData = { ...prev, tsumegoCompleted: [...prev.tsumegoCompleted, levelId] };
    if (next.tsumegoCompleted.length >= 3) unlockIn(next, 'tsumego-3', newly);
    saveProfile(next);
    profileRef.current = next;
    setProfile(next);
    if (newly.length > 0) setUnlockedQueue((q) => [...q, ...newly]);
  }, []);

  const shiftToast = useCallback(() => setUnlockedQueue((q) => q.slice(1)), []);

  return {
    profile,
    recordGame,
    recordTsumegoSolved,
    unlockedToast: unlockedQueue[0] ?? null,
    shiftToast,
    achievements: ACHIEVEMENTS,
  };
};

export const formatSeconds = fmtDuration;
