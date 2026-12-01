import type { InputValidationResult } from '../../types';

/** 输入数组是 [1, n] 内的 n+1 个数，只有一个值重复。 */
export type Nums = number[];

export interface CycleLayout {
  /** 从下标 0 出发走过的完整路径：前缀 + 环 */
  path: number[];
  /** 环外前缀（节点下标）：从 0 一直走到环入口之前 */
  prefix: number[];
  /** 环上的节点下标，顺序与 `path` 一致 */
  cycle: number[];
  /** 环入口下标 = 重复值 */
  entry: number;
}

export type ValidateFn = (raw: string) => InputValidationResult & { parsed?: Nums };
