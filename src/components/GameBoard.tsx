import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardState, GameSettings, Point, Stone } from '../types';
import { getAllGroups, getGroup, getNeighbors } from '../core/goLogic';
import { BOARD_THEMES, COL_LABELS, STONE_THEMES, starPointsFor } from '../utils/themes';
import { StoneFace, type FaceMood } from './StoneFace';

interface GameBoardProps {
  board: BoardState;
  lastMove: Point | null;
  settings: GameSettings;
  disabled: boolean;
  territory?: Float32Array | null;
  onPlace: (x: number, y: number) => void;
}

const VIEW = 620;

const SILK_OFFSETS: [number, number][] = [
  [1, 1],
  [1, -1],
  [2, 0],
  [0, 2],
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [2, -1],
  [-1, -2],
];

export const GameBoard = ({ board, lastMove, settings, disabled, territory, onPlace }: GameBoardProps) => {
  const size = board.length;
  const theme = BOARD_THEMES[settings.boardSkin];
  const stoneTheme = STONE_THEMES[settings.stoneSkin];
  const pad = settings.showCoordinates ? 46 : 34;
  const step = (VIEW - pad * 2) / (size - 1);
  const rad = step * 0.43;

  const [selected, setSelected] = useState<Point | null>(null);
  const [transform, setTransform] = useState({ scale: 1, x: 0, y: 0 });
  const touchRef = useRef({ startDist: 0, startScale: 1, lastX: 0, lastY: 0, moved: false, pinch: false });
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setTransform({ scale: 1, x: 0, y: 0 });
    setSelected(null);
    setZoomed(false);
  }, [size, settings.boardSkin]);

  useEffect(() => {
    setSelected(null);
  }, [board]);

  const groups = useMemo(() => getAllGroups(board), [board]);
  const stones = useMemo(() => {
    const arr: Stone[] = [];
    board.forEach((row) => row.forEach((s) => s && arr.push(s)));
    return arr;
  }, [board]);

  const gridPath = useMemo(() => {
    let d = '';
    for (let i = 0; i < size; i++) {
      const p = pad + i * step;
      d += `M ${p} ${pad} L ${p} ${VIEW - pad} M ${pad} ${p} L ${VIEW - pad} ${p} `;
    }
    return d;
  }, [size, pad, step]);

  const silkLines = useMemo(() => {
    const lines: { key: string; x1: number; y1: number; x2: number; y2: number; color: 'black' | 'white' }[] = [];
    const seen = new Set<string>();
    for (const s of stones) {
      for (const [dx, dy] of SILK_OFFSETS) {
        const tx = s.x + dx;
        const ty = s.y + dy;
        if (tx < 0 || tx >= size || ty < 0 || ty >= size) continue;
        const target = board[ty][tx];
        if (!target || target.color !== s.color) continue;
        const key = [s.x, s.y, tx, ty].map((n) => n).sort().join('-');
        if (seen.has(key)) continue;
        seen.add(key);
        const opColor = s.color === 'black' ? 'white' : 'black';
        if (Math.abs(dx) === 1 && Math.abs(dy) === 1) {
          const a = board[s.y][tx];
          const b = board[ty][s.x];
          if (a?.color === opColor && b?.color === opColor) continue;
        } else {
          let cut = false;
          let bridge = false;
          for (let y = Math.min(s.y, ty); y <= Math.max(s.y, ty); y++) {
            for (let x = Math.min(s.x, tx); x <= Math.max(s.x, tx); x++) {
              if ((x === s.x && y === s.y) || (x === tx && y === ty)) continue;
              const mid = board[y][x];
              if (!mid) continue;
              if (mid.color === opColor) cut = true;
              if (mid.color === s.color) bridge = true;
            }
          }
          if (cut || bridge) continue;
        }
        lines.push({
          key,
          x1: pad + s.x * step,
          y1: pad + s.y * step,
          x2: pad + tx * step,
          y2: pad + ty * step,
          color: s.color,
        });
      }
    }
    return lines;
  }, [stones, board, size, pad, step]);

  const faces = useMemo(() => {
    return groups.map((group) => {
      const count = group.stones.length;
      let cx = 0;
      let cy = 0;
      for (const s of group.stones) {
        cx += s.x;
        cy += s.y;
      }
      cx /= count;
      cy /= count;
      let rep = group.stones[0];
      let best = Infinity;
      for (const s of group.stones) {
        const d = (s.x - cx) ** 2 + (s.y - cy) ** 2;
        if (d < best) {
          best = d;
          rep = s;
        }
      }
      let lx = 0;
      let ly = 0;
      for (const p of group.libertyPoints) {
        lx += p.x;
        ly += p.y;
      }
      if (group.libertyPoints.length > 0) {
        lx /= group.libertyPoints.length;
        ly /= group.libertyPoints.length;
      }
      const dx = lx - rep.x;
      const dy = ly - rep.y;
      const dist = Math.hypot(dx, dy) || 1;
      let mood: FaceMood = 'happy';
      if (group.liberties === 1) mood = 'worried';
      else if (group.liberties <= 3) mood = 'neutral';
      return {
        key: group.stones.map((s) => s.id).join('-'),
        x: pad + rep.x * step,
        y: pad + rep.y * step,
        color: rep.color,
        mood,
        rad: rad * (count > 1 ? 1.04 : 0.94),
        lookOffset: { x: dx / dist, y: dy / dist },
        stones: count,
      };
    });
  }, [groups, pad, step, rad]);

  const faceVisible = (stoneCount: number) => {
    if (size >= 15) return stoneCount > 1;
    return true;
  };

  const qiSegments = useMemo(() => {
    if (!selected || !settings.showQi) return [];
    if (!board[selected.y]?.[selected.x]) return [];
    const group = getGroup(board, selected);
    if (!group) return [];
    const segs: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const stone of group.stones) {
      for (const n of getNeighbors(stone, size)) {
        if (!board[n.y][n.x]) {
          segs.push({
            key: `${stone.x},${stone.y}-${n.x},${n.y}`,
            x1: pad + stone.x * step,
            y1: pad + stone.y * step,
            x2: pad + n.x * step,
            y2: pad + n.y * step,
          });
        }
      }
    }
    return segs;
  }, [selected, board, settings.showQi, size, pad, step]);

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (disabled || touchRef.current.moved) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * VIEW;
    const py = ((e.clientY - rect.top) / rect.height) * VIEW;
    const gx = Math.round((px - pad) / step);
    const gy = Math.round((py - pad) / step);
    if (gx < 0 || gx >= size || gy < 0 || gy >= size) return;
    if (Math.hypot(px - (pad + gx * step), py - (pad + gy * step)) > step * 0.56) return;
    if (board[gy][gx]) {
      if (settings.showQi) setSelected((prev) => (prev && prev.x === gx && prev.y === gy ? null : { x: gx, y: gy }));
      return;
    }
    setSelected(null);
    onPlace(gx, gy);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (size < 13 && !e.ctrlKey) return;
    e.preventDefault();
    const next = Math.min(3, Math.max(1, transform.scale + (e.deltaY < 0 ? 0.15 : -0.15)));
    setTransform((prev) => ({ ...prev, scale: next }));
    setZoomed(next > 1.05);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchRef.current.moved = false;
    if (e.touches.length === 2) {
      touchRef.current.pinch = true;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchRef.current.startDist = Math.hypot(dx, dy);
      touchRef.current.startScale = transform.scale;
    } else if (e.touches.length === 1) {
      touchRef.current.pinch = false;
      touchRef.current.lastX = e.touches[0].clientX;
      touchRef.current.lastY = e.touches[0].clientY;
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      touchRef.current.pinch = true;
      touchRef.current.moved = true;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (touchRef.current.startDist > 0) {
        const factor = dist / touchRef.current.startDist;
        const next = Math.min(3, Math.max(1, touchRef.current.startScale * factor));
        setTransform((prev) => ({ ...prev, scale: next }));
        setZoomed(next > 1.05);
      }
      return;
    }
    if (e.touches.length === 1 && transform.scale > 1.05) {
      const t = e.touches[0];
      const dx = t.clientX - touchRef.current.lastX;
      const dy = t.clientY - touchRef.current.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 2) touchRef.current.moved = true;
      touchRef.current.lastX = t.clientX;
      touchRef.current.lastY = t.clientY;
      setTransform((prev) => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
    }
  };

  const onTouchEnd = () => {
    touchRef.current.pinch = false;
    setTimeout(() => {
      touchRef.current.moved = false;
    }, 120);
  };

  return (
    <div
      className="relative mx-auto w-full max-w-[620px] select-none"
      style={{ aspectRatio: '1 / 1' }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div
        className="h-full w-full transition-transform duration-75 ease-linear"
        style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}
      >
        <svg
          viewBox={`0 0 ${VIEW} ${VIEW}`}
          className="h-full w-full touch-none rounded-[20px] shadow-xl"
          style={{ border: `4px solid ${theme.borderColor}`, background: theme.background }}
          onClick={handleClick}
          onWheel={onWheel}
          role="img"
          aria-label="围棋棋盘"
        >
          <defs>
            <radialGradient id="go-black" cx="32%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#4d4d4d" />
              <stop offset="100%" stopColor={stoneTheme.blackColor} />
            </radialGradient>
            <radialGradient id="go-white" cx="34%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor={stoneTheme.whiteColor} />
            </radialGradient>
            <filter id="go-stone-shadow" x="-30%" y="-30%" width="170%" height="170%">
              <feDropShadow dx="1.5" dy="2.5" stdDeviation="1.8" floodColor="#5c4033" floodOpacity={settings.stoneSkin === 'skeuomorphic' ? 0.45 : 0.28} />
            </filter>
          </defs>

          <rect x="0" y="0" width={VIEW} height={VIEW} fill={theme.background} />
          <path d={gridPath} stroke={theme.lineColor} strokeWidth={size >= 19 ? 1.1 : 1.9} opacity={0.86} fill="none" />

          {starPointsFor(size).map(([sx, sy]) => (
            <circle key={`${sx}-${sy}`} cx={pad + sx * step} cy={pad + sy * step} r={Math.max(2, rad * 0.18)} fill={theme.starPointColor} />
          ))}

          {settings.showCoordinates &&
            Array.from({ length: size }).map((_, i) => {
              const p = pad + i * step;
              const fs = size >= 19 ? 10 : 13;
              return (
                <g key={i} fill={theme.labelColor} fontSize={fs} fontWeight={700} opacity={0.82}>
                  <text x={p} y={pad - 14} textAnchor="middle">{COL_LABELS[i]}</text>
                  <text x={pad - 16} y={p + 4} textAnchor="end">{size - i}</text>
                </g>
              );
            })}

          {settings.showTerritory && territory && territory.length >= size * size && (
            <g style={{ pointerEvents: 'none' }}>
              {Array.from(territory).map((val, idx) => {
                if (Math.abs(val) < 0.1) return null;
                const x = idx % size;
                const y = Math.floor(idx / size);
                if (board[y][x]) return null;
                return (
                  <rect
                    key={idx}
                    x={pad + x * step - step * 0.23}
                    y={pad + y * step - step * 0.23}
                    width={step * 0.46}
                    height={step * 0.46}
                    rx={2}
                    fill={val > 0 ? '#2a2a2a' : '#f5f0e6'}
                    opacity={Math.min(Math.abs(val) * 0.7, 0.75)}
                  />
                );
              })}
            </g>
          )}

          {silkLines.map((l) => (
            <line
              key={l.key}
              className="silk-line"
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke={l.color === 'black' ? '#2a2a2a' : '#f5f0e6'}
              strokeWidth={Math.max(2, rad * 0.5)}
              strokeLinecap="round"
              opacity={l.color === 'black' ? 0.24 : 0.6}
              style={{ pointerEvents: 'none' }}
            />
          ))}

          {qiSegments.map((seg) => (
            <g key={seg.key} style={{ pointerEvents: 'none' }}>
              <line
                className="qi-flow-line"
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="#4fc3f7"
                strokeWidth={Math.max(2.2, rad * 0.16)}
                strokeDasharray="8 7"
                strokeLinecap="round"
                opacity={0.9}
              />
              <circle cx={seg.x2} cy={seg.y2} r={Math.max(4, rad * 0.26)} fill="#e1f5fe" stroke="#4fc3f7" strokeWidth={1.4} />
            </g>
          ))}

          {stones.map((stone) => {
            const cx = pad + stone.x * step;
            const cy = pad + stone.y * step;
            const isBlack = stone.color === 'black';
            return (
              <g key={stone.id} filter="url(#go-stone-shadow)">
                <circle
                  className="stone-enter"
                  cx={cx}
                  cy={cy}
                  r={rad}
                  fill={isBlack ? 'url(#go-black)' : 'url(#go-white)'}
                  stroke={isBlack ? stoneTheme.blackBorder : stoneTheme.whiteBorder}
                  strokeWidth={0.8}
                />
                {settings.stoneSkin === 'classic' && (
                  <ellipse cx={cx - rad * 0.3} cy={cy - rad * 0.36} rx={rad * 0.3} ry={rad * 0.16} fill="#ffffff" opacity={isBlack ? 0.2 : 0.65} />
                )}
              </g>
            );
          })}

          {faces.map((face) => (faceVisible(face.stones) ? (
            <StoneFace
              key={face.key}
              cx={face.x}
              cy={face.y}
              r={face.rad}
              color={face.color}
              mood={face.mood}
              lookOffset={face.lookOffset}
            />
          ) : null))}

          {lastMove && board[lastMove.y]?.[lastMove.x] && (
            <circle
              cx={pad + lastMove.x * step + rad * 0.46}
              cy={pad + lastMove.y * step - rad * 0.8}
              r={Math.max(4, rad * 0.28)}
              fill="#e2564b"
              stroke="#fcf6ea"
              strokeWidth={1.2}
              style={{ pointerEvents: 'none' }}
            />
          )}
        </svg>
      </div>

      {zoomed && (
        <button
          type="button"
          onClick={() => {
            setTransform({ scale: 1, x: 0, y: 0 });
            setZoomed(false);
          }}
          className="btn-retro absolute bottom-2 right-2 z-20 h-9 rounded-xl border-[#cba367] bg-[#fcf6ea] px-3 text-[11px] font-black text-[#5c4033]"
        >
          重置缩放
        </button>
      )}
    </div>
  );
};
