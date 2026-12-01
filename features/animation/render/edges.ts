import * as d3 from 'd3';
import type { CanvasEdge, CanvasNode } from '../../../types';
import { fadeOutAndRemove, type LayerSelection, type RenderTiming } from './common';

/** 圆形节点从圆心算起点，矩形格子从矩形边算起点，边才不会插进格子里。 */
function anchorPoint(node: CanvasNode | undefined, toward: { x: number; y: number }): { x: number; y: number } {
  if (!node) {
    return { x: 0, y: 0 };
  }
  const dx = toward.x - node.x;
  const dy = toward.y - node.y;
  if (node.shape === 'rect') {
    const halfWidth = (node.size?.width ?? 0) / 2;
    const halfHeight = (node.size?.height ?? 0) / 2;
    const absX = dx === 0 ? Number.POSITIVE_INFINITY : halfWidth / Math.abs(dx);
    const absY = dy === 0 ? Number.POSITIVE_INFINITY : halfHeight / Math.abs(dy);
    const t = Math.min(absX, absY);
    return { x: node.x + dx * t, y: node.y + dy * t };
  }
  const radius = node.radius ?? 24;
  const length = Math.hypot(dx, dy) || 1;
  return { x: node.x + (dx / length) * radius, y: node.y + (dy / length) * radius };
}

/**
 * 边：按稳定 id 复用，端点坐标随节点移动过渡。
 * 终点外侧留 4px，避免箭头压住节点边框。
 */
export function renderEdges(
  layer: LayerSelection,
  edgesData: CanvasEdge[],
  nodeById: Map<string, CanvasNode>,
  timing: RenderTiming
): void {
  const valid = edgesData.filter((edge) => nodeById.has(edge.from) && nodeById.has(edge.to));
  const pointOf = (id: string) => nodeById.get(id) ?? { x: 0, y: 0 };
  const endpoint = (edge: CanvasEdge, side: 'from' | 'to') => {
    const other = side === 'from' ? pointOf(edge.to) : pointOf(edge.from);
    const self = nodeById.get(side === 'from' ? edge.from : edge.to);
    if (!self) {
      return { x: 0, y: 0 };
    }
    const anchors = anchorPoint(self, other);
    if (side === 'from') {
      return anchors;
    }
    const dx = anchors.x - self.x;
    const dy = anchors.y - self.y;
    const length = Math.hypot(dx, dy) || 1;
    const gap = 5;
    return { x: anchors.x - (dx / length) * gap, y: anchors.y - (dy / length) * gap };
  };

  const join = layer.selectAll<SVGGElement, CanvasEdge>('g.canvas-edge').data(valid, (edge) => edge.id);

  const enter = join
    .enter()
    .append('g')
    .attr('class', 'canvas-edge')
    .attr('opacity', 0)
    .call((group) => group.append('line').attr('class', 'edge-line'))
    .call((group) => group.append('text').attr('class', 'edge-label').attr('text-anchor', 'middle'));

  const edges = enter.merge(join);
  const line = edges.select<SVGLineElement>('line').attr('marker-end', (edge) =>
    edge.directed ? 'url(#flow-arrow)' : null
  );
  const label = edges
    .select<SVGTextElement>('text.edge-label')
    .text((edge) => edge.label ?? '')
    .attr('opacity', (edge) => (edge.label ? 1 : 0));

  edges
    .attr('data-edge-id', (edge) => edge.id)
    .attr('data-status', (edge) => edge.status ?? 'idle')
    .attr('class', (edge) => `canvas-edge edge--${edge.status ?? 'idle'}`);

  if (timing.reduced) {
    fadeOutAndRemove(join.exit<CanvasEdge>(), timing);
    edges.attr('opacity', 1);
    line
      .attr('x1', (edge) => endpoint(edge, 'from').x)
      .attr('y1', (edge) => endpoint(edge, 'from').y)
      .attr('x2', (edge) => endpoint(edge, 'to').x)
      .attr('y2', (edge) => endpoint(edge, 'to').y);
    label
      .attr('x', (edge) => (pathMidpoint(edge, endpoint).x))
      .attr('y', (edge) => pathMidpoint(edge, endpoint).y - 8);
  } else {
    fadeOutAndRemove(join.exit<CanvasEdge>(), timing);

    edges
      .interrupt('exit')
      .interrupt('fade')
      .transition('fade')
      .duration(timing.updateMs)
      .attr('opacity', 1);

    line
      .interrupt('line')
      .transition('line')
      .duration(timing.updateMs)
      .ease(d3.easeCubicOut)
      .attr('x1', (edge) => endpoint(edge, 'from').x)
      .attr('y1', (edge) => endpoint(edge, 'from').y)
      .attr('x2', (edge) => endpoint(edge, 'to').x)
      .attr('y2', (edge) => endpoint(edge, 'to').y);

    label
      .interrupt('label')
      .transition('label')
      .duration(timing.updateMs)
      .attr('x', (edge) => pathMidpoint(edge, endpoint).x)
      .attr('y', (edge) => pathMidpoint(edge, endpoint).y - 8);
  }
}

function pathMidpoint(
  edge: CanvasEdge,
  endpoint: (edge: CanvasEdge, side: 'from' | 'to') => { x: number; y: number }
): { x: number; y: number } {
  const a = endpoint(edge, 'from');
  const b = endpoint(edge, 'to');
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export { anchorPoint };
