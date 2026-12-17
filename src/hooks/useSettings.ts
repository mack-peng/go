import { useCallback, useEffect, useState } from 'react';
import type { BoardSize, GameSettings, Player } from '../types';

const STORAGE_KEY = 'cute-go:settings';
const SIZES: BoardSize[] = [9, 13, 15, 19];

export const DEFAULT_SETTINGS: GameSettings = {
  boardSize: 9,
  difficulty: 'Easy',
  userColor: 'black',
  boardSkin: 'wood',
  stoneSkin: 'classic',
  showCoordinates: false,
  showQi: true,
  showTerritory: false,
  showWinRate: true,
  volume: 0.4,
  muted: false,
  bgmEnabled: false,
  haptics: true,
};

const loadSettings = (): GameSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<GameSettings>;
    const boardSize = SIZES.includes(p.boardSize as BoardSize) ? (p.boardSize as BoardSize) : 9;
    const difficulty = p.difficulty === 'Medium' || p.difficulty === 'Hard' ? p.difficulty : 'Easy';
    const userColor: Player = p.userColor === 'white' ? 'white' : 'black';
    const boardSkin = p.boardSkin === 'realistic_wood' ? 'realistic_wood' : 'wood';
    const stoneSkin = p.stoneSkin === 'skeuomorphic' ? 'skeuomorphic' : 'classic';
    return {
      boardSize,
      difficulty,
      userColor,
      boardSkin,
      stoneSkin,
      showCoordinates: Boolean(p.showCoordinates),
      showQi: p.showQi !== false,
      showTerritory: Boolean(p.showTerritory),
      showWinRate: p.showWinRate !== false,
      volume: typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : 0.4,
      muted: Boolean(p.muted),
      bgmEnabled: Boolean(p.bgmEnabled),
      haptics: p.haptics !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const useSettings = () => {
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);
  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);
  return { settings, updateSettings };
};
