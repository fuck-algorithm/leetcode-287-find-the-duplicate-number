import type { InputValidationResult } from '../../types';
import type { Nums } from './types';

/** 数组一次遍历不超过 n 次，最多 12 个元素保证分镜仍可读完。 */
export const MAX_LENGTH = 12;

function fail(error: string, parsed?: Nums): InputValidationResult & { parsed?: Nums } {
  return { valid: false, error, parsed };
}

/**
 * 287 的输入：n+1 个整数，取值都在 [1, n]，且只有一个值重复。
 * 支持 `[1,3,4,2,2]` 与 `1,3,4,2,2` 两种写法；非法输入必须给出可操作的原因。
 */
export function parseNums(raw: string): InputValidationResult & { parsed?: Nums } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return fail('请输入数组，例如 [1,3,4,2,2]');
  }

  let nums: number[] = [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{') || trimmed.endsWith(']') || trimmed.endsWith('}')) {
    if (!(trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      return fail('输入必须是数组，需要用一对方括号包起来，例如 [1,3,4,2,2]');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return fail('无法解析这段 JSON，请检查括号、逗号与引号');
    }
    if (!Array.isArray(parsed)) {
      return fail('输入必须是数组，例如 [1,3,4,2,2]');
    }
    nums = parsed as number[];
  } else {
    nums = trimmed
      .split(/[,\s]+/)
      .filter((token) => token.length > 0)
      .map((token) => Number(token));
  }

  for (let index = 0; index < nums.length; index += 1) {
    const value = nums[index];
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      return fail(`第 ${index + 1} 个元素不是整数：${String(value)}`);
    }
  }

  if (nums.length < 2) {
    return fail('数组至少要有 2 个元素');
  }
  if (nums.length > MAX_LENGTH) {
    return fail(`元素太多，动画最多演示 ${MAX_LENGTH} 个元素`);
  }

  const n = nums.length - 1;
  for (let index = 0; index < nums.length; index += 1) {
    const value = nums[index];
    if (value < 1 || value > n) {
      return fail(`nums[${index}] = ${value} 超出范围 [1, ${n}]`, nums);
    }
  }

  const counts = new Map<number, number>();
  for (const value of nums) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const repeated = [...counts.entries()].filter(([, count]) => count > 1);
  if (repeated.length === 0) {
    return fail('数组里没有重复的数，这道题至少有一个值出现两次', nums);
  }
  if (repeated.length > 1) {
    return fail(`有多个值重复（${repeated.map(([value]) => value).join('、')}），题目要求只有一个`, nums);
  }

  return { valid: true, parsed: nums };
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * max) + 1;
}

/** 生成 n+1 个元素、唯一重复值合法的随机数组。 */
export function randomNums(): string {
  const n = 4 + randomInt(5);
  const duplicate = randomInt(n);
  const nums = Array.from({ length: n }, (_, index) => index + 1);
  nums.push(duplicate);
  for (let index = nums.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [nums[index], nums[swapIndex]] = [nums[swapIndex], nums[index]];
  }
  return JSON.stringify(nums);
}
