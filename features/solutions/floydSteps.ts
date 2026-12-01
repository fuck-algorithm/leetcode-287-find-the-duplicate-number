import type { AlgorithmStep, CanvasLabel, CanvasNode, NodeStatus } from '../../types';
import { buildCycleLayout, buildFloydGeometry } from './layout';
import { callout, frameOf, graphEdges, graphNodes, pointerArrow, pointerBadges, statusesOf } from './frame-helpers';
import {
  compareText,
  cycleGap,
  distanceExplanation,
  fastStepText,
  slowStepText,
  syncCompareText,
  syncStepText,
} from './floydNarration';
import type { CycleLayout, Nums } from './types';

interface Snapshot {
  nodeStatus?: Record<number, NodeStatus>;
  cellStatus?: Record<number, NodeStatus>;
  badges?: Record<number, string>;
  sublabels?: Record<number, string>;
}

const PHASE1_ANCHOR = ['while', 'slow-step', 'fast-step'];

/**
 * 把 Floyd 的执行过程拆成“一步一个语义动作”的分镜：
 * 建图 → 第一阶段（比较、slow 一步、fast 两步）→ 相遇 → 换桩 →
 * 第二阶段（比较、双指针同步一步）→ 返回。
 * 画面全部来自预计算快照，播放器只重放、不重算。
 */
