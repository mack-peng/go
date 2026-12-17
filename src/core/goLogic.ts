import type { BoardState, Group, Player, Point } from '../types';

export const BOARD_SIZES = [9, 13, 15, 19] as const;

export const createBoard = (size: number): BoardState =>
  Array.from({ length: size }, () => Array.from({ length: size }, () => null));

export const getNeighbors = (point: Point, size: number): Point[] => {
  const res: Point[] = [];
  if (point.x > 0) res.push({ x: point.x - 1, y: point.y });
  if (point.x < size - 1) res.push({ x: point.x + 1, y: point.y });
  if (point.y > 0) res.push({ x: point.x, y: point.y - 1 });
  if (point.y < size - 1) res.push({ x: point.x, y: point.y + 1 });
  return res;
};

export const getGroup = (board: BoardState, start: Point): Group | null => {
  const size = board.length;
  const stone = board[start.y]?.[start.x];
  if (!stone) return null;
  const color = stone.color;
  const group: Group['stones'] = [];
  const visited = new Set<number>();
  const queue: Point[] = [start];
  let head = 0;
  const liberties = new Set<number>();
  visited.add(start.y * size + start.x);

  while (head < queue.length) {
    const cur = queue[head++];
    const curStone = board[cur.y][cur.x];
    if (curStone) group.push(curStone);
    for (const n of getNeighbors(cur, size)) {
      const idx = n.y * size + n.x;
      const neighbor = board[n.y][n.x];
      if (!neighbor) liberties.add(idx);
      else if (neighbor.color === color && !visited.has(idx)) {
        visited.add(idx);
        queue.push(n);
      }
    }
  }
  return {
    stones: group,
    liberties: liberties.size,
    libertyPoints: Array.from(liberties).map((idx) => ({ x: idx % size, y: Math.floor(idx / size) })),
  };
};

export const getAllGroups = (board: BoardState): Group[] => {
  const size = board.length;
  const visited = new Set<number>();
  const groups: Group[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      if (board[y][x] && !visited.has(idx)) {
        const group = getGroup(board, { x, y });
        if (group) {
          group.stones.forEach((s) => visited.add(s.y * size + s.x));
          groups.push(group);
        }
      }
    }
  }
  return groups;
};

export const getBoardHash = (board: BoardState): string => {
  let str = '';
  for (let y = 0; y < board.length; y++) {
    for (let x = 0; x < board.length; x++) {
      const s = board[y][x];
      str += s ? (s.color === 'black' ? 'B' : 'W') : '.';
    }
  }
  return str;
};

export const attemptMove = (
  board: BoardState,
  x: number,
  y: number,
  player: Player,
  previousBoardStateHash: string | null = null
): { newBoard: BoardState; captured: number } | null => {
  const size = board.length;
  if (x < 0 || y < 0 || x >= size || y >= size) return null;
  if (board[y][x] !== null) return null;

  const safeBoard = board.map((row) => [...row]);
  safeBoard[y][x] = { color: player, id: `${player}-${Date.now()}-${x}-${y}`, x, y };

  let captured = 0;
  const opponent: Player = player === 'black' ? 'white' : 'black';
  for (const n of getNeighbors({ x, y }, size)) {
    const stone = safeBoard[n.y][n.x];
    if (stone && stone.color === opponent) {
      const group = getGroup(safeBoard, n);
      if (group && group.liberties === 0) {
        for (const s of group.stones) {
          safeBoard[s.y][s.x] = null;
          captured++;
        }
      }
    }
  }

  const myGroup = getGroup(safeBoard, { x, y });
  if (myGroup && myGroup.liberties === 0 && captured === 0) return null;
  if (previousBoardStateHash && getBoardHash(safeBoard) === previousBoardStateHash) return null;
  return { newBoard: safeBoard, captured };
};

