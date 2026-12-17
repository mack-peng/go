import type { BoardThemeId, StoneThemeId } from '../types';

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  background: string;
  lineColor: string;
  labelColor: string;
  starPointColor: string;
  borderColor: string;
}

export interface StoneTheme {
  id: StoneThemeId;
  name: string;
  blackColor: string;
  whiteColor: string;
  blackBorder: string;
  whiteBorder: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardTheme> = {
  wood: {
    id: 'wood',
    name: '经典原木',
    background: '#e3c086',
    lineColor: '#5c4033',
    labelColor: '#5c4033',
    starPointColor: '#5c4033',
    borderColor: '#cba367',
  },
  realistic_wood: {
    id: 'realistic_wood',
    name: '真实榧木',
    background: 'linear-gradient(135deg, #dcb679 0%, #e4c38a 45%, #d6a968 100%)',
    lineColor: '#2d1b0e',
    labelColor: '#2d1b0e',
    starPointColor: '#2d1b0e',
    borderColor: '#b89355',
  },
};

export const STONE_THEMES: Record<StoneThemeId, StoneTheme> = {
  classic: {
    id: 'classic',
    name: '经典果冻',
    blackColor: '#2a2a2a',
    whiteColor: '#f5f0e6',
    blackBorder: '#111111',
    whiteBorder: '#d8cbb6',
  },
  skeuomorphic: {
    id: 'skeuomorphic',
    name: '新拟物',
    blackColor: '#2d2d30',
    whiteColor: '#f5f5f2',
    blackBorder: '#000000',
    whiteBorder: '#d0d0d0',
  },
};

export const starPointsFor = (size: number): [number, number][] => {
  if (size === 9) {
    return [
      [2, 2],
      [2, 6],
      [4, 4],
      [6, 2],
      [6, 6],
    ];
  }
  if (size === 13) {
    return [
      [3, 3],
      [3, 9],
      [6, 6],
      [9, 3],
      [9, 9],
    ];
  }
  if (size === 15) {
    return [
      [3, 3],
      [3, 11],
      [7, 7],
      [11, 3],
      [11, 11],
    ];
  }
  return [
    [3, 3],
    [3, 9],
    [3, 15],
    [9, 3],
    [9, 9],
    [9, 15],
    [15, 3],
    [15, 9],
    [15, 15],
  ];
};

export const COL_LABELS = 'ABCDEFGHJKLMNOPQRST';
