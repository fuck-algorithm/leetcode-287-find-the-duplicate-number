import type { AlgorithmStep, CanvasArrow, CanvasLabel, CanvasNode, MetricItem, NodeStatus } from '../../types';
import type { Point } from './layout';
import { CELL_HEIGHT, CELL_WIDTH, fitToCanvas, project } from './layout';
import { callout, frameOf } from './frame-helpers';
import type { Nums } from './types';

interface RangeGeometry {
  cells: Map<number, Point>;
  ticks: Map<number, Point>;
  /** 值域条的像素范围（用于画区间底纹） */
  barLeft: number;
  barWidth: number;
}

interface RangeInput {
  low: number;
  high: number;
  mid: number;
  count: number;
  decision: 'init' | 'left' | 'right' | 'found' | 'stop';
  /** 本步正在读的格子下标（-1 表示没有明确焦点） */
  scanIndex?: number;
  /** 只看中点：取 mid 的帧把 mid 刻度设为焦点 */
  focusMid?: boolean;
  /** 初始化帧：先把值域左端点选为焦点 */
  focusLow?: boolean;
  /** 已经计入 count 的格子下标 */
  countedIndices?: number[];
  /** 最终命中的重复值 */
  result?: number;
  labels?: CanvasLabel[];
  arrows?: CanvasArrow[];
  notes?: string[];
  /** 指标区覆盖项：未传时沿用默认三项 */
  metrics?: MetricItem[];
}

/**
 * 值域二分只关心「值」，所以主视觉是上方的值域刻度轴；
 * 数组按出现顺序排在下方，作为计数来源，每个 ≤ mid 的格子都画一条箭头飞向 mid。
 */
function buildRangeGeometry(nums: Nums): RangeGeometry {
  const n = nums.length - 1;
  const valueSpan = 1120;
  const tickPitch = n > 1 ? valueSpan / (n - 1) : 0;
  const rawTicks = new Map<number, Point>();
  for (let value = 1; value <= n; value += 1) {
    rawTicks.set(value, { x: -valueSpan / 2 + (value - 1) * tickPitch, y: -196 });
  }
  const cellSpan = 1120;
  const cellPitch = nums.length > 1 ? cellSpan / (nums.length - 1) : 0;
  const rawCells = new Map<number, Point>();
  for (let index = 0; index < nums.length; index += 1) {
    rawCells.set(index, { x: -cellSpan / 2 + index * cellPitch, y: 134 });
  }

  // 视野只按内容真实外框收拢，再用一次等比缩放居中铺满画布。
  const elements = [
    ...Array.from(rawTicks.values(), (point) => ({ ...point, halfWidth: 52, halfHeight: 52 })),
    ...Array.from(rawCells.values(), (point) => ({
      ...point,
      halfWidth: CELL_WIDTH / 2 + 24,
      halfHeight: CELL_HEIGHT / 2 + 20
    }))
  ];
  const fit = fitToCanvas(elements);
  const ticks = new Map<number, Point>();
  rawTicks.forEach((point, value) => ticks.set(value, project(point, fit)));
  const cells = new Map<number, Point>();
  rawCells.forEach((point, index) => cells.set(index, project(point, fit)));
  const first = ticks.get(1)!;
  const last = ticks.get(n)!;
  return { ticks, cells, barLeft: first.x - 44, barWidth: last.x - first.x + 88 };
}

