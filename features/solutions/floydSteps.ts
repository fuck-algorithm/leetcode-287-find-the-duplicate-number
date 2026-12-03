import type { AlgorithmStep, CanvasArrow, CanvasLabel, MetricItem, NodeStatus } from '../../types';
import { buildCycleLayout } from './layout';
import { buildCellBoard, cellNodes, jumpEndpoints, type CellBoard } from './cellBoard';
import { callout, frameOf } from './frame-helpers';
import type { CycleLayout, Nums } from './types';

export { buildCellBoard };

interface BoardState {
  statuses?: Record<number, NodeStatus>;
  badges?: Record<number, string>;
  visitedEdges?: Set<number>;
  activeEdges?: number[];
  sublabels?: Record<number, string>;
}

/**
 * 弧线：从格子 i 的上边缘出发，落到格子 nums[i] 的上边缘。
 * 向右跳的弧线拱在上方，向左跳的弯在下方；同一格的自环画成一个小半圆。
 * 用 curve 控制凸起方向与高度，峰值约等于传入的 peak。
 */
function jumpArrow(board: CellBoard, from: number, to: number, text: string, status: 'idle' | 'visited' | 'active'): CanvasArrow {
  const jump = board.jumps.find((item) => item.from === from);
  const peak = jump?.arcHeight ?? 90;
  const endpoints = jumpEndpoints(board, jump!);
  const stroke = { active: 2.8, visited: 2, idle: 1.4 }[status];
  const kind: CanvasArrow['kind'] = status === 'active' ? 'transfer' : status === 'visited' ? 'flow' : 'pointer';
  // 自环与普通弧线都按端点计算弯曲量：向右的弧线上拱，向左的下弯，
  // 这样箭头始终落在格子边缘，不会插进数字里。
  const direction = to >= from ? 1 : -1;
  return {
    id: `jump-${from}`,
    from: endpoints.from,
    to: endpoints.to,
    curve: from === to ? -peak : -direction * peak,
    text,
    kind,
    labelPosition: 0.5,
    labelOffset: { x: 0, y: -14 },
    width: stroke
  };
}

function arrowsOf(board: CellBoard, nums: Nums, visibleEdges: Set<number>, activeEdges: number[]): CanvasArrow[] {
  const chain = new Set(board.cells.keys());
  return nums.flatMap((to, from) => {
    if (!chain.has(from) || (!visibleEdges.has(from) && !activeEdges.includes(from))) {
      return [];
    }
    const active = activeEdges.includes(from);
    // 历史路线只保留淡色弧线；仅当前这一步的弧线显示起点和落点，避免标签越积越多。
    const arrow = jumpArrow(board, from, to, active ? `${from} → ${to}` : '', active ? 'active' : 'visited');
    return [active ? arrow : { ...arrow, text: undefined }];
  });
}

/**
 * 快慢指针分镜：以“一排格子 + 跳跃弧线”为主视觉。
 * 每个格子里的数字就是 nums[i]，也就是下一步要跳到的格子编号；
 * 弧线把数组变成一条带环的链，重复值会让两条弧线落进同一个格子。
 */
