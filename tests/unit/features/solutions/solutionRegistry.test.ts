import { describe, expect, it } from 'vitest';
import { buildStepsFor, createSolutionRegistry, DEFAULT_SAMPLE, parseOrDefault } from '../../../../features/solutions/registry';
import { parseNums, randomNums } from '../../../../features/solutions/validate';
import { anchorMapFromSource } from '../../../../features/solutions/codes';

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
      for (const solutionId of ['floyd', 'value-range']) {
        for (const step of buildStepsFor(solutionId, parseOrDefault(raw)) || []) {
          const current = step.frame.nodes.filter((node) => node.status === 'current');
          const compare = step.frame.nodes.filter((node) => node.status === 'compare');
          expect(current.length).toBeLessThanOrEqual(1);
          expect(compare.length).toBeLessThanOrEqual(2);
          const isFinal = step.id === buildStepsFor(solutionId, parseOrDefault(raw)).length - 1;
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
});

describe('anchorMapFromSource', () => {
  it('maps every anchor comment to its 1-based line', () => {
    const code = ['// anchor:a', 'x', '// anchor:b', 'y'].join('\n');
    expect(anchorMapFromSource(code)).toEqual({ a: [1], b: [3] });
  });
});