function rangeNodes(geometry: RangeGeometry, nums: Nums, input: RangeInput): CanvasNode[] {
  const { low, high, mid, decision, scanIndex = -1, countedIndices = [] } = input;
  const counted = new Set(countedIndices);

  const ticks: CanvasNode[] = [];
  geometry.ticks.forEach((point, value) => {
    let status: NodeStatus = 'idle';
    if (value >= low && value <= high) {
      status = 'visited';
    }
    if ((decision !== 'init' || input.focusMid) && value === mid) {
      status = 'current';
    }
    if (input.focusLow && value === low) {
      status = 'current';
    }
    if (decision === 'found' && value === input.result) {
      status = 'done';
    }
    ticks.push({
      id: `t${value}`,
      label: String(value),
      x: point.x,
      y: point.y,
      radius: 22,
      status,
      badge: (decision !== 'init' || input.focusMid) && value === mid ? 'mid' : undefined,
      sublabel: decision === 'found' && value === input.result ? '重复值' : undefined
    });
  });

  const cells = nums.map((value, index) => {
    let status: NodeStatus = 'idle';
    if (index === scanIndex) {
      status = 'current';
    } else if (counted.has(index)) {
      status = 'visited';
    }
    if (input.result !== undefined && value === input.result) {
      status = 'done';
    }
    return {
      id: `a${index}`,
      label: String(value),
      x: geometry.cells.get(index)!.x,
      y: geometry.cells.get(index)!.y,
      shape: 'rect' as const,
      size: { width: CELL_WIDTH, height: CELL_HEIGHT },
      status,
      sublabel: `i=${index}`,
      badge: counted.has(index) ? '+' : undefined
    };
  });

  return [...ticks, ...cells];
}

/** 刻度之间的连线把值域串成一条轴；候选区间内的连线点亮，区间外保持灰色。 */
function rangeEdges(geometry: RangeGeometry, low: number, high: number): AlgorithmStep['frame']['edges'] {
  const edges: AlgorithmStep['frame']['edges'] = [];
  for (let value = 1; value < geometry.ticks.size; value += 1) {
    edges.push({
      id: `axis-${value}`,
      from: `t${value}`,
      to: `t${value + 1}`,
      status: value >= low && value + 1 <= high ? 'visited' : 'idle'
    });
  }
  return edges;
}

function countArrows(geometry: RangeGeometry, countedIndices: number[], mid: number): CanvasArrow[] {
  const target = geometry.ticks.get(mid);
  if (!target) {
    return [];
  }
  // 只画本步计入的那一格：多根箭头会互相压住文字，计数轨迹交给格子的 + 徽标。
  const index = countedIndices[countedIndices.length - 1];
  const cell = geometry.cells.get(index);
  if (cell === undefined) {
    return [];
  }
  return [
    {
      id: `count-${index}`,
      from: { x: cell.x, y: cell.y - CELL_HEIGHT / 2 },
      to: { x: target.x, y: target.y + 22 },
      text: `≤ ${mid} 计入 count`,
      kind: 'transfer',
      curve: 34,
      labelPosition: 0.5,
      labelOffset: { x: 0, y: -12 },
      width: 1.5
    }
  ];
}

function rangeBox(geometry: RangeGeometry, low: number, high: number): CanvasLabel {
  return {
    id: 'range-box',
    targetId: `t${low}`,
    text: '候选值域',
    detail: `[${low}, ${high}] 共 ${high - low + 1} 个值`,
    position: 'top',
    variant: 'callout',
    tone: 'accent'
  };
}