export function buildFloydSteps(nums: Nums): AlgorithmStep[] {
  const layout = buildCycleLayout(nums);
  const chain = layout.path;
  const steps: AlgorithmStep[] = [];
  const visitedEdges = new Set<number>();
  const revealedEdges = new Set<number>();

  const add = (
    step: Pick<AlgorithmStep, 'title' | 'description' | 'operation' | 'narration' | 'binding'>,
    state: BoardState,
    extras: { labels?: CanvasLabel[]; metrics?: MetricItem[]; notes?: string[] } = {}
  ) => {
    const activeEdges = state.activeEdges ?? [];
    const boardView = buildCellBoard(nums, {
      statuses: state.statuses,
      badges: state.badges,
      sublabels: state.sublabels,
      edgeStatus: new Map(
        chain.map((from) => [
          from,
          (activeEdges.includes(from) ? 'active' : visitedEdges.has(from) ? 'visited' : 'idle') as 'idle' | 'visited' | 'active'
        ])
      )
    });
    steps.push({
      id: steps.length,
      ...step,
      frame: frameOf({
        nodes: cellNodes(nums, boardView),
        edges: [],
        arrows: arrowsOf(boardView, nums, revealedEdges, activeEdges),
        labels: extras.labels ?? [],
        metrics: extras.metrics,
        notes: [
          '读图：格子位置是下标；格子里的数字是下一跳目标',
          ...(extras.notes ?? [])
        ]
      })
    });
  };

  // 阅读规则放在格子上方空白处（目标为最右侧格子、位置 bottom），不遮挡任何弧线。
  const layoutIntro = [
    callout('read-rule', 'a4', '怎么读这张图', '格子里的数字 = 下一步要跳到的格子编号', 'bottom', 'accent')
  ];
  // 入场只揭示起点的一条出边；其余路线跟随指针逐步出现，避免一开始就铺满弧线。
  revealedEdges.add(0);

  // 0. 建图：格子 + 全部弧线
  add(
    {
      title: '先读规则：格子里的数就是下一站',
      description: '从格子 0 开始，只看这一格写的数字，再沿唯一的弧线前进一步。',
      operation: 'init',
      narration:
        `每个格子里存的是下一格编号：格子 0 写着 ${nums[0]}，所以从 0 只能跳到 ${nums[0]}。先沿这条路线走一遍，再看重复值怎样让路线绕回去。`,
      binding: { anchorIds: ['init'], variables: { slow: 0, fast: 0 } }
    },
    { statuses: { 0: 'current' }, badges: { 0: 'slow=fast' } },
    {
      labels: layoutIntro,
      notes: ['起点 → 下一格：先看格子里的数，再沿弧线跳转'],
      metrics: [
        { label: '格子数', value: nums.length },
        { label: '链长', value: chain.length },
        { label: '环长 C', value: layout.cycle.length }
      ]
    }
  );

  // 逐边展开从 0 出发的路径；最后一边回到已访问格子时，观众能在画面上看到环闭合。
  const entrySources = cellsWithValue(nums, layout.entry);
  chain.forEach((from, order) => {
    const to = nums[from];
    const closesCycle = to === layout.entry && order === chain.length - 1;
    revealedEdges.add(from);
    add(
      {
        title: closesCycle ? `闭环：格子 ${from} 又跳回 ${to}` : `沿路线前进一步：${from} → ${to}`,
        description: closesCycle
          ? `从格子 ${from} 继续跳会回到走过的格子 ${to}，路线因此形成环。`
          : `格子 ${from} 写着 ${to}，所以下一站是格子 ${to}。`,
        operation: 'visit',
        narration: closesCycle
          ? `沿着箭头走到格子 ${from}，它写着 ${to}；这次跳回已经走过的格子 ${to}，所以路线从这里开始重复，形成一个环。`
          : `现在只跟这一条箭头：格子 ${from} 里的数是 ${to}，因此下一站是格子 ${to}；沿路线继续向前。`,
        binding: { anchorIds: ['init'], variables: { from, to, entry: layout.entry } }
      },
      {
        statuses: { [from]: 'visited', [to]: 'current' },
        badges: closesCycle ? { [to]: '入口' } : { [to]: '下一站' },
        sublabels: closesCycle ? { [to]: `从 0 走 ${layout.prefix.length} 步到这里` } : undefined,
        activeEdges: [from]
      },
      {
        labels: closesCycle
          ? [callout('cycle-entry', `a${layout.entry}`, `环入口 ${layout.entry}`, `格子 ${entrySources.join('、')} 都跳到这里`, 'top', 'accent')]
          : [],
        notes: ['格子位置代表下标；格子里的数和箭头终点都是下一格编号'],
        metrics: [
          { label: '已展开跳转', value: order + 1 },
          { label: '当前格', value: to },
          { label: '环长 C', value: layout.cycle.length }
        ]
      }
    );
  });

  // 第一阶段：slow 一步、fast 两步
  let slow = 0;
  let fast = 0;

  const moveSlow = (from: number, to: number, round: number) => {
    add(
      {
        title: `slow 跳一格：格子 ${from} 里是 ${to}`,
        description: `slow 读格子 ${from} 的数字 ${to}，跳过去。`,
        operation: 'move',
        narration: `slow 现在在格子 ${from}；读取这里的 ${to} 后，它沿唯一的出边跳到格子 ${to}${fast === to ? '，正好与 fast 相遇' : `，fast 暂时停在格子 ${fast}`}。`,
        binding: { anchorIds: [round === 0 ? 'slow-1' : 'slow-step'], variables: { slow: to, fast, round } }
      },
      {
        statuses:
          fast === to
            ? { [from]: 'visited', [to]: 'current' }
            : { [from]: 'visited', [to]: 'current', [fast]: 'compare' },
        badges: fast === to ? { [to]: 'slow=fast' } : { [to]: 'slow', [fast]: 'fast' },
        activeEdges: [from]
      },
      {
        metrics: [
          { label: 'slow', value: to },
          { label: 'fast', value: fast },
          { label: '轮次', value: round }
        ]
      }
    );
    visitedEdges.add(from);
    revealedEdges.add(from);
    slow = to;
  };

  const moveFast = (from: number, round: number, slowIndex: number) => {
    const middle = nums[from];
    const to = nums[middle];
    const anchorId = round === 0 ? 'fast-2' : 'fast-step';
    add(
      {
        title: `fast 读取第一跳：${from} → ${middle}`,
        description: `计算 nums[nums[${from}]] 时，先读到中间下标 ${middle}；fast 尚未更新。`,
        operation: 'read',
        narration: `第 ${round} 轮，代码先读取格子 ${from} 里的 ${middle}，作为下一次查表的下标；这只是中间值，fast 仍停在 ${from}，还没有完成赋值。`,
        binding: { anchorIds: [anchorId], variables: { slow: slowIndex, fast: from, middle, round } }
      },
      {
        statuses: slowIndex === from ? { [from]: 'current' } : { [from]: 'current', [slowIndex]: 'compare' },
        badges: slowIndex === from ? { [from]: 'slow=fast' } : { [from]: 'fast', [slowIndex]: 'slow' },
        activeEdges: [from]
      },
      { metrics: [{ label: 'slow', value: slowIndex }, { label: 'fast', value: from }, { label: '临时读取', value: middle }] }
    );
    visitedEdges.add(from);
    revealedEdges.add(from);

    add(
      {
        title: `fast 更新落点：${from} → ${to}`,
        description: `再用中间下标 ${middle} 查到 ${to}，fast 一次赋值后直接落在 ${to}。`,
        operation: 'move',
        narration: `第 ${round} 轮中，第一跳得到的 ${middle} 只是查表下标；代码再读格子 ${middle} 得到 ${to}，然后才把 fast 更新为 ${to}。因此 fast 一次更新跨过两条边，slow 只跨一条。`,
        binding: { anchorIds: [anchorId], variables: { slow: slowIndex, fast: to, round } }
      },
      {
        statuses: { [from]: 'visited', [to]: 'current', ...(to !== slowIndex ? { [slowIndex]: 'compare' as const } : {}) },
        badges: to === slowIndex ? { [to]: 'slow=fast' } : { [to]: 'fast', [slowIndex]: 'slow' },
        activeEdges: [from, middle]
      },
      { metrics: [{ label: 'slow', value: slowIndex }, { label: 'fast', value: to }, { label: '本轮还需跳', value: 0 }] }
    );
    visitedEdges.add(middle);
    revealedEdges.add(middle);
    fast = to;
  };

  // 代码里 while 之前先各走一次
  moveSlow(0, nums[0], 0);
  moveFast(0, 0, slow);

  let round = 0;
  const maxRounds = nums.length * 2 + 4;
  while (slow !== fast && round < maxRounds) {
    round += 1;
    add(
      {
        title: `第 ${round} 轮开始：fast 追上来了吗`,
        description: `slow 在格子 ${slow}，fast 在格子 ${fast}，位置不同，继续。`,
        operation: 'compare',
        narration: `slow 当前停在 ${slow}，fast 当前停在 ${fast}。${insideCycle(layout, slow, fast) ? `两者已在环里；fast 每轮实际多走一条边，沿环方向追近，当前相差 ${gap(layout, slow, fast)} 格。` : 'fast 还在前缀路上；进入环后，才开始沿环追近 slow。'} fast 的中间下标只是查表过程，不是停靠位置。`,
        binding: { anchorIds: ['while'], variables: { slow, fast, round } }
      },
      {
        statuses: { [slow]: 'current', [fast]: 'compare' },
        badges: { [slow]: 'slow', [fast]: 'fast' }
      },
      {
        metrics: [
          { label: 'slow', value: slow },
          { label: 'fast', value: fast },
          { label: '轮次', value: round }
        ]
      }
    );
    moveSlow(slow, nums[slow], round);
    moveFast(fast, round, slow);
  }

  // 相遇
  const meet = slow;
  add(
    {
      title: `相遇在格子 ${meet}`,
      description: 'slow 与 fast 落到同一个格子，说明链里有环，但这里未必是环入口。',
      operation: 'match',
      narration: `slow 和 fast 一起踩在格子 ${meet}：它们进了同一个环。相遇只是证明“有环”，环的入口还要用第二阶段去找。`,
      binding: { anchorIds: ['meet'], variables: { slow: 0, fast: meet } }
    },
    { statuses: { [meet]: 'current' }, badges: { [meet]: '相遇' } },
    {
      labels: [callout('meet', `a${meet}`, `相遇点：格子 ${meet}`, '相遇 ≠ 环入口，下一步换桩', 'bottom', 'warning')],
      metrics: [
        { label: '相遇点', value: meet },
        { label: '环长 C', value: layout.cycle.length },
        { label: '第二阶段轮次', value: gap(layout, meet, layout.entry) }
      ]
    }
  );

  // 第二阶段：pre1 从 0 出发，pre2 留在相遇点，等速前进
  let pre1 = 0;
  let pre2 = meet;
  const prefixDistance = layout.prefix.length;
  const meetToEntryDistance = gap(layout, meet, layout.entry);
  const entryToMeetDistance = (layout.cycle.length - meetToEntryDistance) % layout.cycle.length;
  add(
    {
      title: '换桩：一个回到格子 0，一个留在相遇点',
      description: `pre1 回到格子 0，pre2 留在相遇格子 ${meet}；之后各走一步，在入口重逢。`,
      operation: 'init',
      narration: `看画面上的距离：起点到入口 a=${prefixDistance} 步；入口沿环到相遇点 b=${entryToMeetDistance} 步；环长 C=${layout.cycle.length}。相遇时 fast 比 slow 多走了整圈，所以 a+b=${prefixDistance + entryToMeetDistance}=${Math.round((prefixDistance + entryToMeetDistance) / layout.cycle.length)}C。也就是相遇点再走 a 步会和起点指针同时到入口。`,
      binding: { anchorIds: ['phase2'], variables: { pre1: 0, pre2: meet } }
    },
    {
      statuses: meet === 0 ? { 0: 'current' } : { 0: 'current', [meet]: 'compare' },
      badges: meet === 0 ? { 0: 'pre1=pre2' } : { 0: 'pre1', [meet]: 'pre2' }
    },
    {
      labels: [
        callout('anchor', 'a0', 'pre1 回到起点', `a=${prefixDistance} 步到入口 ${layout.entry}`),
        callout('meet-distance', `a${meet}`, `pre2 留在相遇点 ${meet}`, `入口沿环到此 b=${entryToMeetDistance} 步`, 'top', 'warning')
      ],
      metrics: [
        { label: 'pre1', value: 0 },
        { label: 'pre2', value: meet },
        { label: '环长 C', value: layout.cycle.length }
      ]
    }
  );

  let phase2Round = 0;
  while (pre1 !== pre2 && phase2Round < maxRounds) {
    phase2Round += 1;
    const next1 = nums[pre1];
    const next2 = nums[pre2];
    const movePhasePointer = (pointer: 'pre1' | 'pre2', from: number, to: number, stationary: number) => {
      const nextPointers = pointer === 'pre1' ? { pre1: to, pre2: stationary } : { pre1: stationary, pre2: to };
      const landedTogether = to === stationary;
      const badges = landedTogether
        ? { [to]: 'pre1=pre2' }
        : pointer === 'pre1'
          ? { [to]: 'pre1', [stationary]: 'pre2' }
          : { [stationary]: 'pre1', [to]: 'pre2' };
      add(
        {
          title: `第二阶段第 ${phase2Round} 轮：${pointer} 跳一格`,
          description: `${pointer} 从格子 ${from} 跳到格子 ${to}；另一个指针停在格子 ${stationary}。`,
          operation: 'move',
          narration: `第二阶段第 ${phase2Round} 轮，${pointer} 读取格子 ${from} 里的 ${to}，沿这条弧线前进一步；另一个指针暂时不动，因此这一步只看清 ${pointer} 的移动。`,
          binding: {
            anchorIds: [pointer === 'pre1' ? 'sync-step' : 'sync-step-2'],
            variables: nextPointers
          }
        },
        {
          statuses: landedTogether
            ? { [from]: 'visited', [to]: 'current' }
            : { [from]: 'visited', [to]: 'current', [stationary]: 'compare' },
          badges,
          activeEdges: [from]
        },
        {
          metrics: [
            { label: 'pre1', value: nextPointers.pre1 },
            { label: 'pre2', value: nextPointers.pre2 },
            { label: '第几轮', value: phase2Round }
          ]
        }
      );
      visitedEdges.add(from);
      revealedEdges.add(from);
    };
    movePhasePointer('pre1', pre1, next1, pre2);
    movePhasePointer('pre2', pre2, next2, next1);
    pre1 = next1;
    pre2 = next2;
  }

  // 答案：两个格子写着同一个数字，都指向同一个格子
  const duplicate = layout.entry;
  const sources = cellsWithValue(nums, duplicate);
  add(
    {
      title: `答案：重复值 ${duplicate}`,
      description: `数组里有 ${sources.length} 个格子写着 ${duplicate}，它们都跳到格子 ${duplicate}，所以 ${duplicate} 出现了多次。`,
      operation: 'done',
      narration: `看格子 ${sources.join(' 和 ')}：它们都写着 ${duplicate}，因此都跳到格子 ${duplicate}。同一个数字出现在多个位置，重复值就是 ${duplicate}。`,
      binding: { anchorIds: ['return'], variables: { result: duplicate } }
    },
    {
      statuses: {
        [duplicate]: 'done',
        ...Object.fromEntries(sources.map((index) => [index, 'done' as NodeStatus]))
      },
      badges: Object.fromEntries(sources.map((index) => [index, '重复'])),
      sublabels: Object.fromEntries(sources.map((index) => [index, `也跳到 ${duplicate}`]))
    },
    {
      labels: [
        callout('result', `a${duplicate}`, `重复值 ${duplicate}`, `${sources.length} 个格子都写着 ${duplicate}`, 'top', 'accent')
      ],
      metrics: [
        { label: '重复值', value: duplicate },
        { label: '出现次数', value: sources.length },
        { label: '返回值', value: duplicate }
      ],
      notes: ['环入口 = 重复值']
    }
  );

  return steps;
}

function insideCycle(layout: CycleLayout, slow: number, fast: number): boolean {
  return layout.cycle.includes(slow) && layout.cycle.includes(fast);
}

function gap(layout: CycleLayout, slow: number, fast: number): number {
  return (layout.cycle.indexOf(fast) - layout.cycle.indexOf(slow) + layout.cycle.length) % layout.cycle.length;
}

function cellsWithValue(nums: Nums, value: number): number[] {
  return nums.reduce<number[]>((acc, item, index) => {
    if (item === value) acc.push(index);
    return acc;
  }, []);
}
