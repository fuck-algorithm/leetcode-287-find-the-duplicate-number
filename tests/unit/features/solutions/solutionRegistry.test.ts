import { describe, expect, it } from 'vitest';
import { buildStepsFor, createSolutionRegistry, DEFAULT_SAMPLE, parseOrDefault } from '../../../../features/solutions/registry';
import { parseNums, randomNums } from '../../../../features/solutions/validate';
import { anchorMapFromSource } from '../../../../features/solutions/codes';
import { buildCycleLayout } from '../../../../features/solutions/layout';

const VALID_INPUTS = ['[1,3,4,2,2]', '[3,1,3,4,2]', '[3,3,3,3,3]', '[2,5,9,6,9,3,8,9,7,1]', '1,3,4,2,2'];
const INVALID_INPUTS: Array<[string, string]> = [
  ['abc', '不是整数'],
  ['', '请输入'],
  ['[1,2]', '超出范围'],
  ['[1,3,4,2,5]', '超出范围'],
  ['[1,2,2,3,3]', '多个值重复'],
  ['[1.5,3,4,2,2]', '不是整数'],
  ['[1,3,4,2,2,0]', '超出范围'],
  ['[1,2,3,4,5,6,7,8,9,1,1,1,1]', '元素太多'],
  ['[1,3,4,2,2', '方括号'],
  ['{"a":1}', '数组']
];

describe('createSolutionRegistry', () => {
  const registry = createSolutionRegistry();

  it('includes both Floyd and value-range solutions', () => {
    expect(registry.map((solution) => solution.id)).toEqual(['floyd', 'value-range']);
    expect(registry.every((solution) => solution.steps.length > 0)).toBe(true);
  });

  it('every solution ships four language artifacts with anchor maps', () => {
    for (const solution of registry) {
      for (const language of ['java', 'python', 'go', 'javascript'] as const) {
        const artifact = solution.codes[language];
        expect(artifact.code.length).toBeGreaterThan(0);
        expect(Object.keys(artifact.anchorLineMap).length).toBeGreaterThan(5);
        // 锚点行必须真实存在于源码里，避免高亮错位
        const lines = artifact.code.split('\n').length;
        for (const anchors of Object.values(artifact.anchorLineMap)) {
          for (const line of anchors) {
            expect(line).toBeGreaterThan(0);
            expect(line).toBeLessThanOrEqual(lines);
          }
        }
      }
    }
  });

  it('anchors used by steps exist in every language', () => {
    for (const solution of registry) {
      for (const step of solution.steps) {
        for (const anchorId of step.binding.anchorIds) {
          for (const language of ['java', 'python', 'go', 'javascript'] as const) {
            expect(solution.codes[language].anchorLineMap[anchorId]).toBeDefined();
          }
        }
      }
    }
  });

  it('samples and random generator always pass validateInput', () => {
    for (const solution of registry) {
      for (const sample of solution.samples) {
        expect(solution.validateInput(sample.value).valid).toBe(true);
      }
      for (let round = 0; round < 30; round += 1) {
        expect(solution.validateInput(solution.generateRandom()).valid).toBe(true);
      }
    }
  });
});

describe('parseNums', () => {
  it.each(VALID_INPUTS)('accepts %s', (raw) => {
    const result = parseNums(raw);
    expect(result.valid).toBe(true);
    expect(Array.isArray(result.parsed)).toBe(true);
  });

  it.each(INVALID_INPUTS)('rejects %s with a readable error', (raw, keyword) => {
    const result = parseNums(raw);
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
    expect(result.error).toContain(keyword);
  });

  it('keeps parsed values for range errors so the previous frame can stay visible', () => {
    const result = parseNums('[1,2]');
    expect(result.valid).toBe(false);
    expect(result.parsed).toEqual([1, 2]);
  });

  it('randomNums produces the same duplicate invariant', () => {
    for (let round = 0; round < 20; round += 1) {
      const nums = JSON.parse(randomNums()) as number[];
      const counts = nums.reduce<Record<number, number>>((acc, value) => {
        acc[value] = (acc[value] ?? 0) + 1;
        return acc;
      }, {});
      expect(Object.values(counts).filter((count) => count > 1)).toHaveLength(1);
    }
  });
});

