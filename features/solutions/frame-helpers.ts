import type { CanvasArrow, CanvasEdge, CanvasFrame, CanvasLabel, CanvasNode, MetricItem, NodeStatus } from '../../types';
import { CELL_HEIGHT, CELL_WIDTH, GRAPH_NODE_RADIUS, type Point } from './layout';

export interface EdgeMarking {
  /** 被指针走过的边：留痕为 visited */
  visited?: Set<number>;
  /** 本步刚刚跨过的边：active */
  active?: number[];
}

export interface GraphFrameOptions {
  geometry: { nodes: Map<number, Point>; cells: Map<number, Point> };
  nums: number[];
  /** 图节点状态：下标 -> 状态（缺省 idle） */
  nodeStatus?: Record<number, NodeStatus>;
  /** 数组格子状态单独覆盖；缺省时由 nodeStatus 派生（见 cellStatusOf） */
  cellStatus?: Record<number, NodeStatus>;
  /** 图节点与格子上方的短徽标：下标 -> 文本（如 "s"、"f"） */
  badges?: Record<number, string>;
  /** 图节点下方说明：下标 -> 文本（缺省 nums[i]=v） */
  sublabels?: Record<number, string>;
  edges?: EdgeMarking;
  arrows?: CanvasArrow[];
  labels?: CanvasLabel[];
  metrics?: MetricItem[];
  notes?: string[];
}

/**
 * 格子是“值”，圆点是“下标”，二者共用同一个 i。
 * 焦点只能落在圆点上（指针指向下标），所以格子里 current/compare 降级为 visited，
 * 这样整帧仍然只有一个 current，同时保留“这个下标已经被走过”的轨迹。
 */
function cellStatusOf(status: NodeStatus | undefined): NodeStatus {
  if (status === 'current' || status === 'compare') {
    return 'visited';
  }
  // “下标已确认”只属于圆点；格子是否命中重复值必须由 cellStatus 显式指定。
  if (status === 'done' || status === 'path') {
    return 'visited';
  }
  return status ?? 'idle';
}

/** 数组格子（圆角矩形节点）与函数图节点共用同一套稳定 ID：a{i} / n{i}。 */
export function graphNodes(options: GraphFrameOptions): CanvasNode[] {
  const { geometry, nums, nodeStatus = {}, cellStatus, badges = {}, sublabels = {} } = options;

  const graph: CanvasNode[] = [];
  geometry.nodes.forEach((point, index) => {
    graph.push({
      id: `n${index}`,
      label: String(index),
      x: point.x,
      y: point.y,
      radius: GRAPH_NODE_RADIUS,
      status: nodeStatus[index] ?? 'idle',
      badge: badges[index],
      sublabel: sublabels[index] ?? `nums[${index}]=${nums[index]}`
    });
  });

  const cells: CanvasNode[] = [];
  geometry.cells.forEach((point, index) => {
    cells.push({
      id: `a${index}`,
      label: String(nums[index]),
      x: point.x,
      y: point.y,
      shape: 'rect',
      size: { width: CELL_WIDTH, height: CELL_HEIGHT },
      status: cellStatus?.[index] ?? cellStatusOf(nodeStatus[index]),
      // 指针徽标只挂在图节点上；格子里再写一遍会让同一信息出现两次
      sublabel: `i=${index}`
    });
  });

  return [...cells, ...graph];
}

/** 每条边都是 i → nums[i]；只画链上真实存在的下标，被指针走过的边留痕，刚跨过的边高亮。 */
export function graphEdges(
  indices: number[],
  nums: number[],
  marking: EdgeMarking = {}
  ): CanvasEdge[] {
  return indices.map((from) => {
    const to = nums[from];
    const status = marking.active?.includes(from) ? 'active' : marking.visited?.has(from) ? 'visited' : 'idle';
    const label = from === to ? `${from} → ${to}` : undefined;
    return { id: `e${from}`, from: `n${from}`, to: `n${to}`, label, directed: true, status };
  });
}

/** 指针徽标：同一节点上的多个指针合并展示，如 "s=f"。 */
export function pointerBadges(pointers: Record<string, number>): Record<number, string> {
  const badges: Record<number, string> = {};
  for (const [name, index] of Object.entries(pointers)) {
    badges[index] = badges[index] ? `${badges[index]}=${name}` : name;
  }
  return badges;
}

export function pointerArrow(id: string, from: Point, to: Point, text: string, curve: number): CanvasArrow {
  return { id, from, to, text, kind: 'pointer', curve, labelPosition: 0.5, labelOffset: { x: 0, y: -12 }, width: 2 };
}

export function callout(
  id: string,
  targetId: string,
  text: string,
  detail: string,
  position: CanvasLabel['position'] = 'top',
  tone: CanvasLabel['tone'] = 'accent'
): CanvasLabel {
  return { id, targetId, text, detail, position, variant: 'callout', tone };
}

export function frameOf(parts: Partial<CanvasFrame> & { nodes: CanvasNode[] }): CanvasFrame {
  return {
    nodes: parts.nodes,
    edges: parts.edges ?? [],
    arrows: parts.arrows ?? [],
    labels: parts.labels ?? [],
    containers: parts.containers,
    notes: parts.notes ?? [],
    legend: parts.legend,
    metrics: parts.metrics
  };
}

export function statusesOf(base: Record<number, NodeStatus>, extras: Record<number, NodeStatus>): Record<number, NodeStatus> {
  return { ...base, ...extras };
}
