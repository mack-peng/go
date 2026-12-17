import { attemptMove, createBoard } from './goLogic';
import type { BoardSize, BoardState, Player, Stone } from '../types';

export interface SGFNode {
  properties: Record<string, string[]>;
  children: SGFNode[];
  parent?: SGFNode;
}

export const parseSGFToTree = (sgf: string): SGFNode[] => {
  const rootNodes: SGFNode[] = [];
  let i = 0;
  const skipSpace = () => {
    while (i < sgf.length && /\s/.test(sgf[i])) i++;
  };
  const parseNode = (parent: SGFNode | null): SGFNode | null => {
    if (i >= sgf.length || sgf[i] !== ';') return null;
    i++;
    const node: SGFNode = { properties: {}, children: [], parent: parent || undefined };
    if (parent) parent.children.push(node);
    else rootNodes.push(node);
    while (i < sgf.length) {
      skipSpace();
      if (i < sgf.length && sgf[i] >= 'A' && sgf[i] <= 'Z') {
        let ident = '';
        while (i < sgf.length && sgf[i] >= 'A' && sgf[i] <= 'Z') {
          ident += sgf[i];
          i++;
        }
        skipSpace();
        const values: string[] = [];
        while (i < sgf.length && sgf[i] === '[') {
          i++;
          let val = '';
          while (i < sgf.length && sgf[i] !== ']') {
            if (sgf[i] === '\\') i++;
            if (i < sgf.length) val += sgf[i];
            i++;
          }
          values.push(val);
          if (i < sgf.length) i++;
          skipSpace();
        }
        if (values.length > 0) node.properties[ident] = values;
      } else break;
    }
    return node;
  };
  const parseSequence = (parent: SGFNode | null): SGFNode | null => {
    let current = parent;
    while (i < sgf.length) {
      skipSpace();
      if (sgf[i] === ';') {
        const node = parseNode(current);
        if (node) current = node;
      } else break;
    }
    return current;
  };
  const parseGameTree = (parent: SGFNode | null) => {
    skipSpace();
    if (i >= sgf.length || sgf[i] !== '(') return;
    i++;
    const lastNode = parseSequence(parent);
    while (i < sgf.length) {
      skipSpace();
      if (sgf[i] === '(') parseGameTree(lastNode);
      else break;
    }
    skipSpace();
    if (i < sgf.length && sgf[i] === ')') i++;
  };
  while (i < sgf.length) {
    skipSpace();
    if (sgf[i] === '(') parseGameTree(null);
    else i++;
  }
  return rootNodes;
};

export const generateSGF = (
  history: { currentPlayer: Player; lastMove: { x: number; y: number } | null }[],
  boardSize: number,
  komi = 7.5
): string => {
  const date = new Date().toISOString().split('T')[0];
  const toCoord = (c: number) => String.fromCharCode(97 + c);
  let sgf = `(;GM[1]FF[4]CA[UTF-8]AP[CuteGo:1.0]ST[2]\n`;
  sgf += `RU[Chinese]SZ[${boardSize}]KM[${komi}]\n`;
  sgf += `DT[${date}]PW[White]PB[Black]GN[CuteGo Game]\n`;
  for (const h of history) {
    const color = h.currentPlayer === 'black' ? 'B' : 'W';
    if (h.lastMove) sgf += `;${color}[${toCoord(h.lastMove.x)}${toCoord(h.lastMove.y)}]`;
    else sgf += `;${color}[]`;
  }
  sgf += ')';
  return sgf;
};

