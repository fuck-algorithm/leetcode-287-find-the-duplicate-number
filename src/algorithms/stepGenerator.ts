import type { AlgorithmStep, CanvasState, ArrayElement, LinkedListNode } from '../types';

// 计算数组元素位置
function calculateArrayPositions(nums: number[], startX: number, startY: number, cellWidth: number): ArrayElement[] {
  return nums.map((value, index) => ({
    index,
    value,
    x: startX + index * cellWidth,
    y: startY,
    highlighted: false,
    visited: false,
  }));
}

// 计算链表节点位置（环形布局）
function calculateLinkedListPositions(nums: number[]): LinkedListNode[] {
  const nodes: LinkedListNode[] = [];
  const visited = new Set<number>();
  const positions: { [key: number]: { x: number; y: number } } = {};
  
  // 找出链表路径
  const path: number[] = [];
  let current = 0;
  while (!visited.has(current) && current < nums.length) {
    visited.add(current);
    path.push(current);
    current = nums[current];
  }
  
  // 找到环的部分
  const cycleStartIdx = path.indexOf(current);
  const preCycle = path.slice(0, cycleStartIdx);
  const cycle = cycleStartIdx >= 0 ? path.slice(cycleStartIdx) : [];
  
  // 布局前环部分（水平排列）
  const preCycleStartX = 300;
  const preCycleY = 205;
  preCycle.forEach((idx, i) => {
    positions[idx] = {
      x: preCycleStartX + i * 144,
      y: preCycleY,
    };
  });
  
  // 布局环部分（圆形排列）
  if (cycle.length > 0) {
    const cycleRadiusX = Math.max(168, cycle.length * 52);
    const cycleRadiusY = Math.max(126, cycle.length * 42);
    const cycleCenterX = preCycleStartX + preCycle.length * 144 + cycleRadiusX + 56;
    const cycleCenterY = 320;
    
    cycle.forEach((idx, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / cycle.length;
      positions[idx] = {
        x: cycleCenterX + cycleRadiusX * Math.cos(angle),
        y: cycleCenterY + cycleRadiusY * Math.sin(angle),
      };
    });
  }
  
  // 创建节点
  for (const idx of path) {
    const pos = positions[idx];
    nodes.push({
      id: `node-${idx}`,
      value: nums[idx],
      x: pos.x,
      y: pos.y,
      highlighted: false,
      isInCycle: cycle.includes(idx),
      isCycleEntry: idx === current,
    });
  }
  
  return nodes;
}

