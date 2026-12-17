import { attemptMove, calculateScore, createBoard, getBoardHash } from '../src/core/goLogic';
import { MicroBoard } from '../src/ai/micro-board';
import { generateSGF, parseSGF, parseTsumego } from '../src/core/sgf';
import { TSUMEGO_RAW } from '../src/data/tsumego';
import type { BoardState, Player } from '../src/types';

const place = (board: BoardState, x: number, y: number, color: Player) => {
  board[y][x] = { color, x, y, id: `${color}-${x}-${y}` };
};

let failures = 0;
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (ok) console.log('SUCCESS:', name);
  else {
    failures++;
    console.log('FAILURE:', name, detail ?? '');
  }
};

// 1. capture
{
  const board = createBoard(5);
  place(board, 2, 2, 'white');
  place(board, 1, 2, 'black');
  place(board, 3, 2, 'black');
  place(board, 2, 1, 'black');
  const res = attemptMove(board, 2, 3, 'black');
  check('captures surrounded stone', Boolean(res && res.captured === 1 && res.newBoard[2][2] === null), res?.captured);
}

// 2. suicide forbidden
{
  const board = createBoard(5);
  place(board, 0, 1, 'black');
  place(board, 2, 1, 'black');
  place(board, 1, 0, 'black');
  place(board, 1, 2, 'black');
  const res = attemptMove(board, 1, 1, 'white');
  check('suicide forbidden', res === null, res);
}

// 3. capture exception to suicide allowed
{
  const board = createBoard(5);
  // black (0,0) has only liberty at (0,1); white at (1,0); white plays (0,1) surrounded by black
  place(board, 0, 0, 'black');
  place(board, 1, 0, 'white');
  place(board, 1, 1, 'black');
  place(board, 0, 2, 'black');
  const res = attemptMove(board, 0, 1, 'white');
  check('capture-based move is legal', Boolean(res && res.captured === 1 && res.newBoard[0][0] === null), res?.captured);
}

// 4. scoring simple
{
  const board = createBoard(5);
  // black wall on x=2, territory left; white wall? simplistic check only komi
  const score = calculateScore(createBoard(5), null, 7.5);
  check('empty board scoring includes komi', score.black === 0 && score.white === 7.5, score);
}

// 5. SGF roundtrip
{
  const board = createBoard(9);
  const r1 = attemptMove(board, 4, 4, 'black');
  const r2 = r1 ? attemptMove(r1.newBoard, 3, 3, 'white') : null;
  check('setup moves succeed', Boolean(r2));
  const history = [
    { currentPlayer: 'black' as const, lastMove: { x: 4, y: 4 }, board: r1!.newBoard },
    { currentPlayer: 'white' as const, lastMove: { x: 3, y: 3 }, board: r2!.newBoard },
  ];
  const sgf = generateSGF(history, 9, 7.5);
  const parsed = parseSGF(sgf);
  check(
    'SGF export/import roundtrip',
    !('error' in parsed) && parsed.boardSize === 9 && parsed.history.length === 2 && parsed.board[4][4]?.color === 'black',
    'error' in parsed ? parsed.error : parsed.history.length
  );
  const bad = parseSGF('(;GM[1]SZ[7];B[aa])');
  check('invalid board size rejected', 'error' in bad, bad);
}

// 6. board hash differs after move
{
  const board = createBoard(9);
  const h1 = getBoardHash(board);
  const res = attemptMove(board, 4, 4, 'black');
  check('board hash changes', Boolean(res && getBoardHash(res.newBoard) !== h1));
}

// 7. tsumego levels parse
{
  let okCount = 0;
  for (const level of TSUMEGO_RAW) {
    const sol = parseTsumego(level.sgf);
    if (sol && sol.moves.length > 0 && sol.size === 9) okCount++;
    else console.log('tsumego parse failed:', level.id);
  }
  check('all 8 tsumego levels parse', okCount === TSUMEGO_RAW.length && okCount === 8, okCount);
}

// 8. fast legality matches reference legality on random boards
{
  let seed = 123456789;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  let mismatches = 0;
  let checked = 0;
  for (let trial = 0; trial < 60; trial++) {
    const size = [9, 13, 19][trial % 3];
    const mb = new MicroBoard(size);
    for (let i = 0; i < size * size; i++) {
      const r = rnd();
      if (r < 0.16) mb.board[i] = 1;
      else if (r < 0.32) mb.board[i] = -1;
    }
    if (trial % 5 === 0) {
      for (let i = 0; i < size * size; i++) {
        if (mb.board[i] === 0) {
          mb.ko = i;
          break;
        }
      }
    }
    const libMap = mb.computeLibertyMap();
    for (let idx = 0; idx < size * size; idx++) {
      if (mb.board[idx] !== 0) continue;
      const x = idx % size;
      const y = Math.floor(idx / size);
      for (const color of [1, -1] as const) {
        checked++;
        if (mb.isLegal(x, y, color) !== mb.isLegalFast(x, y, color, libMap)) mismatches++;
      }
    }
  }
  check('MicroBoard isLegalFast matches isLegal', mismatches === 0 && checked > 0, { checked, mismatches });
}

if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log('All Go checks passed');
