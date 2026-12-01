import type { CycleLayout } from './types';

/** 环上从 from 沿边走多少条边到达 to；不在同一环时返回 null。 */
export function cycleGap(layout: CycleLayout, from: number, to: number): number | null {
  if (!layout.cycle.includes(from) || !layout.cycle.includes(to)) {
    return null;
  }
  return (layout.cycle.indexOf(to) - layout.cycle.indexOf(from) + layout.cycle.length) % layout.cycle.length;
}

export function slowStepText(from: number, to: number): string {
  return `slow 读 nums[${from}] = ${to}，沿一条边从 ${from} 走到 ${to}；slow 每轮只走一条边。`;
}

export function fastStepText(from: number, middle: number, to: number, round = 0): string {
  const cycleNote = middle === to ? `这一步从 ${middle} 又回到 ${to}，说明已经整圈绕在环里` : `两条边走完，fast 落在 ${to}`;
  return `fast 连续读两个 nums：nums[${from}] = ${middle}、nums[${middle}] = ${to}；${cycleNote}，第 ${round + 1} 轮到此为止。`;
}

export function compareText(layout: CycleLayout, slow: number, fast: number, round: number): string {
  if (slow === fast) {
    return `第 ${round} 轮结束时 slow = fast = ${slow}：快慢指针在环内相遇，进入环这件事已经确认。`;
  }
  const gap = cycleGap(layout, slow, fast);
  if (gap !== null) {
    return `slow 在 ${slow}、fast 在 ${fast}，都已在环上；fast 每轮多走一条边，环内追及距离只剩 ${gap} 条边。`;
  }
  return `slow 在 ${slow}、fast 在 ${fast}，位置不同；fast 还在追赶，继续下一轮移动与比较。`;
}

export function syncStepText(name: string, from: number, to: number): string {
  return `${name} 读 nums[${from}] = ${to}，同步从 ${from} 走到 ${to}`;
}

export function syncCompareText(entry: number, pre1: number, pre2: number, round: number): string {
  if (pre1 === pre2) {
    return `第 ${round} 轮后 pre1 = pre2 = ${entry}：同步前进的两指针在环入口重逢，入口下标就是重复值。`;
  }
  return `pre1 在 ${pre1}、pre2 在 ${pre2}，还没重逢；两者等速，剩余距离每轮各缩短一条边。`;
}

export function distanceExplanation(
  layout: CycleLayout,
  meet: number
): { prefixDistance: number; cycleDistance: number } {
  // 起点到入口：前缀上的边数；相遇点沿环回到入口：环上顺时针边的条数。
  return {
    prefixDistance: layout.prefix.length,
    cycleDistance: cycleGap(layout, meet, layout.entry) ?? 0
  };
}