// 生成算法步骤
export function generateSteps(nums: number[]): AlgorithmStep[] {
  const steps: AlgorithmStep[] = [];
  let stepId = 0;
  
  const arrayStartX = 140;
  const arrayStartY = 72;
  const cellWidth = 84;
  const linkedListCenterX = 700;
  
  // 计算链表节点位置
  const linkedListNodes = calculateLinkedListPositions(nums);

  // 创建基础画布状态
  const createBaseCanvasState = (): CanvasState => ({
    arrayElements: calculateArrayPositions(nums, arrayStartX, arrayStartY, cellWidth),
    linkedListNodes: linkedListNodes.map((node) => ({ ...node })),
    pointers: [],
    arrows: [],
    annotations: [],
    highlightedIndices: [],
    phase: 'cycle-detection',
    slow: 0,
    fast: 0,
  });
  
  // 步骤0：初始化
  const initState = createBaseCanvasState();
  initState.annotations.push({
    id: 'init-annotation',
    x: linkedListCenterX,
    y: 50,
    text: '将数组看作链表：nums[i] 表示节点 i 指向的下一个节点',
    color: '#666',
    fontSize: 14,
  });
  
  steps.push({
    id: stepId++,
    operation: 'init',
    narration: '把下标当作节点、把 nums[i] 当作下一条边；重复值会让不同下标汇入同一节点并形成环。',
    anchorIds: ['initialize'],
    description: '初始化：将数组看作链表，nums[i] 表示从节点 i 指向节点 nums[i]',
    codeLines: { java: [3, 4], python: [3, 4], golang: [2, 3], javascript: [2, 3] },
    variables: [
      { name: 'slow', value: 0, line: 3 },
      { name: 'fast', value: 0, line: 4 },
    ],
    canvasState: initState,
  });
  
  // 模拟算法执行
  let slow = 0;
  let fast = 0;
  
  // 每轮拆成慢指针一步、快指针两次跳转和一次相遇判断。
  let iteration = 0;
  const maxIterations = nums.length * 2; // 防止无限循环
  while (iteration < maxIterations) {
    const prevSlow = slow;
    const prevFast = fast;
    const nextSlow = nums[prevSlow];
    const fastMiddle = nums[prevFast];
    const nextFast = nums[fastMiddle];
    iteration++;

    const createMovementFrame = (slowIndex: number, fastIndex: number, focus: number[], label: string): CanvasState => {
      const state = createBaseCanvasState();
      state.slow = slowIndex;
      state.fast = fastIndex;
      state.pointers = [
        { name: 'slow', targetIndex: slowIndex, color: '#4CAF50', label: 'slow' },
        { name: 'fast', targetIndex: fastIndex, color: '#F44336', label: 'fast' },
      ];
      focus.forEach((index) => {
        state.arrayElements[index].highlighted = true;
        const node = state.linkedListNodes.find((item) => item.id === `node-${index}`);
        if (node) node.highlighted = true;
      });
      state.annotations.push({ id: `phase1-${iteration}`, x: linkedListCenterX, y: 50, text: label, color: '#1976D2', fontSize: 16 });
      return state;
    };

    const slowReadState = createMovementFrame(prevSlow, prevFast, [prevSlow], `第 ${iteration} 轮：读取 slow 当前节点`);
    steps.push({
      id: stepId++, operation: 'read', narration: `slow 当前位于索引 ${prevSlow}，读取 nums[${prevSlow}]，得到下一索引 ${nextSlow}；此帧只读值，指针还没有移动。`,
      anchorIds: ['slow-read'], description: `读取 nums[${prevSlow}] = ${nextSlow}`,
      codeLines: { java: [9], python: [8], golang: [8], javascript: [8] },
      variables: [{ name: 'slow', value: prevSlow, line: 9 }, { name: 'next', value: nextSlow, line: 9 }], canvasState: slowReadState,
    });
    slow = nextSlow;
    const slowState = createMovementFrame(slow, prevFast, [slow], `第 ${iteration} 轮：慢指针前进一步`);
    steps.push({
      id: stepId++, operation: 'move', narration: `slow 读取 nums[${prevSlow}] = ${nextSlow}，从索引 ${prevSlow} 沿一条边移到 ${nextSlow}；每轮只走一步。`,
      anchorIds: ['slow-loop-move'], description: `慢指针：${prevSlow} → ${nextSlow}`,
      codeLines: { java: [8, 9], python: [8, 9], golang: [7, 8], javascript: [7, 8] },
      variables: [{ name: 'slow', value: slow, line: 9 }, { name: 'fast', value: prevFast, line: 10 }], canvasState: slowState,
    });

    const fastReadOneState = createMovementFrame(slow, prevFast, [prevFast], `第 ${iteration} 轮：读取 fast 第 1 条边`);
    steps.push({
      id: stepId++, operation: 'read', narration: `fast 当前索引 ${prevFast}，读取 nums[${prevFast}] = ${fastMiddle}；这只是两次跳转中的第 1 次读取。`,
      anchorIds: ['fast-read-first'], description: `fast 读取 nums[${prevFast}] = ${fastMiddle}`,
      codeLines: { java: [10], python: [9], golang: [9], javascript: [9] },
      variables: [{ name: 'fast', value: prevFast, line: 10 }, { name: 'middle', value: fastMiddle, line: 10 }], canvasState: fastReadOneState,
    });
    const fastFirstState = createMovementFrame(slow, fastMiddle, [fastMiddle], `第 ${iteration} 轮：快指针第 1 步`);
    steps.push({
      id: stepId++, operation: 'move', narration: `fast 读取 nums[${prevFast}] = ${fastMiddle}，完成两步中的第 1 步；下一步从索引 ${fastMiddle} 继续。`,
      anchorIds: ['fast-first-hop'], description: `快指针第 1 步：${prevFast} → ${fastMiddle}`,
      codeLines: { java: [9], python: [9], golang: [8], javascript: [8] },
      variables: [{ name: 'slow', value: slow, line: 9 }, { name: 'fast', value: fastMiddle, line: 10 }], canvasState: fastFirstState,
    });

    const fastReadTwoState = createMovementFrame(slow, fastMiddle, [fastMiddle], `第 ${iteration} 轮：读取 fast 第 2 条边`);
    steps.push({
      id: stepId++, operation: 'read', narration: `fast 到达中间索引 ${fastMiddle} 后，读取 nums[${fastMiddle}] = ${nextFast}；第二次读取完成后，fast 才落到 ${nextFast}。`,
      anchorIds: ['fast-read-second'], description: `fast 读取 nums[${fastMiddle}] = ${nextFast}`,
      codeLines: { java: [10], python: [9], golang: [9], javascript: [9] },
      variables: [{ name: 'fast', value: fastMiddle, line: 10 }, { name: 'next', value: nextFast, line: 10 }], canvasState: fastReadTwoState,
    });
    fast = nextFast;
    const fastSecondState = createMovementFrame(slow, fast, [slow, fast], `第 ${iteration} 轮：快指针第 2 步`);
    steps.push({
      id: stepId++, operation: 'move', narration: `fast 再读取 nums[${fastMiddle}] = ${nextFast}，本轮完成两步；相比 slow 多走的一步会使它在环内逐渐追近。`,
      anchorIds: ['fast-second-hop'], description: `快指针第 2 步：${fastMiddle} → ${nextFast}`,
      codeLines: { java: [9], python: [9], golang: [8], javascript: [8] },
      variables: [{ name: 'slow', value: slow, line: 9 }, { name: 'fast', value: fast, line: 10 }], canvasState: fastSecondState,
    });

    const compareState = createMovementFrame(slow, fast, [slow, fast], `第 ${iteration} 轮：比较两个索引`);
    steps.push({
      id: stepId++, operation: 'compare', narration: slow === fast
        ? `slow = fast = ${slow}，两指针在环内相遇，第一阶段结束；这个位置还不一定是环入口。`
        : `slow = ${slow}、fast = ${fast}，索引不同，尚未相遇；再进行一轮移动和比较。`,
      anchorIds: ['slow-fast-compare'], description: slow === fast ? `在索引 ${slow} 相遇` : `索引 ${slow} ≠ ${fast}，继续寻找`,
      codeLines: { java: [8, 10], python: [8, 10], golang: [7, 9], javascript: [7, 9] },
      variables: [{ name: 'slow', value: slow, line: 8 }, { name: 'fast', value: fast, line: 8 }], canvasState: compareState,
    });
    if (slow === fast) break;
  }

  // 相遇点
  const meetState = createBaseCanvasState();
  meetState.slow = slow;
  meetState.fast = fast;
  meetState.meetingIndex = slow;
  meetState.pointers = [
    { name: 'slow', targetIndex: slow, color: '#4CAF50', label: 'slow' },
    { name: 'fast', targetIndex: fast, color: '#F44336', label: 'fast' },
  ];
  meetState.arrayElements[slow].highlighted = true;
  meetState.annotations.push({
    id: 'meet-point',
    x: linkedListCenterX,
    y: 50,
    text: `相遇点：位置 ${slow}，值为 ${nums[slow]}`,
    color: '#FF9800',
    fontSize: 16,
  });
  
  const meetNode = meetState.linkedListNodes.find(n => n.id === `node-${slow}`);
  if (meetNode) meetNode.highlighted = true;
  
  steps.push({
    id: stepId++,
    operation: 'compare',
    narration: `slow 与 fast 都停在索引 ${slow}，相遇证明已经进入环，但相遇点未必是环入口。`,
    anchorIds: ['slow-fast-equality'],
    description: `快慢指针在位置 ${slow} 相遇！`,
    codeLines: { java: [12, 13], python: [11, 12], golang: [11, 12], javascript: [11, 12] },
    variables: [
      { name: 'slow', value: slow, line: 12 },
      { name: 'fast', value: fast, line: 12 },
    ],
    canvasState: meetState,
  });
  
  // 第二阶段：找环入口
  let pre1 = 0;
  let pre2 = slow;
  
  const phase2StartState = createBaseCanvasState();
  phase2StartState.phase = 'entry-search';
  phase2StartState.pre1 = pre1;
  phase2StartState.pre2 = pre2;
  phase2StartState.meetingIndex = slow;
  phase2StartState.pointers = [
    { name: 'pre1', targetIndex: pre1, color: '#2f9e7d', label: 'pre1' },
    { name: 'pre2', targetIndex: pre2, color: '#e8b04b', label: 'pre2' },
  ];
  phase2StartState.arrayElements[pre1].highlighted = true;
  phase2StartState.arrayElements[pre2].highlighted = true;
  phase2StartState.annotations.push({
    id: 'phase2-start',
    x: linkedListCenterX,
    y: 50,
    text: '第二阶段：从起点和相遇点同时出发找环入口',
    color: '#1976D2',
    fontSize: 16,
  });
  
  const pre1Node = phase2StartState.linkedListNodes.find(n => n.id === `node-${pre1}`);
  const pre2Node = phase2StartState.linkedListNodes.find(n => n.id === `node-${pre2}`);
  if (pre1Node) pre1Node.highlighted = true;
  if (pre2Node) pre2Node.highlighted = true;
  
  steps.push({
    id: stepId++,
    operation: 'init',
    narration: `将 pre1 放回起点 0，pre2 留在相遇点 ${slow}；两者同速前进会在环入口相遇。`,
    anchorIds: ['reset-pre1', 'keep-pre2'],
    description: `第二阶段开始：pre1从起点0出发，pre2从相遇点${slow}出发`,
    codeLines: { java: [13, 14], python: [12, 13], golang: [12, 13], javascript: [12, 13] },
    variables: [
      { name: 'pre1', value: pre1, line: 13 },
      { name: 'pre2', value: pre2, line: 14 },
    ],
    canvasState: phase2StartState,
  });
  
  // 第二阶段：pre1、pre2 各自移动并比较，突出“等速重逢”的原因。
  iteration = 0;
  while (pre1 !== pre2 && iteration < maxIterations) {
    const prevPre1 = pre1;
    const prevPre2 = pre2;
    const nextPre1 = nums[prevPre1];
    const nextPre2 = nums[prevPre2];
    iteration++;

    const createEntryFrame = (first: number, second: number, focus: number[], label: string): CanvasState => {
      const state = createBaseCanvasState();
      state.phase = 'entry-search';
      state.pre1 = first;
      state.pre2 = second;
      state.meetingIndex = slow;
      state.pointers = [
        { name: 'pre1', targetIndex: first, color: '#2f9e7d', label: 'pre1' },
        { name: 'pre2', targetIndex: second, color: '#e8b04b', label: 'pre2' },
      ];
      focus.forEach((index) => {
        state.arrayElements[index].highlighted = true;
        const node = state.linkedListNodes.find((item) => item.id === `node-${index}`);
        if (node) node.highlighted = true;
      });
      state.annotations.push({ id: `phase2-${iteration}`, x: linkedListCenterX, y: 50, text: label, color: '#1976D2', fontSize: 16 });
      return state;
    };

    const readPre1State = createEntryFrame(prevPre1, prevPre2, [prevPre1], `第 ${iteration} 轮：读取起点侧的下一条边`);
    steps.push({
      id: stepId++, operation: 'read', narration: `pre1 位于 ${prevPre1}，读取 nums[${prevPre1}] = ${nextPre1}，因此下一步将走到 ${nextPre1}。`,
      anchorIds: ['entry-pre1-read'], description: `pre1 读取 nums[${prevPre1}] = ${nextPre1}`,
      codeLines: { java: [16], python: [15], golang: [15], javascript: [15] },
      variables: [{ name: 'pre1', value: prevPre1, line: 16 }, { name: 'next', value: nextPre1, line: 16 }], canvasState: readPre1State,
    });
    pre1 = nextPre1;
    const firstMoveState = createEntryFrame(pre1, prevPre2, [pre1], `第 ${iteration} 轮：起点指针前进一步`);
    steps.push({
      id: stepId++, operation: 'move', narration: `pre1 读取 nums[${prevPre1}] = ${nextPre1}，从起点一侧沿一条边移到 ${nextPre1}。`,
      anchorIds: ['entry-pre1-move'], description: `pre1：${prevPre1} → ${nextPre1}`,
      codeLines: { java: [15, 16], python: [14, 15], golang: [14, 15], javascript: [14, 15] },
      variables: [{ name: 'pre1', value: pre1, line: 16 }, { name: 'pre2', value: prevPre2, line: 17 }], canvasState: firstMoveState,
    });

    const readPre2State = createEntryFrame(pre1, prevPre2, [prevPre2], `第 ${iteration} 轮：读取相遇点侧的下一条边`);
    steps.push({
      id: stepId++, operation: 'read', narration: `pre2 位于 ${prevPre2}，读取 nums[${prevPre2}] = ${nextPre2}，因此下一步将走到 ${nextPre2}。`,
      anchorIds: ['entry-pre2-read'], description: `pre2 读取 nums[${prevPre2}] = ${nextPre2}`,
      codeLines: { java: [17], python: [16], golang: [17], javascript: [17] },
      variables: [{ name: 'pre2', value: prevPre2, line: 17 }, { name: 'next', value: nextPre2, line: 17 }], canvasState: readPre2State,
    });
    pre2 = nextPre2;
    const secondMoveState = createEntryFrame(pre1, pre2, [pre2], `第 ${iteration} 轮：相遇点指针前进一步`);
    steps.push({
      id: stepId++, operation: 'move', narration: `pre2 读取 nums[${prevPre2}] = ${nextPre2}，也沿一条边移动；它与 pre1 保持相同步幅。`,
      anchorIds: ['entry-pre2-move'], description: `pre2：${prevPre2} → ${nextPre2}`,
      codeLines: { java: [17], python: [16], golang: [16], javascript: [16] },
      variables: [{ name: 'pre1', value: pre1, line: 16 }, { name: 'pre2', value: pre2, line: 17 }], canvasState: secondMoveState,
    });

    const compareState = createEntryFrame(pre1, pre2, [pre1, pre2], `第 ${iteration} 轮：检查是否重逢`);
    steps.push({
      id: stepId++, operation: 'compare', narration: pre1 === pre2
        ? `pre1 = pre2 = ${pre1}，两指针重逢于环入口；从起点到入口的距离正好等于相遇点回到入口的距离。`
        : `pre1 = ${pre1}、pre2 = ${pre2}，还未重逢；等速前进会逐步消去两段路径的距离差。`,
      anchorIds: ['entry-pointers-compare'], description: pre1 === pre2 ? `在环入口 ${pre1} 重逢` : `索引 ${pre1} ≠ ${pre2}，继续同步前进`,
      codeLines: { java: [15, 18], python: [14, 17], golang: [14, 17], javascript: [14, 17] },
      variables: [{ name: 'pre1', value: pre1, line: 15 }, { name: 'pre2', value: pre2, line: 15 }], canvasState: compareState,
    });
    if (pre1 === pre2) break;
  }
  
  // 找到重复数字 - 注意：pre1 就是重复的数字（环入口的索引）
  const resultState = createBaseCanvasState();
  // 高亮所有值等于 pre1 的数组元素
  resultState.arrayElements.forEach((elem, idx) => {
    if (elem.value === pre1) {
      elem.isResult = true;
      elem.highlighted = true;
    }
    // 也高亮索引为 pre1 的元素
    if (idx === pre1) {
      elem.highlighted = true;
    }
  });
  resultState.phase = 'complete';
  resultState.pre1 = pre1;
  resultState.pre2 = pre2;
  resultState.meetingIndex = slow;
  resultState.foundDuplicate = pre1;
  resultState.annotations.push({
    id: 'result',
    x: linkedListCenterX,
    y: 50,
    text: `找到重复数字：${pre1}`,
    color: '#4CAF50',
    fontSize: 20,
  });
  
  const resultNode = resultState.linkedListNodes.find(n => n.id === `node-${pre1}`);
  if (resultNode) {
    resultNode.highlighted = true;
    resultNode.isCycleEntry = true;
  }
  
  steps.push({
    id: stepId++,
    operation: 'done',
    narration: `两个同速指针在索引 ${pre1} 再次相遇；这个环入口对应重复值 ${pre1}。`,
    anchorIds: ['return-duplicate'],
    description: `找到重复数字：${pre1}（环的入口点）`,
    codeLines: { java: [19], python: [17], golang: [18], javascript: [18] },
    variables: [
      { name: 'pre1', value: pre1, line: 19 },
      { name: 'result', value: pre1, line: 19 },
    ],
    canvasState: resultState,
  });
  
  return steps;
}
