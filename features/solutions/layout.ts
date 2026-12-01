import type { CycleLayout, Nums } from './types';

export const GRAPH_NODE_RADIUS = 26;
export const CELL_WIDTH = 58;
export const CELL_HEIGHT = 42;
const ARRAY_PITCH = 78;
const PREFIX_PITCH = 184;
const CYCLE_GAP = 96;
const LOGIC_WIDTH = 1200;
const LOGIC_HEIGHT = 720;

export interface Point {
  x: number;
  y: number;
}

/**
 * 把数组看成链表：从下标 0 出发，i 指向 nums[i]。
 * 题目保证有重复值，所以这趟遍历一定回到某个已访问的下标，形成唯一的环。
 */
export function buildCycleLayout(nums: Nums): CycleLayout {
  const seen = new Set<number>();
  const path: number[] = [];
  let current = 0;
  while (!seen.has(current)) {
    seen.add(current);
    path.push(current);
    current = nums[current];
  }
  const entry = current;
  const cycleStart = path.indexOf(entry);
  const prefix = path.slice(0, Math.max(cycleStart, 0));
  const cycle = cycleStart >= 0 ? path.slice(cycleStart) : [];
  return { path, prefix, cycle, entry };
}

export interface LayoutNode extends Point {
  halfWidth: number;
  halfHeight: number;
}

/**
 * 先按结构规则排出逻辑坐标，再整体等比缩放居中，
 * 保证任意输入都铺满画布、不裁切、不缩在角落。
 */
export function fitToCanvas(nodes: LayoutNode[]): { scale: number; offsetX: number; offsetY: number } {
  if (nodes.length === 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }
  const minX = Math.min(...nodes.map((node) => node.x - node.halfWidth));
  const maxX = Math.max(...nodes.map((node) => node.x + node.halfWidth));
  const minY = Math.min(...nodes.map((node) => node.y - node.halfHeight));
  const maxY = Math.max(...nodes.map((node) => node.y + node.halfHeight));
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const scale = Math.min(1.6, (LOGIC_WIDTH - 100) / spanX, (LOGIC_HEIGHT - 120) / spanY);
  const offsetX = LOGIC_WIDTH / 2 - (minX + spanX / 2) * scale;
  const offsetY = LOGIC_HEIGHT / 2 - (minY + spanY / 2) * scale;
  return { scale, offsetX, offsetY };
}

export function project(point: Point, fit: { scale: number; offsetX: number; offsetY: number }): Point {
  return { x: point.x * fit.scale + fit.offsetX, y: point.y * fit.scale + fit.offsetY };
}

/** 函数图：前缀水平排开，环沿椭圆顺时针排布，入口固定在环的顶部。 */
export function graphPositions(layout: CycleLayout): Map<number, Point> {
  const positions = new Map<number, Point>();
  layout.prefix.forEach((index, order) => {
    positions.set(index, { x: order * PREFIX_PITCH, y: 0 });
  });

  const lastPrefixX = Math.max(0, (layout.prefix.length - 1) * PREFIX_PITCH);
  const size = layout.cycle.length;
  if (size === 1) {
    positions.set(layout.cycle[0], { x: lastPrefixX + CYCLE_GAP + 150, y: 0 });
    return positions;
  }

  const radiusX = Math.max(190, size * 62);
  const radiusY = Math.min(250, Math.max(122, size * 44));
  const centerX = lastPrefixX + CYCLE_GAP + radiusX;
  layout.cycle.forEach((index, order) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * order) / size;
    positions.set(index, { x: centerX + radiusX * Math.cos(angle), y: radiusY + radiusY * Math.sin(angle) });
  });
  return positions;
}

export interface FloydGeometry {
  nodes: Map<number, Point>;
  cells: Map<number, Point>;
}

/**
 * 数组格子在最上方，函数图在下方的泳道；两者共用一次等比缩放，
 * 所以任意输入都保持“上数组、下函数图”的阅读顺序。
 */
export function buildFloydGeometry(layout: CycleLayout, nums: Nums): FloydGeometry {
  const rawGraph = graphPositions(layout);
  const count = nums.length;
  const arrayY = -246;
  const rawCells = new Map<number, Point>();
  for (let index = 0; index < count; index += 1) {
    rawCells.set(index, { x: (index - (count - 1) / 2) * ARRAY_PITCH, y: arrayY });
  }

  const layoutNodes: LayoutNode[] = [
    ...Array.from(rawGraph.values(), (point) => ({ ...point, halfWidth: GRAPH_NODE_RADIUS + 52, halfHeight: GRAPH_NODE_RADIUS + 40 })),
    ...Array.from(rawCells.values(), (point) => ({
      ...point,
      halfWidth: CELL_WIDTH / 2 + 34,
      halfHeight: CELL_HEIGHT / 2 + 20
    }))
  ];
  const fit = fitToCanvas(layoutNodes);

  const nodes = new Map<number, Point>();
  rawGraph.forEach((point, index) => nodes.set(index, project(point, fit)));
  const cells = new Map<number, Point>();
  rawCells.forEach((point, index) => cells.set(index, project(point, fit)));
  return { nodes, cells };
}