export function buildRangeSteps(nums: Nums): AlgorithmStep[] {
  const n = nums.length - 1;
  const geometry = buildRangeGeometry(nums);
  const steps: AlgorithmStep[] = [];

  const add = (
    step: Pick<AlgorithmStep, 'title' | 'description' | 'operation' | 'narration' | 'binding'>,
    input: RangeInput
  ) => {
    const showMid = input.mid > 0;
    steps.push({
      id: steps.length,
      ...step,
      frame: frameOf({
        nodes: rangeNodes(geometry, nums, input),
        edges: rangeEdges(geometry, input.low, input.high),
        arrows: input.arrows ?? [],
        labels: input.labels ?? [rangeBox(geometry, input.low, input.high)],
        metrics: input.metrics ?? [
          { label: '候选值域', value: `[${input.low}, ${input.high}]` },
          // 只要本轮已经取过 mid，就持续显示 mid 与累计 count；只有初始化帧还没取中点。
          { label: 'mid', value: showMid ? input.mid : '—' },
          { label: 'count', value: showMid ? input.count : '—' },
          ...(input.decision === 'stop' ? [{ label: '条件 low < high', value: 'false' }] : [])
        ],
        notes: input.notes
      })
    });
  };

  let low = 1;
  let high = n;
  let lastMid = 0;
  let lastCount = 0;
  add(
    {
      title: `初始化：答案在 [1, ${n}] 之间`,
      description: `数组有 n+1 = ${nums.length} 个数，取值都在 [1, ${n}]；重复值一定落在这段值域里。`,
      operation: 'init',
      narration: `题目说数组是 ${n + 1} 个数、值都在 1 到 ${n}，所以先不看下标，只在值域 [1, ${n}] 里二分查找答案。`,
      binding: { anchorIds: ['init'], variables: { low, high } }
    },
    {
      low,
      high,
      mid: 0,
      count: 0,
      decision: 'init',
      focusLow: true,
      notes: ['下方的格子是计数来源：每个 nums[i] 只会被计入一次']
    }
  );

  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    add(
      {
        title: `取中点 mid = ${mid}`,
        description: `按 ${low} + ⌊(${high} - ${low}) / 2⌋ 算出中点 mid = ${mid}；扫描还没开始，count 仍是 0。`,
        operation: 'calculate',
        narration: `候选区间是 [${low}, ${high}]，代入公式算出中点 ${mid}；这一步只算 mid，下一步才开始逐个读格子统计 ≤ ${mid} 的元素个数。`,
        binding: { anchorIds: ['mid'], variables: { low, high, mid } }
      },
      { low, high, mid, count: 0, decision: 'init', focusMid: true }
    );

    let count = 0;
    const counted: number[] = [];
    for (let index = 0; index < nums.length; index += 1) {
      const value = nums[index];
      const included = value <= mid;
      // B04-C011 / AC-023：读取帧只读不改；命中后才另起一步展示 count 的旧值 → 新值。
      add(
        {
          title: `扫描 nums[${index}] = ${value}`,
          description: `读到 nums[${index}] = ${value}，与 mid(${mid}) 比较：${value} ${included ? '≤' : '>'} ${mid} 为 ${included ? 'true' : 'false'}；这一步 count 仍是 ${count}。`,
          operation: 'read',
          narration: included
            ? `nums[${index}] = ${value} 不大于 ${mid}，条件成立；这一步只确定它要计入，count 暂时不变，下一步才写回。`
            : `nums[${index}] = ${value} 大于 ${mid}，条件不成立；本轮不计入，count 保持 ${count}，直接看下一个格子。`,
          binding: { anchorIds: ['scan'], variables: { mid, count, index } }
        },
        {
          low,
          high,
          mid,
          count,
          decision: 'init',
          scanIndex: index,
          countedIndices: [...counted]
        }
      );
      if (!included) {
        continue;
      }
      const previousCount = count;
      count += 1;
      counted.push(index);
      add(
        {
          title: `count 写回：${previousCount} → ${count}`,
          description: `nums[${index}] ≤ mid(${mid})，执行 count = ${previousCount} + 1 = ${count}。`,
          operation: 'update',
          narration: `第 ${index} 个元素 ${value} 满足 ≤ ${mid}，执行 count += 1：count 从 ${previousCount} 写回为 ${count}；箭头表示这个值落进了左边值域。`,
          binding: { anchorIds: ['scan'], variables: { mid, count, index } }
        },
        {
          low,
          high,
          mid,
          count,
          decision: 'init',
          scanIndex: index,
          countedIndices: [...counted],
          // 只有本步真的计入时才有箭头；否则画面会暗示「这个值也被计数了」
          arrows: countArrows(geometry, [index], mid)
        }
      );
    }

    const decision: 'left' | 'right' = count > mid ? 'left' : 'right';
    add(
      {
        title: `判定：count = ${count}，mid = ${mid}`,
        description: `[1, ${mid}] 最多只能容纳 ${mid} 个互不相同的值，却数到 ${count} 个，据此判断重复值在哪半。`,
        operation: 'compare',
        narration: decision === 'left'
          ? `[1, ${mid}] 只有 ${mid} 个位置，却数到 ${count} 个元素，必有一个值重复，所以答案在左半 [${low}, ${mid}]。`
          : `[1, ${mid}] 有 ${mid} 个位置、只数到 ${count} 个元素，没有超额，重复值只能在右半 [${mid + 1}, ${high}]。`,
        binding: { anchorIds: [decision === 'left' ? 'left' : 'right'], variables: { count, mid, decision } }
      },
      {
        low,
        high,
        mid,
        count,
        decision,
        countedIndices: counted,
        arrows: [],
        labels: [
          rangeBox(geometry, low, high),
          callout(
            'decision',
            `t${mid}`,
            decision === 'left' ? '保留左半边' : '保留右半边',
            `count=${count} ${count > mid ? '>' : '≤'} mid=${mid}`,
            'bottom',
            count > mid ? 'warning' : 'neutral'
          )
        ]
      }
    );

    const previousLow = low;
    const previousHigh = high;
    if (decision === 'left') {
      high = mid;
    } else {
      low = mid + 1;
    }
    add(
      {
        title: `区间收缩为 [${low}, ${high}]`,
        description: `候选值域从 [${previousLow}, ${previousHigh}] 缩到 [${low}, ${high}]，长度大约减半。`,
        operation: 'move',
        narration: decision === 'left'
          ? `左半超额，右半 [${mid + 1}, ${previousHigh}] 被整体排除，候选值域收缩成 [${low}, ${high}]。`
          : `左半没有超额，[${previousLow}, ${mid}] 被排除，候选值域收缩成 [${low}, ${high}]。`,
        binding: { anchorIds: [decision === 'left' ? 'left' : 'right'], variables: { low, high } }
      },
      { low, high, mid, count, decision }
    );
    lastMid = mid;
    lastCount = count;
  }

  // B04-C007-R04：while 条件为假必须能单步到达，再进入返回。
  add(
    {
      title: `循环结束：low = high = ${low}`,
      description: `while (low < high) 的条件为 false：候选值域已经收缩到单个值 ${low}。`,
      operation: 'compare',
      narration: `收缩后 low = high = ${low}，while (low < high) 的条件为 false，循环到此停止；下一步才把 ${low} 作为重复数返回。`,
      binding: { anchorIds: ['while'], variables: { low, high } }
    },
    {
      low,
      high,
      mid: lastMid,
      count: lastCount,
      decision: 'stop',
      countedIndices: countedIndicesOf(nums, low),
      labels: [
        rangeBox(geometry, low, high),
        callout('stop', `t${low}`, `候选只剩 ${low}`, 'low = high，while 条件为 false', 'bottom', 'accent')
      ]
    }
  );

  const duplicate = low;
  const occurrences = nums.filter((value) => value === duplicate).length;
  add(
    {
      title: `返回 ${duplicate}`,
      description: `候选值域收敛到单个值 ${duplicate}，它就是重复数。`,
      operation: 'done',
      narration: `值域只剩一个数 ${duplicate}，而数组里它出现了 ${occurrences} 次，所以重复数就是 ${duplicate}。`,
      binding: { anchorIds: ['return'], variables: { low, high, result: duplicate } }
    },
    {
      low: duplicate,
      high: duplicate,
      mid: duplicate,
      count: occurrences,
      decision: 'found',
      result: duplicate,
      countedIndices: countedIndicesOf(nums, duplicate),
      labels: [callout('result', `t${duplicate}`, `重复数 ${duplicate}`, `出现 ${occurrences} 次`)],
      notes: ['值域二分不改数组、不排序，只统计 ≤ mid 的个数']
    }
  );

  return steps;
}

/** 值域轴在逻辑坐标里的位置，供测试与渲染核对。 */
export function rangeGeometryFor(nums: Nums): RangeGeometry {
  return buildRangeGeometry(nums);
}

/** 所有 ≤ limit 的格子下标；终止帧沿用与扫描一致的计数口径。 */
function countedIndicesOf(nums: Nums, limit: number): number[] {
  return nums.reduce<number[]>((acc, value, index) => {
    if (value <= limit) acc.push(index);
    return acc;
  }, []);
}
