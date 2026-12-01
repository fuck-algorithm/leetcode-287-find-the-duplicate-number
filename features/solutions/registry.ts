import type { InputSample, SolutionDefinition } from '../../types';
import { buildFloydCodes, buildRangeCodes } from './codes';
import { buildFloydSteps } from './floydSteps';
import { FLOYD_THOUGHT } from './floydThought';
import { buildRangeSteps } from './rangeSteps';
import { RANGE_THOUGHT } from './rangeThought';
import { parseNums, randomNums } from './validate';
import type { Nums } from './types';

export const SAMPLES: InputSample[] = [
  { id: 's1', label: '示例 1', value: '[1,3,4,2,2]' },
  { id: 's2', label: '示例 2', value: '[3,1,3,4,2]' },
  { id: 's3', label: '示例 3', value: '[3,3,3,3,3]' },
  { id: 's4', label: '示例 4', value: '[2,5,9,6,9,3,8,9,7,1]' }
];

export const DEFAULT_SAMPLE = SAMPLES[0].value;

/** 把输入原文解析成 nums，非法时回退到首个样例，保证画布永远有合法数据。 */
export function parseOrDefault(raw: string): Nums {
  const parsed = parseNums(raw);
  if (parsed.valid && parsed.parsed) {
    return parsed.parsed;
  }
  return JSON.parse(DEFAULT_SAMPLE) as Nums;
}

export function createSolutionRegistry(): SolutionDefinition[] {
  const stepsFor = (raw: string) => parseOrDefault(raw);
  return [
    {
      id: 'floyd',
      name: '快慢指针',
      thought: FLOYD_THOUGHT,
      samples: SAMPLES,
      codes: buildFloydCodes(),
      steps: buildFloydSteps(stepsFor(DEFAULT_SAMPLE)),
      validateInput: parseNums,
      generateRandom: randomNums
    },
    {
      id: 'value-range',
      name: '值域二分',
      thought: RANGE_THOUGHT,
      samples: SAMPLES,
      codes: buildRangeCodes(),
      steps: buildRangeSteps(stepsFor(DEFAULT_SAMPLE)),
      validateInput: parseNums,
      generateRandom: randomNums
    }
  ];
}

/** 直到输入变化才重建步骤序列，避免每帧重算。 */
export function buildStepsFor(solutionId: string, nums: Nums) {
  return solutionId === 'value-range' ? buildRangeSteps(nums) : buildFloydSteps(nums);
}
