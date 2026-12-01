import type { CodeArtifact, Language } from '../../types';

const FLOYD_JAVA = `class Solution {
    public int findDuplicate(int[] nums) {
        int slow = 0, fast = 0;                  // anchor:init
        slow = nums[slow];                       // anchor:slow-1
        fast = nums[nums[fast]];                 // anchor:fast-2
        while (slow != fast) {                   // anchor:while
            slow = nums[slow];                   // anchor:slow-step
            fast = nums[nums[fast]];             // anchor:fast-step
        }
        slow = 0;                                // anchor:meet
        while (slow != fast) {                   // anchor:phase2
            slow = nums[slow];                   // anchor:sync-step
            fast = nums[fast];                   // anchor:sync-step-2
        }
        return slow;                             // anchor:return
    }
}`;

const FLOYD_PYTHON = `class Solution:
    def findDuplicate(self, nums: List[int]) -> int:
        slow, fast = 0, 0                    # anchor:init
        slow = nums[slow]                    # anchor:slow-1
        fast = nums[nums[fast]]              # anchor:fast-2
        while slow != fast:                  # anchor:while
            slow = nums[slow]                # anchor:slow-step
            fast = nums[nums[fast]]          # anchor:fast-step
        slow = 0                             # anchor:meet
        while slow != fast:                  # anchor:phase2
            slow = nums[slow]                # anchor:sync-step
            fast = nums[fast]                # anchor:sync-step-2
        return slow                          # anchor:return`;

const FLOYD_GO = `func findDuplicate(nums []int) int {
    slow, fast := 0, 0                   // anchor:init
    slow = nums[slow]                    // anchor:slow-1
    fast = nums[nums[fast]]              // anchor:fast-2
    for slow != fast {                   // anchor:while
        slow = nums[slow]                // anchor:slow-step
        fast = nums[nums[fast]]          // anchor:fast-step
    }
    slow = 0                             // anchor:meet
    for slow != fast {                   // anchor:phase2
        slow = nums[slow]                // anchor:sync-step
        fast = nums[fast]                // anchor:sync-step-2
    }
    return slow                          // anchor:return
}`;

const FLOYD_JAVASCRIPT = `var findDuplicate = function (nums) {
    let slow = 0, fast = 0;              // anchor:init
    slow = nums[slow];                   // anchor:slow-1
    fast = nums[nums[fast]];             // anchor:fast-2
    while (slow !== fast) {              // anchor:while
        slow = nums[slow];               // anchor:slow-step
        fast = nums[nums[fast]];         // anchor:fast-step
    }
    slow = 0;                            // anchor:meet
    while (slow !== fast) {              // anchor:phase2
        slow = nums[slow];               // anchor:sync-step
        fast = nums[fast];               // anchor:sync-step-2
    }
    return slow;                         // anchor:return
};`;

const RANGE_JAVA = `class Solution {
    public int findDuplicate(int[] nums) {
        int low = 1, high = nums.length - 1;      // anchor:init
        while (low < high) {                      // anchor:while
            int mid = low + (high - low) / 2;     // anchor:mid
            int count = 0;                        // anchor:scan
            for (int v : nums) if (v <= mid) count++;  // anchor:scan
            if (count > mid) high = mid;          // anchor:left
            else low = mid + 1;                   // anchor:right
        }
        return low;                               // anchor:return
    }
}`;

const RANGE_PYTHON = `class Solution:
    def findDuplicate(self, nums: List[int]) -> int:
        low, high = 1, len(nums) - 1         # anchor:init
        while low < high:                    # anchor:while
            mid = low + (high - low) // 2    # anchor:mid
            count = 0                        # anchor:scan
            for v in nums:
                if v <= mid:                 # anchor:scan
                    count += 1
            if count > mid:                  # anchor:left
                high = mid
            else:                            # anchor:right
                low = mid + 1
        return low                           # anchor:return`;

const RANGE_GO = `func findDuplicate(nums []int) int {
    low, high := 1, len(nums)-1          // anchor:init
    for low < high {                     // anchor:while
        mid := low + (high-low)/2        // anchor:mid
        count := 0                       // anchor:scan
        for _, v := range nums {
            if v <= mid {                // anchor:scan
                count++
            }
        }
        if count > mid {                 // anchor:left
            high = mid
        } else {                         // anchor:right
            low = mid + 1
        }
    }
    return low                           // anchor:return
}`;

const RANGE_JAVASCRIPT = `var findDuplicate = function (nums) {
    let low = 1, high = nums.length - 1;     // anchor:init
    while (low < high) {                     // anchor:while
        const mid = low + Math.floor((high - low) / 2);  // anchor:mid
        const count = nums.filter(v => v <= mid).length; // anchor:scan
        if (count > mid) high = mid;         // anchor:left
        else low = mid + 1;                  // anchor:right
    }
    return low;                              // anchor:return
};`;

const ANCHOR_PATTERN = /anchor:([a-z0-9-]+)/;

/**
 * 行号不靠手写：直接从带 `anchor:id` 注释的源码行推导，
 * 代码一旦改动，高亮会跟着变，不会出现“分镜与代码错位”。
 */
export function anchorMapFromSource(code: string): Record<string, number[]> {
  const map: Record<string, number[]> = {};
  code.split('\n').forEach((line, index) => {
    const match = line.match(ANCHOR_PATTERN);
    if (!match) {
      return;
    }
    const id = match[1];
    map[id] = [...(map[id] ?? []), index + 1];
  });
  return map;
}

function artifact(language: Language, code: string): CodeArtifact {
  return { language, code, anchorLineMap: anchorMapFromSource(code) };
}

export function buildFloydCodes(): Record<Language, CodeArtifact> {
  return {
    java: artifact('java', FLOYD_JAVA),
    python: artifact('python', FLOYD_PYTHON),
    go: artifact('go', FLOYD_GO),
    javascript: artifact('javascript', FLOYD_JAVASCRIPT)
  };
}

export function buildRangeCodes(): Record<Language, CodeArtifact> {
  return {
    java: artifact('java', RANGE_JAVA),
    python: artifact('python', RANGE_PYTHON),
    go: artifact('go', RANGE_GO),
    javascript: artifact('javascript', RANGE_JAVASCRIPT)
  };
}