describe('step frames', () => {
  const allInputs = [...VALID_INPUTS, randomNums(), randomNums()];

  it('keeps node ids unique and references valid in every frame of both solutions', () => {
    for (const raw of allInputs) {
      for (const solutionId of ['floyd', 'value-range']) {
        const steps = buildStepsFor(solutionId, parseOrDefault(raw));
        for (const step of steps) {
          const ids = step.frame.nodes.map((node) => node.id);
          expect(new Set(ids).size).toBe(ids.length);
          const idSet = new Set(ids);
          for (const edge of step.frame.edges) {
            expect(idSet.has(edge.from)).toBe(true);
            expect(idSet.has(edge.to)).toBe(true);
          }
          for (const label of step.frame.labels) {
            expect(idSet.has(label.targetId)).toBe(true);
          }
        }
      }
    }
  });

  it('每个有焦点的步骤最多一个 current，且 compare 不超过两个', () => {
    for (const raw of allInputs) {
      const nums = parseOrDefault(raw);
      for (const solutionId of ['floyd', 'value-range']) {
        // 每对（输入，解法）只构建一次：分镜规模随输入增长，重复构建会让该用例超时。
        const steps = buildStepsFor(solutionId, nums);
        for (const step of steps) {
          const current = step.frame.nodes.filter((node) => node.status === 'current');
          const compare = step.frame.nodes.filter((node) => node.status === 'compare');
          expect(current.length).toBeLessThanOrEqual(1);
          expect(compare.length).toBeLessThanOrEqual(2);
          const isFinal = step.id === steps.length - 1;
          if (step.id > 0 && !isFinal) {
            expect(current.length).toBe(1);
          }
          if (isFinal) {
            const done = step.frame.nodes.filter((node) => node.status === 'done');
            expect(done.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('每一步都有 operation 与非空解说，相邻解说互不重复', () => {
    for (const solution of createSolutionRegistry()) {
      const narrations = new Set<string>();
      for (const step of solution.steps) {
        expect(step.operation).toBeTruthy();
        expect(step.narration && step.narration.length).toBeGreaterThan(10);
        expect(step.binding.anchorIds.length).toBeGreaterThan(0);
        expect(narrations.has(step.narration ?? '')).toBe(false);
        narrations.add(step.narration ?? '');
      }
    }
  });

  it('相邻步骤至少 60% 的元素位置不变（稳定布局）', () => {
    for (const solution of createSolutionRegistry()) {
      for (let index = 1; index < solution.steps.length; index += 1) {
        const previous = new Map(solution.steps[index - 1].frame.nodes.map((node) => [node.id, `${node.x},${node.y}`]));
        const current = solution.steps[index].frame.nodes;
        const reused = current.filter((node) => previous.has(node.id));
        const stable = reused.filter((node) => previous.get(node.id) === `${node.x},${node.y}`);
        expect(stable.length / current.length).toBeGreaterThanOrEqual(0.6);
      }
    }
  });

  it('Floyd 换桩帧展示当前输入的入口距离关系', () => {
    for (const nums of [[1, 3, 4, 2, 2], [3, 1, 3, 4, 2], [3, 3, 3, 3, 3]]) {
      const layout = buildCycleLayout(nums);
      const steps = buildStepsFor('floyd', nums);
      const meet = Number(steps.find((step) => step.operation === 'match')?.frame.metrics?.find((metric) => metric.label === '相遇点')?.value);
      const meetToEntry = (layout.cycle.indexOf(layout.entry) - layout.cycle.indexOf(meet) + layout.cycle.length) % layout.cycle.length;
      const entryToMeet = (layout.cycle.length - meetToEntry) % layout.cycle.length;
      const distanceFrame = steps.find((step) => step.title.startsWith('换桩'));
      const circles = (layout.prefix.length + entryToMeet) / layout.cycle.length;
      expect(distanceFrame?.narration).toContain(`起点到入口 a=${layout.prefix.length} 步`);
      expect(distanceFrame?.narration).toContain(`入口沿环到相遇点 b=${entryToMeet} 步`);
      expect(Number.isInteger(circles)).toBe(true);
      expect(distanceFrame?.narration).toContain(`a+b=${layout.prefix.length + entryToMeet}=${circles}C`);
    }
  });

  it('Floyd 只逐步揭示走过的弧线，且当前动作弧线有明确起终点', () => {
    const steps = buildStepsFor('floyd', parseOrDefault('[1,3,4,2,2]'));
    const initialArrows = steps[0].frame.arrows;
    expect(initialArrows).toHaveLength(1);
    expect(initialArrows[0].text).toBeUndefined();

    const routeReveal = steps[2];
    expect(routeReveal.operation).toBe('visit');
    expect(routeReveal.frame.arrows.length).toBeGreaterThan(steps[1].frame.arrows.length);
    const loopFrame = steps.find((step) => step.title.startsWith('闭环：'));
    expect(loopFrame?.operation).toBe('visit');
    expect(loopFrame?.frame.nodes.some((node) => node.status === 'current')).toBe(true);
    expect(loopFrame?.frame.labels.some((label) => label.text.includes('入口'))).toBe(true);

    const activeMove = steps.find((step) => step.title === 'slow 跳一格：格子 0 里是 1');
    expect(activeMove?.frame.arrows.filter((arrow) => arrow.text)).toHaveLength(1);
    expect(activeMove?.frame.arrows.find((arrow) => arrow.text)?.text).toBe('0 → 1');

    const compareFrame = steps.find((step) => step.operation === 'compare' && step.title.startsWith('第 1 轮开始'));
    expect(compareFrame?.narration).toContain('中间下标只是查表过程，不是停靠位置');

    const fastReads = steps.filter((step) => step.title.startsWith('fast 读取第一跳：'));
    const fastMoves = steps.filter((step) => step.title.startsWith('fast 更新落点：'));
    expect(fastReads[0].title).toBe('fast 读取第一跳：0 → 1');
    expect(fastReads[0].frame.nodes.find((node) => node.badge === 'fast')?.id).toBe('a0');
    expect(fastReads[0].frame.metrics?.find((metric) => metric.label === '临时读取')?.value).toBe(1);
    expect(fastMoves[0].title).toBe('fast 更新落点：0 → 3');
    expect(fastMoves[0].frame.nodes.find((node) => node.badge === 'fast')?.id).toBe('a3');
    expect(fastReads[0].frame.arrows.filter((arrow) => arrow.text)).toHaveLength(1);
    expect(fastMoves[0].frame.arrows.filter((arrow) => arrow.text)).toHaveLength(2);

    const secondPhaseMoves = steps.filter((step) => step.title.startsWith('第二阶段第 1 轮：'));
    expect(secondPhaseMoves.map((step) => step.title)).toEqual([
      '第二阶段第 1 轮：slow 跳一格',
      '第二阶段第 1 轮：fast 跳一格'
    ]);
    for (const step of secondPhaseMoves) {
      expect(step.frame.arrows.filter((arrow) => arrow.text)).toHaveLength(1);
      expect(step.frame.nodes.filter((node) => node.status === 'current')).toHaveLength(1);
    }
  });

  it('值域二分取到 mid 之后，每一帧都显示 mid 与 count', () => {
    const steps = buildStepsFor('value-range', parseOrDefault('[1,3,4,2,2]'));
    for (const step of steps) {
      const midMetric = step.frame.metrics?.find((metric) => metric.label === 'mid');
      const countMetric = step.frame.metrics?.find((metric) => metric.label === 'count');
      expect(midMetric).toBeDefined();
      expect(countMetric).toBeDefined();
      if (step.title.includes('初始化')) {
        expect(midMetric?.value).toBe('—');
      } else {
        expect(midMetric?.value).not.toBe('—');
        expect(countMetric?.value).not.toBe('—');
      }
    }
  });

  it('最后一帧给出正确答案', () => {
    for (const raw of allInputs.slice(0, 4)) {
      const nums = parseOrDefault(raw);
      const counts = nums.reduce<Record<number, number>>((acc, value) => {
        acc[value] = (acc[value] ?? 0) + 1;
        return acc;
      }, {});
      const answer = Number(Object.entries(counts).find(([, count]) => count > 1)?.[0]);
      for (const solutionId of ['floyd', 'value-range']) {
        const steps = buildStepsFor(solutionId, nums);
        const last = steps[steps.length - 1];
        expect(last.operation).toBe('done');
        expect(last.frame.metrics?.some((metric) => metric.value === answer)).toBe(true);
      }
    }
  });

  it('Floyd 分镜步骤数可控：样例1不超过 40 步', () => {
    expect(buildStepsFor('floyd', parseOrDefault(DEFAULT_SAMPLE)).length).toBeLessThanOrEqual(40);
  });

  // B04-C003 / B04-C007-R04：循环条件为假要能单步到达，不能从最后一轮直接跳 return。
  it('Floyd 两个阶段都在最后一轮后显式给出循环终止判断，且终止帧不提前移动指针', () => {
    for (const raw of VALID_INPUTS) {
      const steps = buildStepsFor('floyd', parseOrDefault(raw));
      const phase1Stop = steps.findIndex((step) => step.title.startsWith('第一阶段结束'));
      const matchIndex = steps.findIndex((step) => step.operation === 'match');
      const phase2Stop = steps.findIndex((step) => step.title.startsWith('第二阶段结束'));
      const doneIndex = steps.findIndex((step) => step.operation === 'done');

      expect(phase1Stop).toBeGreaterThan(-1);
      expect(phase1Stop).toBe(matchIndex - 1);
      expect(steps[phase1Stop].operation).toBe('compare');
      expect(steps[phase1Stop].binding.anchorIds).toContain('while');

      expect(phase2Stop).toBeGreaterThan(phase1Stop);
      expect(phase2Stop).toBe(doneIndex - 1);
      expect(steps[phase2Stop].operation).toBe('compare');
      expect(steps[phase2Stop].binding.anchorIds).toContain('phase2');

      // 终止帧只做条件判断：两个指针仍在最后落点，没有被再推一步。
      const phase2Last = steps[phase2Stop - 1].binding.variables;
      expect(steps[phase2Stop].binding.variables.slow).toBe(phase2Last.slow);
      expect(steps[phase2Stop].binding.variables.fast).toBe(phase2Last.fast);
    }
  });

  it('Floyd 第二阶段沿用代码里的 slow/fast，不发明 pre1/pre2', () => {
    for (const raw of VALID_INPUTS) {
      const steps = buildStepsFor('floyd', parseOrDefault(raw));
      const phase2 = steps.filter((step) => step.binding.anchorIds.some((id) => id === 'phase2' || id.startsWith('sync-step')));
      expect(phase2.length).toBeGreaterThan(0);
      for (const step of phase2) {
        expect(Object.keys(step.binding.variables).sort()).toEqual(['fast', 'slow']);
        expect(step.narration).not.toContain('pre1');
        expect(step.narration).not.toContain('pre2');
      }
    }
    expect(buildStepsFor('floyd', parseOrDefault(DEFAULT_SAMPLE)).some((step) => step.title.includes('pre1'))).toBe(false);
  });

  // B04-C011 / AC-023：read 不得夹带独立的 count 写回。
  it('值域二分把 mid 计算单独成 calculate 帧，且扫描读取与 count 写回分成两步', () => {
    for (const raw of VALID_INPUTS) {
      const steps = buildStepsFor('value-range', parseOrDefault(raw));
      const mids = steps.filter((step) => step.title.startsWith('取中点'));
      expect(mids.length).toBeGreaterThan(0);
      for (const step of mids) {
        expect(step.operation).toBe('calculate');
        expect(step.binding.anchorIds).toContain('mid');
        // calculate 帧不得提前开始扫描：count 尚未改变。
        expect(Number(step.frame.metrics?.find((metric) => metric.label === 'count')?.value)).toBe(0);
      }

      const updates = steps.filter((step) => step.operation === 'update' && step.title.startsWith('count 写回'));
      expect(updates.length).toBeGreaterThan(0);
      for (const update of updates) {
        const previous = steps[steps.indexOf(update) - 1];
        expect(previous.operation).toBe('read');
        expect(previous.title.startsWith('扫描 nums[')).toBe(true);
        // 读帧的 count 保持旧值，写回帧才出现加减一。
        expect(Number(previous.frame.metrics?.find((metric) => metric.label === 'count')?.value)).toBe(
          Number(update.frame.metrics?.find((metric) => metric.label === 'count')?.value) - 1
        );
        expect(update.binding.anchorIds).toContain('scan');
      }

      // 每个 count 写回帧都带算式旁注，读帧不夹带写回。
      for (const update of updates) {
        expect(update.description).toMatch(/count\s*=\s*\d+\s*\+\s*1/);
      }
    }
  });

  it('值域二分在区间收敛后显式给出 while 终止判断，且不预取答案', () => {
    for (const raw of VALID_INPUTS) {
      const steps = buildStepsFor('value-range', parseOrDefault(raw));
      const lastLoop = steps.filter((step) => step.title.startsWith('区间收缩为')).pop();
      const stopIndex = steps.findIndex((step) => step.title.startsWith('循环结束'));
      const doneIndex = steps.findIndex((step) => step.operation === 'done');
      expect(stopIndex).toBeGreaterThan(-1);
      expect(stopIndex).toBe(doneIndex - 1);
      expect(steps[stopIndex].operation).toBe('compare');
      expect(steps[stopIndex].binding.anchorIds).toContain('while');
      // 终止帧沿用最后一次收缩后的 low/high，不提前交出答案。
      expect(steps[stopIndex].binding.variables.low).toBe(lastLoop?.binding.variables.low);
      expect(steps[stopIndex].binding.variables.high).toBe(lastLoop?.binding.variables.high);
      expect(steps[stopIndex].binding.variables.low).toBe(steps[stopIndex].binding.variables.high);
    }
  });
});

describe('anchorMapFromSource', () => {
  it('maps every anchor comment to its 1-based line', () => {
    const code = ['// anchor:a', 'x', '// anchor:b', 'y'].join('\n');
    expect(anchorMapFromSource(code)).toEqual({ a: [1], b: [3] });
  });
});
