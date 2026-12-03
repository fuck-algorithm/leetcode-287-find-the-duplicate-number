import { describe, expect, it } from 'vitest';
import { buildCellBoard, cellNodes, cellsWithValue, entryCell, jumpEndpoints } from '../../../../features/solutions/cellBoard';
import { buildCycleLayout } from '../../../../features/solutions/layout';

describe('buildCellBoard', () => {
  const nums = [1, 3, 4, 2, 2];

  it('keeps cells in a stable horizontal order and maps each jump to nums[index]', () => {
    const board = buildCellBoard(nums);
    expect(Array.from(board.cells.keys())).toEqual([0, 1, 2, 3, 4]);
    for (const jump of board.jumps) {
      expect(jump.to).toBe(nums[jump.from]);
    }
    expect(board.cells.get(0)!.x).toBeLessThan(board.cells.get(1)!.x);
  });

  it('uses the same target for duplicate values and keeps the self-loop visible', () => {
    const board = buildCellBoard(nums);
    expect(board.jumps.filter((jump) => jump.to === 2).map((jump) => jump.from)).toEqual([3, 4]);
    const loop = buildCellBoard([3, 3, 3, 3, 3]).jumps.find((jump) => jump.from === 3)!;
    const endpoints = jumpEndpoints(buildCellBoard([3, 3, 3, 3, 3]), loop);
    expect(endpoints.from.x).toBeLessThan(endpoints.to.x);
    expect(endpoints.from.y).toBe(endpoints.to.y);
  });

  it('transfers statuses, badges and explanations onto stable cell nodes', () => {
    const board = buildCellBoard(nums, {
      statuses: { 2: 'current' },
      badges: { 2: 'slow' },
      sublabels: { 2: '当前所在格' },
      edgeStatus: new Map([[1, 'active']])
    });
    const nodes = cellNodes(nums, board);
    expect(nodes.find((node) => node.id === 'a2')).toMatchObject({ status: 'current', badge: 'slow', sublabel: '当前所在格' });
    expect(board.jumps.find((jump) => jump.from === 1)?.status).toBe('active');
    expect(cellsWithValue(nums, 2)).toEqual([3, 4]);
    expect(entryCell(buildCycleLayout(nums))).toBe(2);
  });
});
