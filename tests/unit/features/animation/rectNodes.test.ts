import * as d3 from 'd3';
import { describe, expect, it } from 'vitest';
import type { CanvasFrame } from '../../../../types';
import { renderFrame } from '../../../../features/animation/render/renderFrame';
import { anchorPoint } from '../../../../features/animation/render/edges';
import { labelSize } from '../../../../features/animation/render/labels';

function frame(overrides: Partial<CanvasFrame> = {}): CanvasFrame {
  return { nodes: [], edges: [], arrows: [], labels: [], notes: [], ...overrides };
}

function setup() {
  document.body.innerHTML = `
    <svg>
      <g class="root">
        <g class="layer-containers"></g>
        <g class="layer-edges"></g>
        <g class="layer-arrows"></g>
        <g class="layer-nodes"></g>
        <g class="layer-labels"></g>
      </g>
    </svg>
  `;
  return d3.select<SVGGElement, unknown>('g.root');
}

describe('rect 节点与边端点', () => {
  it('矩形格子渲染成 node-box，并且不再有圆心', () => {
    const layer = setup();
    renderFrame(
      layer,
      frame({
        nodes: [
          { id: 'a0', label: '4', x: 100, y: 100, shape: 'rect', size: { width: 58, height: 42 }, status: 'current' },
          { id: 'n0', label: '0', x: 200, y: 100, radius: 26 }
        ]
      }),
      1,
      true
    );

    const rect = layer.select('g.node-shape--rect');
    expect(rect.attr('data-node-id')).toBe('a0');
    expect(Number(rect.select('rect.node-box').attr('width'))).toBe(58);
    expect(Number(rect.select('rect.node-box').attr('x'))).toBe(-29);
    expect(Number(rect.select('circle.node-core').attr('r'))).toBe(0);
    expect(layer.select('g.node-shape--circle circle.node-core').attr('r')).toBe('26');
  });

  it('边端点从矩形边框出发（而不是圆心），箭头不会插进格子里', () => {
    const from = { id: 'a', label: 'a', x: 0, y: 0, shape: 'rect' as const, size: { width: 60, height: 40 } };
    const point = anchorPoint(from, { x: 200, y: 0 });
    expect(point).toEqual({ x: 30, y: 0 });

    const diagonal = anchorPoint(from, { x: 200, y: 100 });
    // 斜向时按矩形边界求交点：x 与 y 都落在半宽/半高之内
    expect(Math.abs(diagonal.x)).toBeLessThanOrEqual(30);
    expect(Math.abs(diagonal.y)).toBeLessThanOrEqual(20);

    expect(anchorPoint({ id: 'c', label: 'c', x: 0, y: 0, radius: 20 }, { x: 100, y: 0 })).toEqual({ x: 20, y: 0 });
  });
});

describe('标签尺寸估算', () => {
  it('中文按整字宽、长文案得到更大的背景框', () => {
    const short = labelSize({ id: 'l1', targetId: 'n', text: '环入口', position: 'top' });
    const long = labelSize({
      id: 'l2',
      targetId: 'n',
      text: '环入口 2',
      detail: '2 个下标都指向这里，所以它重复',
      position: 'top'
    });
    expect(long.width).toBeGreaterThan(short.width);
    expect(long.height).toBeGreaterThan(short.height);
    expect(short.height).toBe(26);
  });
});
