import type { AlgorithmStep, CanvasState } from '../types';

const lines = {
  java: { low: 3, high: 4, loop: 5, mid: 6, count: 7, branch: 8, result: 10 },
  python: { low: 3, high: 4, loop: 5, mid: 6, count: 7, branch: 8, result: 10 },
  golang: { low: 2, high: 3, loop: 4, mid: 5, count: 6, branch: 7, result: 9 },
  javascript: { low: 2, high: 3, loop: 4, mid: 5, count: 6, branch: 7, result: 9 },
};

const codeLines = (keys: (keyof typeof lines.java)[]) => ({
  java: keys.map((key) => lines.java[key]),
  python: keys.map((key) => lines.python[key]),
  golang: keys.map((key) => lines.golang[key]),
  javascript: keys.map((key) => lines.javascript[key]),
});

export function valueRangeCode(language: keyof typeof lines): string {
  const source = {
    java: `class Solution {\n  public int findDuplicate(int[] nums) {\n    int low = 1;\n    int high = nums.length - 1;\n    while (low < high) {\n      int mid = low + (high - low) / 2;\n      int count = 0;\n      for (int value : nums) if (value <= mid) count++;\n      if (count > mid) high = mid;\n      else low = mid + 1;\n    }\n    return low;\n  }\n}`,
    python: `class Solution:\n  def findDuplicate(self, nums: List[int]) -> int:\n    low, high = 1, len(nums) - 1\n    while low < high:\n      mid = low + (high - low) // 2\n      count = sum(value <= mid for value in nums)\n      if count > mid:\n        high = mid\n      else:\n        low = mid + 1\n    return low`,
    golang: `func findDuplicate(nums []int) int {\n  low, high := 1, len(nums)-1\n  for low < high {\n    mid := low + (high-low)/2\n    count := 0\n    for _, value := range nums { if value <= mid { count++ } }\n    if count > mid { high = mid } else { low = mid+1 }\n  }\n  return low\n}`,
    javascript: `var findDuplicate = function(nums) {\n  let low = 1, high = nums.length - 1;\n  while (low < high) {\n    const mid = low + Math.floor((high-low)/2);\n    const count = nums.filter(value => value <= mid).length;\n    if (count > mid) high = mid;\n    else low = mid + 1;\n  }\n  return low;\n};`,
  };
  return source[language];
}

export function generateValueRangeSteps(nums: number[]): AlgorithmStep[] {
  const steps: AlgorithmStep[] = [];
  let id = 0;
  const maxValue = Math.max(...nums);
  const baseState = (): CanvasState => ({
    arrayElements: nums.map((value, index) => ({ index, value, x: 100 + index * 72, y: 90, highlighted: false, visited: false })),
    linkedListNodes: [], pointers: [], arrows: [], annotations: [], highlightedIndices: [], phase: 'cycle-detection',
  });
  const add = (operation: AlgorithmStep['operation'], narration: string, description: string, keys: (keyof typeof lines.java)[], state: CanvasState, variables: AlgorithmStep['variables']) => {
    steps.push({ id: id++, operation, narration, description, anchorIds: [`range-${id}`], codeLines: codeLines(keys), variables, canvasState: state });
  };

  let low = 1;
  let high = maxValue;
  const init = baseState();
  init.valueRange = { low, high, mid: 0, count: 0, decision: 'left' };
  add('init', `重复数只能在 1 到 ${maxValue} 之间。我们不改数组，而是对“答案值域”二分，先检查整个区间 [${low}, ${high}]。`, `初始化值域 [${low}, ${high}]`, ['low', 'high'], init, [{ name: 'low', value: low, line: 3 }, { name: 'high', value: high, line: 4 }]);

  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    let count = 0;
    const countState = baseState();
    countState.valueRange = { low, high, mid, count, decision: 'left' };
    for (let index = 0; index < nums.length; index++) {
      const value = nums[index];
      const included = value <= mid;
      if (included) count++;
      const state = baseState();
      state.arrayElements[index].highlighted = true;
      state.valueRange = { low, high, mid, count, decision: 'left' };
      add('read', `扫描 nums[${index}] = ${value}：${value} ${included ? '≤' : '>'} mid(${mid})，${included ? '计入左半值域，计数加一' : '不计入本轮计数'}；当前 count = ${count}。`, `检查 nums[${index}] = ${value}`, ['count'], state, [{ name: 'mid', value: mid, line: 6 }, { name: 'count', value: count, line: 7 }]);
    }

    const decision = count > mid ? 'left' : 'right';
    const checked = baseState();
    checked.arrayElements.forEach((element) => { element.highlighted = element.value <= mid; });
    checked.valueRange = { low, high, mid, count, decision };
    add('compare', `值域左半边 [1, ${mid}] 有 ${count} 个数落入。${count} ${count > mid ? '>' : '≤'} ${mid}，${count > mid ? '超过可容纳的 ' + mid + ' 个不同值，重复数必在左半边' : '没有超额，重复数只能在右半边'}。`, `检查 count=${count} 与 mid=${mid}`, ['branch'], checked, [{ name: 'mid', value: mid, line: 6 }, { name: 'count', value: count, line: 7 }]);

    if (decision === 'left') high = mid;
    else low = mid + 1;
    const narrowed = baseState();
    narrowed.valueRange = { low, high, mid, count, decision };
    add('move', `缩小答案范围：${decision === 'left' ? `high 从 ${high + (decision === 'left' ? mid - high : 0)} 收到 mid=${mid}` : `low 移到 mid+1=${low}`}。现在只需继续检查 [${low}, ${high}]。`, `区间收缩为 [${low}, ${high}]`, decision === 'left' ? ['high'] : ['low'], narrowed, [{ name: 'low', value: low, line: 3 }, { name: 'high', value: high, line: 4 }]);
  }

  const done = baseState();
  done.valueRange = { low, high, mid: low, count: nums.filter((value) => value <= low).length, decision: 'found' };
  done.foundDuplicate = low;
  done.arrayElements.forEach((element) => { if (element.value === low) { element.isResult = true; element.highlighted = true; } });
  add('done', `答案区间收敛到 [${low}, ${low}]，只剩一个可能值；数组中 ${low} 出现多次，因此它就是重复数。`, `找到重复数 ${low}`, ['result'], done, [{ name: 'low', value: low, line: 10 }, { name: 'result', value: low, line: 10 }]);
  return steps;
}
