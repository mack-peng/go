export type Player = 'black' | 'white';
export type BoardSize = 9 | 13 | 15 | 19;
export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type GameMode = 'PvP' | 'PvAI';
export type BoardThemeId = 'wood' | 'realistic_wood';
export type StoneThemeId = 'classic' | 'skeuomorphic';

export interface Point {
  x: number;
  y: number;
}

export interface Stone {
  color: Player;
  id: string;
  x: number;
  y: number;
}

export type BoardState = (Stone | null)[][];

export interface Group {
  stones: Stone[];
  liberties: number;
  libertyPoints: Point[];
}

export interface GameSettings {
  boardSize: BoardSize;
  difficulty: Difficulty;
  userColor: Player;
  boardSkin: BoardThemeId;
  stoneSkin: StoneThemeId;
  showCoordinates: boolean;
  showQi: boolean;
  showTerritory: boolean;
  showWinRate: boolean;
  volume: number;
  muted: boolean;
  bgmEnabled: boolean;
  haptics: boolean;
}

export interface HistoryItem {
  board: BoardState;
  currentPlayer: Player;
  lastMove: Point | null;
  blackCaptures: number;
  whiteCaptures: number;
  consecutivePasses: number;
}

export interface GameResult {
  winner: Player | null;
  reason: 'resign' | 'score';
  score: { black: number; white: number } | null;
  moves: number;
  seconds: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  glyph: string;
}

export interface ProfileData {
  games: number;
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
  unlocked: string[];
  tsumegoCompleted: string[];
  lastReport: string | null;
}

export type Sign = -1 | 0 | 1;
