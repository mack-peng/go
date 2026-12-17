import type { Player } from '../types';

export type FaceMood = 'happy' | 'neutral' | 'worried' | 'dead';

interface StoneFaceProps {
  cx: number;
  cy: number;
  r: number;
  color: Player;
  mood?: FaceMood;
  lookOffset?: { x: number; y: number };
}

export const StoneFace = ({ cx, cy, r, color, mood = 'happy', lookOffset }: StoneFaceProps) => {
  const faceColor = color === 'black' ? '#fcf6ea' : '#3d2b1f';
  const s = (r * 0.92) / 24;
  const xShift = (lookOffset?.x ?? 0) * 1.4;
  const yShift = (lookOffset?.y ?? 0) * 1.2;

  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`} style={{ pointerEvents: 'none' }}>
      {mood === 'dead' ? (
        <g stroke={faceColor} strokeWidth={2.4} strokeLinecap="round">
          <path d="M-8,-3 L-3,3 M-3,-3 L-8,3" />
          <path d="M3,-3 L8,3 M8,-3 L3,3" />
          <path d="M-4,8 Q0,6 4,8" fill="none" strokeWidth={2} />
        </g>
      ) : (
        <>
          <circle cx={-6 + xShift} cy={-1 + yShift} r={2.4} fill={faceColor} />
          <circle cx={6 + xShift} cy={-1 + yShift} r={2.4} fill={faceColor} />
          {mood === 'happy' && (
            <path d="M-5,5 Q-2.5,8 0,5 Q2.5,8 5,5" fill="none" stroke={faceColor} strokeWidth={2.4} strokeLinecap="round" />
          )}
          {mood === 'neutral' && (
            <path d="M-4,7 L4,7" fill="none" stroke={faceColor} strokeWidth={2.4} strokeLinecap="round" />
          )}
          {mood === 'worried' && (
            <path d="M-5,8 Q-2.5,5 0,8 Q2.5,11 5,8" fill="none" stroke={faceColor} strokeWidth={2.2} strokeLinecap="round" />
          )}
        </>
      )}
    </g>
  );
};