export const parseSGF = (sgf: string): {
  board: BoardState;
  currentPlayer: Player;
  boardSize: BoardSize;
  blackCaptures: number;
  whiteCaptures: number;
  history: {
    board: BoardState;
    currentPlayer: Player;
    lastMove: { x: number; y: number } | null;
    blackCaptures: number;
    whiteCaptures: number;
    consecutivePasses: number;
  }[];
  komi: number;
  skipped: number;
} | { error: string } => {
  try {
    const trimmed = sgf.trim();
    if (!trimmed) return { error: 'SGF 内容为空' };
    const tree = parseSGFToTree(trimmed);
    if (tree.length === 0) return { error: '未能解析出棋谱节点' };
    const root = tree[0];
    const szRaw = root.properties.SZ?.[0];
    const sizeNum = szRaw ? parseInt(szRaw, 10) : 19;
    const allowed: BoardSize[] = [9, 13, 15, 19];
    if (!allowed.includes(sizeNum as BoardSize)) {
      return { error: `不支持的棋盘尺寸：${sizeNum}（支持 9/13/15/19）` };
    }
    const size = sizeNum as BoardSize;
    const kmRaw = root.properties.KM?.[0];
    const komi = kmRaw ? parseFloat(kmRaw) : 7.5;
    let board = createBoard(size);
    const initialStones: Stone[] = [];
    const applySetup = (key: string, color: Player) => {
      (root.properties[key] ?? []).forEach((coord) => {
        if (coord.length < 2) return;
        const x = coord.charCodeAt(0) - 97;
        const y = coord.charCodeAt(1) - 97;
        if (x >= 0 && x < size && y >= 0 && y < size) {
          const stone: Stone = { color, x, y, id: `setup-${color}-${x}-${y}` };
          board[y][x] = stone;
          initialStones.push(stone);
        }
      });
    };
    applySetup('AB', 'black');
    applySetup('AW', 'white');

    let currentPlayer: Player = 'black';
    let blackCaptures = 0;
    let whiteCaptures = 0;
    let consecutivePasses = 0;
    let skipped = 0;
    const history: {
      board: BoardState;
      currentPlayer: Player;
      lastMove: { x: number; y: number } | null;
      blackCaptures: number;
      whiteCaptures: number;
      consecutivePasses: number;
    }[] = [];

    // follow main line (first child)
    let node: SGFNode | undefined = root;
    let safety = 0;
    while (node && safety++ < 2000) {
      const next = node.children[0];
      if (!next) break;
      const bCoord = next.properties.B?.[0];
      const wCoord = next.properties.W?.[0];
      const coord = bCoord ?? wCoord;
      const player: Player = bCoord !== undefined ? 'black' : 'white';
      if (coord === undefined) {
        node = next;
        continue;
      }
      if (coord === '' || coord === 'tt') {
        consecutivePasses++;
        const nextPlayer: Player = player === 'black' ? 'white' : 'black';
        history.push({ board, currentPlayer: player, lastMove: null, blackCaptures, whiteCaptures, consecutivePasses });
        currentPlayer = nextPlayer;
        node = next;
        continue;
      }
      if (coord.length >= 2) {
        const x = coord.charCodeAt(0) - 97;
        const y = coord.charCodeAt(1) - 97;
        const result = attemptMove(board, x, y, player);
        if (result) {
          board = result.newBoard;
          if (player === 'black') blackCaptures += result.captured;
          else whiteCaptures += result.captured;
          consecutivePasses = 0;
          history.push({ board, currentPlayer: player, lastMove: { x, y }, blackCaptures, whiteCaptures, consecutivePasses });
          currentPlayer = player === 'black' ? 'white' : 'black';
        } else {
          skipped++;
        }
      }
      node = next;
    }
    return { board, currentPlayer, boardSize: size, blackCaptures, whiteCaptures, history, komi, skipped };
  } catch (err) {
    return { error: `SGF 解析失败：${err instanceof Error ? err.message : 'unknown error'}` };
  }
};

const SUCCESS_RE = /正解|correct|success|succeed|right/i;

const nodeComment = (node: SGFNode): string => node.properties.C?.[0] ?? '';
const nodeHasSuccess = (node: SGFNode): boolean => {
  const c = nodeComment(node);
  return SUCCESS_RE.test(c) && !/参考图|失败|错着/.test(c);
};

const subtreeHasSuccess = (node: SGFNode): boolean => {
  if (nodeHasSuccess(node)) return true;
  return node.children.some((child) => subtreeHasSuccess(child));
};

const extractPath = (node: SGFNode): SGFNode[] => {
  if (node.children.length === 0) return [node];
  const successChild = node.children.find((c) => subtreeHasSuccess(c));
  const chosen = successChild ?? node.children[0];
  return [node, ...extractPath(chosen)];
};

export interface TsumegoSolution {
  size: number;
  board: BoardState;
  toPlay: Player;
  moves: { x: number; y: number; color: Player }[];
  finalComment: string;
}

export const parseTsumego = (sgf: string): TsumegoSolution | null => {
  const tree = parseSGFToTree(sgf);
  if (tree.length === 0) return null;
  const root = tree[0];
  const size = parseInt(root.properties.SZ?.[0] ?? '9', 10);
  const board = createBoard(size);
  const apply = (key: string, color: Player) => {
    (root.properties[key] ?? []).forEach((coord) => {
      if (coord.length < 2) return;
      const x = coord.charCodeAt(0) - 97;
      const y = coord.charCodeAt(1) - 97;
      if (x >= 0 && x < size && y >= 0 && y < size) board[y][x] = { color, x, y, id: `ts-${color}-${x}-${y}` };
    });
  };
  apply('AB', 'black');
  apply('AW', 'white');

  const variation = root.children.find((c) => subtreeHasSuccess(c)) ?? root.children[0];
  if (!variation) return null;

  const pathNodes: SGFNode[] = [variation];
  let cur = variation;
  while (cur.children.length > 0) {
    const successChild = cur.children.find((c) => subtreeHasSuccess(c));
    cur = successChild ?? cur.children[0];
    pathNodes.push(cur);
  }

  const moves: TsumegoSolution['moves'] = [];
  for (const node of pathNodes) {
    const bCoord = node.properties.B?.[0];
    const wCoord = node.properties.W?.[0];
    const coord = bCoord ?? wCoord;
    if (coord === undefined || coord.length < 2) continue;
    const x = coord.charCodeAt(0) - 97;
    const y = coord.charCodeAt(1) - 97;
    if (x < 0 || x >= size || y < 0 || y >= size) continue;
    moves.push({ x, y, color: bCoord !== undefined ? 'black' : 'white' });
  }
  if (moves.length === 0) return null;
  const first = moves[0];
  return {
    size,
    board,
    toPlay: first.color,
    moves,
    finalComment: nodeComment(pathNodes[pathNodes.length - 1]) || nodeComment(pathNodes[0]),
  };
};