export const calculateScore = (
  board: BoardState,
  ownership?: Float32Array | null,
  komi = 7.5
): { black: number; white: number } => {
  let b = board;
  if (ownership && ownership.length > 0) b = cleanBoardWithTerritory(board, ownership);
  const size = b.length;
  let black = 0;
  let white = 0;
  const visited = new Set<number>();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      if (visited.has(idx)) continue;
      const stone = b[y][x];
      if (stone) {
        if (stone.color === 'black') black++;
        else white++;
        visited.add(idx);
        continue;
      }
      const region: Point[] = [];
      const queue: Point[] = [{ x, y }];
      visited.add(idx);
      let touchesBlack = false;
      let touchesWhite = false;
      let head = 0;
      while (head < queue.length) {
        const p = queue[head++];
        region.push(p);
        for (const n of getNeighbors(p, size)) {
          const nIdx = n.y * size + n.x;
          const nStone = b[n.y][n.x];
          if (nStone) {
            if (nStone.color === 'black') touchesBlack = true;
            if (nStone.color === 'white') touchesWhite = true;
          } else if (!visited.has(nIdx)) {
            visited.add(nIdx);
            queue.push(n);
          }
        }
      }
      if (touchesBlack && !touchesWhite) black += region.length;
      if (touchesWhite && !touchesBlack) white += region.length;
    }
  }
  white += komi;
  return { black, white };
};

export const cleanBoardWithTerritory = (board: BoardState, territory: Float32Array): BoardState => {
  const size = board.length;
  const next = board.map((row) => row.map((s) => (s ? { ...s } : null)));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const owner = territory[y * size + x];
      const stone = next[y][x];
      if (!stone) continue;
      if (stone.color === 'black' && owner < -0.5) next[y][x] = null;
      else if (stone.color === 'white' && owner > 0.5) next[y][x] = null;
    }
  }
  return next;
};

export const calculateModelScore = (
  board: BoardState,
  ownership: Float32Array | null,
  komi = 7.5
): { black: number; white: number } => {
  if (!ownership || ownership.length === 0) return calculateScore(board, undefined, komi);
  const cleaned = cleanBoardWithTerritory(board, ownership);
  const size = cleaned.length;
  let black = 0;
  let white = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const stone = cleaned[y][x];
      if (stone) {
        if (stone.color === 'black') black++;
        else white++;
        continue;
      }
      const owner = ownership[y * size + x] ?? 0;
      if (owner > 0.3) black++;
      else if (owner < -0.3) white++;
    }
  }
  white += komi;
  return { black, white };
};

export const calculateTerritory = (board: BoardState): { black: Point[]; white: Point[] } => {
  const size = board.length;
  const territory = { black: [] as Point[], white: [] as Point[] };
  const visited = new Set<number>();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const startIdx = y * size + x;
      if (board[y][x] || visited.has(startIdx)) continue;
      const region: Point[] = [];
      let touchesBlack = false;
      let touchesWhite = false;
      const stack: Point[] = [{ x, y }];
      visited.add(startIdx);
      while (stack.length) {
        const p = stack.pop()!;
        region.push(p);
        for (const n of getNeighbors(p, size)) {
          const stone = board[n.y][n.x];
          if (stone) {
            if (stone.color === 'black') touchesBlack = true;
            if (stone.color === 'white') touchesWhite = true;
          } else {
            const nIdx = n.y * size + n.x;
            if (!visited.has(nIdx)) {
              visited.add(nIdx);
              stack.push(n);
            }
          }
        }
      }
      if (touchesBlack && !touchesWhite) territory.black.push(...region);
      else if (touchesWhite && !touchesBlack) territory.white.push(...region);
    }
  }
  return territory;
};

export const isSimpleEye = (board: BoardState, x: number, y: number, color: Player): boolean => {
  const size = board.length;
  for (const n of getNeighbors({ x, y }, size)) {
    const s = board[n.y][n.x];
    if (!s || s.color !== color) return false;
  }
  let badDiagonals = 0;
  for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
      const s = board[ny][nx];
      if (!s || s.color !== color) badDiagonals++;
    }
  }
  return badDiagonals <= 1;
};
