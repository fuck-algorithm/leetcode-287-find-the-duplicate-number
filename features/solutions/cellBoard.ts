import type { CanvasNode, NodeStatus } from '../../types';
import type { CycleLayout, Nums } from './types';
import { CELL_HEIGHT, CELL_WIDTH, fitToCanvas, type Point } from './layout';

export interface CellJump {
  /** 本步从哪一格跳出去 */
  from: number;
  /** 跳到哪一格（= nums[from]） */
  to: number;
  /** 弧度符号：向右的跳跃向上拱，向左的跳跃向下弯 */
  side: 1 | -1;
  /** 同一方向上的第几条弧线（避免重合） */
  lane: number;
  /** 弧线凸起高度（逻辑像素） */
  arcHeight: number;
  status: 'idle' | 'visited' | 'active';
}

export interface CellBoard {
  cells: Map<number, Point>;
  jumps: CellJump[];
  /** 每格上方的指针徽标，如 "slow" */
  badges: Map<number, string>;
  statuses: Map<number, NodeStatus>;
  /** 每格下方说明 */
  sublabels: Map<number, string>;
}

const BOARD_SPAN = 1120;
const MAX_PITCH = 200;
const LANE_STEP = 28;
const BASE_ARC = 120;
const MAX_ARC = 188;

/**
 * 把数组画成“一排格子”：格子 i 里写的数字就是 nums[i]，也就是下一步要跳到的格子编号。
 * 每一格都画一条弧线指向格子 nums[i]：向右跳的弧线拱在上方，向左跳的弯在下方。
 * 当两个格子里的数字相同（同一个值出现两次），它们的两条弧线会落到同一格，
 * 链在这里绕成环——这就是本题“重复值 = 环入口”的直觉来源。
 */
export function buildCellBoard(
  nums: Nums,
  options: {
    statuses?: Record<number, NodeStatus>;
    badges?: Record<number, string>;
    sublabels?: Record<number, string>;
    edgeStatus?: Map<number, 'idle' | 'visited' | 'active'>;
  } = {}
): CellBoard {
  const count = nums.length;
  const pitch = Math.min(MAX_PITCH, BOARD_SPAN / count);
  const raw = new Map<number, Point>();
  for (let index = 0; index < count; index += 1) {
    raw.set(index, { x: (index - (count - 1) / 2) * pitch, y: 0 });
  }
  const fit = fitToCanvas(
    Array.from(raw.values(), (point) => ({
      ...point,
      halfWidth: pitch / 2,
      halfHeight: CELL_HEIGHT / 2 + 210
    }))
  );
  const cells = new Map<number, Point>();
  raw.forEach((point, index) =>
    cells.set(index, { x: point.x * fit.scale + fit.offsetX, y: point.y * fit.scale + fit.offsetY })
  );

  // 泳道按“跨越距离”分档：跨得远的弧线更高，短跨度贴低，
  // 这样多条弧线不会在同一条线上压成一团，落点也能看出是同一个格子。
  const jumps: CellJump[] = nums.map((to, from) => {
    const side: 1 | -1 = to >= from ? 1 : -1;
    const distance = Math.abs(to - from);
    return {
      from,
      to,
      side,
      lane: distance,
      arcHeight: Math.min(MAX_ARC, BASE_ARC + LANE_STEP * Math.max(0, distance - 1)),
      status: options.edgeStatus?.get(from) ?? 'idle'
    };
  });

  const badges = new Map<number, string>();
  Object.entries(options.badges ?? {}).forEach(([key, value]) => badges.set(Number(key), value));
  const statuses = new Map<number, NodeStatus>();
  Object.entries(options.statuses ?? {}).forEach(([key, value]) => statuses.set(Number(key), value));
  const sublabels = new Map<number, string>();
  Object.entries(options.sublabels ?? {}).forEach(([key, value]) => sublabels.set(Number(key), value));

  return { cells, jumps, badges, statuses, sublabels };
}

/** 弧线端点：从源格子的上/下边缘出发，落到目标格子对应边缘，留出箭头间隙。 */
export function jumpEndpoints(board: CellBoard, jump: CellJump): { from: Point; to: Point } {
  const source = board.cells.get(jump.from)!;
  const target = board.cells.get(jump.to)!;
  const gapX = CELL_WIDTH / 2 + 4;
  const gapY = CELL_HEIGHT / 2 + 8;
  if (jump.from === jump.to) {
    // 自环：从左上边缘出发、落在右上边缘，弧线拱在上方，看得出“跳出去又回到自己”
    return {
      from: { x: source.x - gapX, y: source.y - CELL_HEIGHT / 2 },
      to: { x: source.x + gapX, y: source.y - CELL_HEIGHT / 2 }
    };
  }
  return {
    from: { x: source.x + (jump.side === 1 ? gapX : -gapX), y: source.y - gapY },
    to: { x: target.x + (jump.side === 1 ? -gapX : gapX), y: target.y - gapY }
  };
}

/** 格子节点：值是 nums[i]，下方写清“i=3 → 跳到格子 2”。 */
export function cellNodes(nums: Nums, board: CellBoard): CanvasNode[] {
  return nums.map((value, index) => {
    const point = board.cells.get(index)!;
    return {
      id: `a${index}`,
      label: String(value),
      x: point.x,
      y: point.y,
      shape: 'rect',
      size: { width: CELL_WIDTH, height: CELL_HEIGHT },
      status: board.statuses.get(index) ?? 'idle',
      badge: board.badges.get(index),
      sublabel: board.sublabels.get(index) ?? `i=${index} → ${value}`
    };
  });
}

/** 环入口 = 重复值：链上那个“被两个格子指向”的格子。 */
export function entryCell(layout: CycleLayout): number {
  return layout.entry;
}

/** 哪些格子里的数字等于重复值（这些格子指向同一个目标）。 */
export function cellsWithValue(nums: Nums, value: number): number[] {
  return nums.reduce<number[]>((acc, item, index) => {
    if (item === value) acc.push(index);
    return acc;
  }, []);
}