export function buildFloydSteps(nums: Nums): AlgorithmStep[] {
  const layout = buildCycleLayout(nums);
  const geometry = buildFloydGeometry(layout, nums);
  const steps: AlgorithmStep[] = [];
  const visitedEdges = new Set<number>();
  // 只有链上真实存在的下标才有出边：不在 path 上的下标根本不参与遍历。
  const chain = layout.path;
  const edgesView = (active: number[] = []) => graphEdges(chain, nums, { visited: visitedEdges, active });
  const graph = (snapshot: Snapshot) => graphNodes({ geometry, nums, ...snapshot });

  const add = (
    step: Pick<AlgorithmStep, 'title' | 'description' | 'operation' | 'narration' | 'binding'>,
    nodes: CanvasNode[],
    extras: {
      edges: AlgorithmStep['frame']['edges'];
      arrows?: AlgorithmStep['frame']['arrows'];
      labels?: CanvasLabel[];
      metrics?: AlgorithmStep['frame']['metrics'];
      notes?: string[];
    }
  ) => {
    steps.push({
      id: steps.length,
      ...step,
      frame: frameOf({
        nodes,
        edges: extras.edges,
        arrows: extras.arrows,
        labels: extras.labels,
        metrics: extras.metrics,
        notes: extras.notes
      })
    });
  };

  // 0. 建立函数图：数组格子、下标节点与 i → nums[i] 的边一起出现
  add(
    {
      title: '初始化：把数组看成链表',
      description: '格子是 nums[i]，圆点是下标；每个下标 i 指向 nums[i]，重复值会让链出现环。',
      operation: 'init',
      narration:
        '先把图建起来：格子记录数组值，圆点是下标，每条边写的是 nums[i]；重复值会让两个下标指向同一个圆点，于是链绕成了一个环。',
      binding: { anchorIds: ['init'], variables: { slow: 0, fast: 0 } }
    },
    graph({ nodeStatus: { 0: 'current' } }),
    {
      edges: edgesView(),
      labels: [callout('start', 'n0', '起点 下标 0', 'slow 与 fast 都从这里出发')],
      metrics: [
        { label: '链上节点', value: chain.length },
        { label: '环长 C', value: layout.cycle.length },
        { label: 'nums.length', value: nums.length }
      ],
      notes: ['圆点 = 下标，格子 = 数组值']
    }
  );

  // 循环开始前的两句初始化
  const firstSlow = nums[0];
  add(
    {
      title: `slow 先走一步：0 → ${firstSlow}`,
      description: `slow = nums[0] = ${firstSlow}，进入循环前先走一条边。`,
      operation: 'move',
      narration: slowStepText(0, firstSlow),
      binding: { anchorIds: ['slow-1'], variables: { slow: firstSlow, fast: 0 } }
    },
    graph({ nodeStatus: statusesOf({}, { 0: 'visited', [firstSlow]: 'current' }), badges: pointerBadges({ s: firstSlow }) }),
    {
      edges: edgesView([0]),
      arrows: [pointerArrow('arrow-slow', geometry.nodes.get(0)!, geometry.nodes.get(firstSlow)!, 'slow 走 1 条边', 26)],
      metrics: [
        { label: 'slow', value: firstSlow },
        { label: 'fast', value: 0 },
        { label: '已走过的边', value: 1 }
      ]
    }
  );
  visitedEdges.add(0);
  let slow = firstSlow;

  let fast = 0;
  const fastMiddle = nums[fast];
  add(
    {
      title: `fast 第一条边：0 → ${fastMiddle}`,
      description: `fast 先读 nums[0] = ${fastMiddle}，这是两条边中的第一条。`,
      operation: 'read',
      narration: `fast 每轮走两条边，但代码一次只读一层：先读到 ${fastMiddle}，再从这里读出第二条边。`,
      binding: { anchorIds: ['fast-2'], variables: { slow, fast: fastMiddle } }
    },
    graph({ nodeStatus: statusesOf({}, { 0: 'visited', [fastMiddle]: 'current' }), badges: { [slow]: 's', [fastMiddle]: 'f' } }),
    {
      edges: edgesView([fast]),
      arrows: [pointerArrow('arrow-fast-1', geometry.nodes.get(fast)!, geometry.nodes.get(fastMiddle)!, 'fast 第 1 条边', -26)],
      metrics: [
        { label: 'slow', value: slow },
        { label: 'fast 中间值', value: fastMiddle },
        { label: '已走过的边', value: visitedEdges.size + 1 }
      ]
    }
  );
  const fastNext = nums[fastMiddle];
  add(
    {
      title: `fast 第二条边：${fastMiddle} → ${fastNext}`,
      description: `fast 再读 nums[${fastMiddle}] = ${fastNext}，两条边走完。`,
      operation: 'move',
      narration: fastStepText(fast, fastMiddle, fastNext, 0),
      binding: { anchorIds: ['fast-2'], variables: { slow, fast: fastNext } }
    },
    graph({ nodeStatus: statusesOf({}, { [fastMiddle]: 'visited', [fastNext]: 'current' }), badges: { [slow]: 's', [fastNext]: 'f' } }),
    {
      edges: edgesView([fastMiddle]),
      arrows: [pointerArrow('arrow-fast-2', geometry.nodes.get(fastMiddle)!, geometry.nodes.get(fastNext)!, 'fast 第 2 条边', -26)],
      metrics: [
        { label: 'slow', value: slow },
        { label: 'fast', value: fastNext },
        { label: '已走过的边', value: visitedEdges.size + 2 }
      ]
    }
  );
  visitedEdges.add(fast);
  visitedEdges.add(fastMiddle);
  fast = fastNext;

  let round = 0;
  const maxRounds = nums.length * 2 + 4;
  while (slow !== fast && round < maxRounds) {
    round += 1;
    add(
      {
        title: `第 ${round} 轮：比较 ${slow} 与 ${fast}`,
        description: `slow = ${slow}、fast = ${fast}，位置不同，继续移动。`,
        operation: 'compare',
        narration: compareText(layout, slow, fast, round),
        binding: { anchorIds: ['while'], variables: { slow, fast, round } }
      },
      graph({ nodeStatus: statusesOf({}, { [slow]: 'current', [fast]: 'compare' }), badges: pointerBadges({ s: slow, f: fast }) }),
      {
        edges: edgesView(),
        labels: [callout('round', `n${fast}`, `第 ${round} 轮`, `${slow} ≠ ${fast}，继续追及`)],
        metrics: [
          { label: 'slow', value: slow },
          { label: 'fast', value: fast },
          { label: '轮次', value: round }
        ]
      }
    );

    const nextSlow = nums[slow];
    add(
      {
        title: `slow 前进：${slow} → ${nextSlow}`,
        description: `slow 读 nums[${slow}] = ${nextSlow}，走一条边。`,
        operation: 'move',
        narration: slowStepText(slow, nextSlow),
        binding: { anchorIds: ['slow-step'], variables: { slow: nextSlow, fast, round } }
      },
      graph({ nodeStatus: statusesOf({}, { [slow]: 'visited', [nextSlow]: 'current' }), badges: pointerBadges({ s: nextSlow, f: fast }) }),
      {
        edges: edgesView([slow]),
        arrows: [pointerArrow('arrow-slow', geometry.nodes.get(slow)!, geometry.nodes.get(nextSlow)!, 'slow 走 1 条边', 26)],
        metrics: [
          { label: 'slow', value: nextSlow },
          { label: 'fast', value: fast },
          { label: '轮次', value: round }
        ]
      }
    );
    visitedEdges.add(slow);
    slow = nextSlow;

    const middle = nums[fast];
    const nextFast = nums[middle];
    add(
      {
        title: `fast 前进：${fast} → ${middle} → ${nextFast}`,
        description: `fast 连续走两条边：${fast} → ${middle} → ${nextFast}。`,
        operation: 'move',
        narration: fastStepText(fast, middle, nextFast, round),
        binding: { anchorIds: ['fast-step'], variables: { slow, fast: nextFast, round } }
      },
      graph({
        nodeStatus: statusesOf({}, { [fast]: 'visited', [middle]: 'visited', [nextFast]: 'current' }),
        badges: pointerBadges({ s: slow, f: nextFast })
      }),
      {
        edges: edgesView([fast, middle]),
        arrows: [
          pointerArrow('arrow-fast-1', geometry.nodes.get(fast)!, geometry.nodes.get(middle)!, 'fast 第 1 条边', -30),
          pointerArrow('arrow-fast-2', geometry.nodes.get(middle)!, geometry.nodes.get(nextFast)!, 'fast 第 2 条边', -30)
        ],
        metrics: [
          { label: 'slow', value: slow },
          { label: 'fast', value: nextFast },
          { label: '轮次', value: round }
        ]
      }
    );
    visitedEdges.add(fast);
    visitedEdges.add(middle);
    fast = nextFast;
  }

  // 相遇：确定在环内，但相遇点未必是入口
  const meet = slow;
  add(
    {
      title: `相遇于 ${meet}`,
      description: `slow 与 fast 都停在 ${meet}：确定链上有环，但这里未必是环入口。`,
      operation: 'compare',
      narration: `slow = fast = ${meet}，第一阶段结束；相遇只说明进了环，下一步换桩去找入口。`,
      binding: { anchorIds: ['meet'], variables: { slow: 0, fast: meet } }
    },
    graph({ nodeStatus: statusesOf({}, { [meet]: 'current' }), badges: { [meet]: '相遇' } }),
    {
      edges: edgesView(),
      labels: [callout('meet', `n${meet}`, `相遇点 ${meet}`, '相遇 ≠ 环入口，下一步换桩')],
      metrics: [
        { label: '相遇点', value: meet },
        { label: '环长 C', value: layout.cycle.length },
        { label: '第一阶段轮次', value: round }
      ]
    }
  );

  let pre1 = 0;
  let pre2 = meet;
  const distances = distanceExplanation(layout, meet);
  add(
    {
      title: '换桩：pre1 回到起点',
      description: `pre1 从 0 出发，pre2 留在相遇点 ${meet}，两个指针等速各走一条边。`,
      operation: 'init',
      narration: `起点到入口约 ${distances.prefixDistance} 步，相遇点沿环回到入口约 ${distances.cycleDistance} 步；等速前进时两者会同时补齐这段差，在入口重逢。`,
      binding: { anchorIds: ['meet'], variables: { pre1: 0, pre2: meet } }
    },
    graph({ nodeStatus: statusesOf({}, { 0: 'current', [meet]: 'compare' }), badges: pointerBadges({ p1: 0, p2: meet }) }),
    {
      edges: edgesView(),
      labels: [callout('anchor', 'n0', '起点 pre1', `pre2 留在相遇点 ${meet}`)],
      metrics: [
        { label: 'pre1', value: 0 },
        { label: 'pre2', value: meet },
        { label: '起点到入口', value: distances.prefixDistance }
      ]
    }
  );

  let phase2Round = 0;
  while (pre1 !== pre2 && phase2Round < maxRounds) {
    phase2Round += 1;
    // 第二阶段的焦点放在环内指针 pre2 上：pre1 常在前缀，用它做对比色即可。
    add(
      {
        title: `第二阶段第 ${phase2Round} 轮：比较 ${pre1} 与 ${pre2}`,
        description: `pre1 = ${pre1}、pre2 = ${pre2}，位置不同，继续同步前进。`,
        operation: 'compare',
        narration: syncCompareText(layout.entry, pre1, pre2, phase2Round),
        binding: { anchorIds: ['phase2'], variables: { pre1, pre2, round: phase2Round } }
      },
      graph({ nodeStatus: statusesOf({}, { [pre1]: 'compare', [pre2]: 'current' }), badges: pointerBadges({ p1: pre1, p2: pre2 }) }),
      {
        edges: edgesView(),
        labels: [callout('phase2-round', `n${pre2}`, `环内追赶第 ${phase2Round} 轮`, '两指针等速，剩余距离同步缩短')],
        metrics: [
          { label: 'pre1', value: pre1 },
          { label: 'pre2', value: pre2 },
          { label: '第几轮', value: phase2Round }
        ]
      }
    );

    const nextPre1 = nums[pre1];
    const nextPre2 = nums[pre2];
    add(
      {
        title: `同步前进：${pre1} → ${nextPre1}，${pre2} → ${nextPre2}`,
        description: 'pre1 与 pre2 各沿一条边前进，速度相同。',
        operation: 'move',
        narration: `${syncStepText('pre1', pre1, nextPre1)}；${syncStepText('pre2', pre2, nextPre2)}；两者走过的边数始终相同。`,
        binding: { anchorIds: ['sync-step', 'sync-step-2'], variables: { pre1: nextPre1, pre2: nextPre2 } }
      },
      graph({
        nodeStatus: statusesOf({}, { [pre1]: 'visited', [pre2]: 'compare', [nextPre2]: 'current' }),
        badges: pointerBadges({ p1: nextPre1, p2: nextPre2 })
      }),
      {
        edges: edgesView([pre1, pre2]),
        arrows: [
          pointerArrow('arrow-pre1', geometry.nodes.get(pre1)!, geometry.nodes.get(nextPre1)!, 'pre1 走 1 条边', 22),
          pointerArrow('arrow-pre2', geometry.nodes.get(pre2)!, geometry.nodes.get(nextPre2)!, 'pre2 走 1 条边', -22)
        ],
        metrics: [
          { label: 'pre1', value: nextPre1 },
          { label: 'pre2', value: nextPre2 },
          { label: '第几轮', value: phase2Round }
        ]
      }
    );
    visitedEdges.add(pre1);
    visitedEdges.add(pre2);
    pre1 = nextPre1;
    pre2 = nextPre2;
  }

  const duplicate = layout.entry;
  const occurrences = nums.filter((value) => value === duplicate).length;
  add(
    {
      title: `返回 ${duplicate}`,
      description: `两指针在环入口 ${duplicate} 重逢，入口下标就是重复值。`,
      operation: 'done',
      narration: `pre1 与 pre2 在 ${duplicate} 重逢；数组里有 ${occurrences} 个下标都等于 ${duplicate}，所以重复值是 ${duplicate}。`,
      binding: { anchorIds: ['return'], variables: { result: duplicate } }
    },
    graph({
      nodeStatus: statusesOf({}, { [duplicate]: 'done' }),
      cellStatus: nums.reduce<Record<number, NodeStatus>>((acc, value, index) => {
        if (value === duplicate) acc[index] = 'done';
        return acc;
      }, {}),
      sublabels: { [duplicate]: `nums[${duplicate}]=${duplicate} 是重复值` }
    }),
    {
      edges: edgesView(),
      labels: [callout('result', `n${duplicate}`, `环入口 ${duplicate}`, `${occurrences} 个下标都指向这里，所以它重复`)],
      metrics: [
        { label: '重复值', value: duplicate },
        { label: '出现次数', value: occurrences },
        { label: '返回值', value: duplicate }
      ],
      notes: ['环入口 = 重复值']
    }
  );

  return steps;
}

/** 第二阶段需要的轮次数：从相遇点沿环走到入口的边数。 */
export function entryPhaseRounds(layout: CycleLayout, meet: number): number {
  return cycleGap(layout, meet, layout.entry) ?? 0;
}

export const FLOYD_PHASE_ANCHORS = PHASE1_ANCHOR;
