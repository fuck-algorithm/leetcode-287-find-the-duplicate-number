import { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import type { AlgorithmStep, CanvasState } from '../../types';
import './Canvas.css';

interface CanvasProps {
  currentStep: AlgorithmStep | null;
  nums: number[];
}

const Canvas: React.FC<CanvasProps> = ({ currentStep, nums }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 });
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const resizeObserver = new ResizeObserver(([entry]) => {
      if (entry) setDimensions({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    const svgElement = svgRef.current;
    if (!svgElement) return;
    const svg = d3.select(svgElement);
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => setTransform({ x: event.transform.x, y: event.transform.y, scale: event.transform.k }));
    svg.call(zoom);
    const { positions } = getFunctionGraphPositions(nums);
    const graphXs = [...positions.values()].map(({ x }) => x);
    const graphYs = [...positions.values()].map(({ y }) => y + 190);
    const minX = Math.min(140, ...graphXs) - 40;
    const maxX = Math.max(140 + (nums.length - 1) * 84 + 50, ...graphXs) + 40;
    const minY = 0;
    const maxY = Math.max(154, ...graphYs) + 45;
    const scale = Math.min(1, (dimensions.width - 48) / (maxX - minX), (dimensions.height - 90) / (maxY - minY));
    const initialTransform = d3.zoomIdentity
      .translate((dimensions.width - (maxX - minX) * scale) / 2 - minX * scale, (dimensions.height - (maxY - minY) * scale) / 2 - minY * scale)
      .scale(scale);
    svg.call(zoom.transform, initialTransform);
    return () => { svg.on('.zoom', null); };
  }, [dimensions, nums]);

  useEffect(() => {
    if (!svgRef.current || !currentStep) return;
    renderFrame(d3.select(svgRef.current), currentStep.canvasState, nums);
  }, [currentStep, nums]);

  return (
    <div className="canvas-container" ref={containerRef}>
      <div className="canvas-header">
        <span className="canvas-title">先看对应关系：数组下标 i → 节点 i → nums[i]</span>
        <span className="canvas-hint">拖动平移 · 滚轮缩放</span>
      </div>
      <svg ref={svgRef} className="canvas-svg" viewBox={`0 0 ${dimensions.width} ${Math.max(0, dimensions.height - 36)}`}>
        <g className="canvas-content" clipPath="url(#canvas-clip)" transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
          <defs><clipPath id="canvas-clip"><rect x="0" y="0" width={dimensions.width} height={Math.max(0, dimensions.height - 36)} /></clipPath><marker id="arrowhead" viewBox="0 -5 10 10" refX="8" refY="0" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,-5L10,0L0,5" fill="#89a69c" /></marker></defs>
          <g className="array-layer" />
          <g className="mapping-layer" />
          <g className="region-layer" transform="translate(0, 190)" />
          <g className="edge-layer" transform="translate(0, 190)" />
          <g className="node-layer" transform="translate(0, 190)" />
          <g className="pointer-layer" />
          <g className="annotation-layer" />
        </g>
      </svg>
      <div className="canvas-teaching" aria-live="polite">
        <div className="teaching-topline">
          <strong>步骤 {currentStep ? currentStep.id + 1 : 0}</strong>
          <span className="operation-badge" data-operation={currentStep?.operation}>{currentStep ? operationLabel(currentStep) : '等待数据'}</span>
          {currentStep?.canvasState.foundDuplicate !== undefined && <b className="result-badge">重复数 {currentStep.canvasState.foundDuplicate}</b>}
        </div>
        <p>{currentStep?.narration || '输入合法数组后开始演示。'}</p>
        {currentStep?.canvasState.phase && <p className="phase-explainer">{phaseExplanation(currentStep.canvasState, nums)}</p>}
        <div className="canvas-legend">
          <span><i className="legend-current" />当前检查位置</span>
          <span><i className="legend-cycle" />重复访问形成的环</span>
          <span><i className="legend-done" />环入口 = 重复数</span>
          <span className="canvas-metrics">节点 {currentStep?.canvasState.linkedListNodes.length ?? nums.length} · 指针 {currentStep?.canvasState.pointers.length ?? 0}</span>
        </div>
      </div>
    </div>
  );
};

function phaseExplanation(state: CanvasState, nums: number[]): string {
  if (state.phase === 'entry-search') {
    const startDistance = state.pre1 ?? 0;
    const cycleDistance = state.pre2 === undefined ? 0 : cycleDistanceToEntry(nums, state.pre2);
    return `为什么走到入口：起点到入口需 ${startDistance} 步；相遇点沿环回到入口需 ${cycleDistance} 步。两指针同速各走一步，距离同步减少，最终会在入口重逢。`;
  }
  if (state.phase === 'complete') {
    const duplicate = state.pre1 ?? 0;
    const occurrences = nums.reduce((count, value) => count + Number(value === duplicate), 0);
    return `节点 ${duplicate} 是环入口；数组中 nums[${duplicate}] = ${nums[duplicate]}，值 ${duplicate} 出现 ${occurrences} 次，因此重复数是 ${duplicate}。`;
  }
  const slowIndex = state.slow ?? 0;
  const fastIndex = state.fast ?? 0;
  const firstHop = nums[fastIndex];
  const secondHop = nums[firstHop];
  const gap = cycleGap(nums, slowIndex, fastIndex);
  return `slow 当前在下标 ${slowIndex}，每轮走 1 条边；fast 从 ${fastIndex} 经 ${firstHop} 再到 ${secondHop}，每轮走 2 条边。进入环后，快指针每轮追近 1 个环节点；当前环内间隔约 ${gap} 步。`;
}

function cycleDistanceToEntry(nums: number[], start: number): number {
  const seen = new Set<number>();
  let current = start;
  let distance = 0;
  while (!seen.has(current)) {
    seen.add(current);
    if (nums[current] === start) return distance + 1;
    current = nums[current];
    distance++;
  }
  return distance;
}

function cycleGap(nums: number[], first: number, second: number): number {
  const seen = new Set<number>();
  let current = first;
  while (!seen.has(current)) {
    if (current === second) return seen.size;
    seen.add(current);
    current = nums[current];
  }
  return 0;
}

function operationLabel(step: AlgorithmStep): string {
  if (step.canvasState.foundDuplicate !== undefined) return '命中答案';
  if (step.description.includes('初始化')) return '建立函数图';
  if (step.description.includes('相遇') || step.description.includes('重逢') || step.operation === 'compare') return '比较指针';
  if (step.description.includes('第二阶段')) return '切换阶段';
  if (step.description.includes('→')) return '移动指针';
  return '读取节点';
}

function renderFrame(svg: d3.Selection<SVGSVGElement, unknown, null, undefined>, state: CanvasState, nums: number[]) {
  const content = svg.select<SVGGElement>('.canvas-content');
  const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260;
  content.selectAll('*').interrupt();
  renderArray(content.select<SVGGElement>('.array-layer'), state, nums, duration);
  renderArrayMapping(content.select<SVGGElement>('.mapping-layer'), nums, duration);
  renderRegions(content.select<SVGGElement>('.region-layer'), nums, duration);
  renderEdges(content.select<SVGGElement>('.edge-layer'), nums, duration);
  renderNodes(content.select<SVGGElement>('.node-layer'), state, nums, duration);
  renderPointers(content.select<SVGGElement>('.pointer-layer'), state, nums, duration);
  renderAnnotations(content.select<SVGGElement>('.annotation-layer'), state, duration);
}

function renderArray(layer: d3.Selection<SVGGElement, unknown, null, undefined>, state: CanvasState, nums: number[], duration: number) {
  layer.selectAll<SVGTextElement, string>('.array-title').data(['数组 nums[]'], (d) => d).join('text').attr('class', 'array-title').attr('x', 140).attr('y', 42).text((d) => d);
  const cells = layer.selectAll<SVGGElement, { index: number; value: number; highlighted: boolean; isResult?: boolean }>('.array-cell').data(state.arrayElements, (d) => String(d.index)).join(
    (enter) => { const g = enter.append('g').attr('class', 'array-cell').attr('transform', (d) => `translate(${140 + d.index * 84},88)`).attr('opacity', 0); g.append('rect').attr('width', 50).attr('height', 40).attr('rx', 5); g.append('text').attr('x', 25).attr('y', 26).attr('text-anchor', 'middle'); return g; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  );
  cells.transition().duration(duration).attr('opacity', 1).attr('transform', (d) => `translate(${140 + d.index * 84},88)`);
  cells.select('rect').transition().duration(duration).attr('fill', (d) => d.isResult ? '#17765b' : d.highlighted ? '#dda944' : '#243a37').attr('stroke', (d) => d.highlighted ? '#f5cc72' : '#54726a').attr('stroke-width', (d) => d.highlighted ? 3 : 1);
  cells.select('text').text((d) => d.value);
  layer.selectAll<SVGTextElement, number>('.array-index').data(nums.map((_, index) => index), String).join('text').attr('class', 'array-index').attr('x', (d) => 172 + d * 84).attr('y', 80).text((d) => d);
  layer.selectAll<SVGTextElement, string>('.array-caption').data(['索引 i 指向值 nums[i]'], (d) => d).join('text').attr('class', 'array-caption').attr('x', 140).attr('y', 154).text((d) => d);
}

function renderArrayMapping(layer: d3.Selection<SVGGElement, unknown, null, undefined>, nums: number[], duration: number) {
  const links = nums.map((value, index) => ({ id: `mapping-${index}`, index, value }));
  const mapping = layer.selectAll<SVGGElement, (typeof links)[number]>('.array-mapping').data(links, (d) => d.id).join(
    (enter) => { const g = enter.append('g').attr('class', 'array-mapping').attr('opacity', 0); g.append('path').attr('fill', 'none'); g.append('text').attr('text-anchor', 'middle'); return g; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  );
  mapping.transition().duration(duration).attr('opacity', 1);
  mapping.select('path').attr('d', (d) => `M${165 + d.index * 84},128 C${165 + d.index * 84},170 ${300 + d.value * 144},170 ${300 + d.value * 144},360`).attr('stroke', (d) => d.value === nums[d.index] ? '#49675e' : '#49675e').attr('stroke-dasharray', (d) => d.index === d.value ? '3 4' : '5 5');
  mapping.select('text').attr('x', (d) => (165 + d.index * 84 + 300 + d.value * 144) / 2).attr('y', 168).text((d) => `i=${d.index} → ${d.value}`).attr('fill', '#8eaa9f');
  layer.selectAll<SVGTextElement, string>('.mapping-key').data(['上方：数组位置 i   下方：节点 i 的值 nums[i]'], (d) => d).join('text').attr('class', 'mapping-key').attr('x', 20).attr('y', 178).text((d) => d);
}

function getFunctionGraphPositions(nums: number[]) {
  const visited = new Set<number>();
  const path: number[] = [];
  let current = 0;
  while (!visited.has(current) && current < nums.length) { visited.add(current); path.push(current); current = nums[current]; }
  const cycleStart = path.indexOf(current);
  const preCycle = path.slice(0, cycleStart);
  const cycle = cycleStart >= 0 ? path.slice(cycleStart) : [];
  const positions = new Map<number, { x: number; y: number }>();
  preCycle.forEach((index, i) => positions.set(index, { x: 300 + i * 144, y: 205 }));
  if (cycle.length) {
    const radiusX = Math.max(168, cycle.length * 52);
    const radiusY = Math.max(126, cycle.length * 42);
    const centerX = 300 + preCycle.length * 144 + radiusX + 56;
    cycle.forEach((index, i) => { const angle = -Math.PI / 2 + (2 * Math.PI * i) / cycle.length; positions.set(index, { x: centerX + radiusX * Math.cos(angle), y: 320 + radiusY * Math.sin(angle) }); });
  }
  return { path, cycle, current, positions };
}

function renderRegions(layer: d3.Selection<SVGGElement, unknown, null, undefined>, nums: number[], duration: number) {
  const { path, cycle, positions } = getFunctionGraphPositions(nums);
  const prefix = path.filter((index) => !cycle.includes(index));
  const prefixStart = positions.get(prefix[0]);
  const prefixEnd = positions.get(prefix[prefix.length - 1]);
  const cycleXs = cycle.map((index) => positions.get(index)?.x ?? 0);
  const values = [
    ...(prefixStart && prefixEnd ? [{ id: 'prefix-region', x: prefixStart.x - 72, y: 135, width: Math.max(150, prefixEnd.x - prefixStart.x + 144), height: 140, title: '入口前路径 · 距离 a' }] : []),
    ...(cycle.length ? [{ id: 'cycle-region', x: Math.min(...cycleXs) - 82, y: 190, width: Math.max(260, Math.max(...cycleXs) - Math.min(...cycleXs) + 164), height: 300, title: '循环区 · 周长 C' }] : []),
  ];
  layer.selectAll<SVGGElement, (typeof values)[number]>('.graph-region').data(values, (d) => d.id).join(
    (enter) => { const g = enter.append('g').attr('class', 'graph-region').attr('opacity', 0); g.append('rect').attr('rx', 18).attr('fill', 'rgba(42,75,64,.12)').attr('stroke', '#29473d').attr('stroke-dasharray', '5 7'); g.append('text').attr('class', 'region-title'); return g; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  ).transition().duration(duration).attr('opacity', 1).attr('transform', (d) => `translate(${d.x},${d.y})`);
  layer.selectAll<SVGGElement, (typeof values)[number]>('.graph-region').select('rect').attr('width', (d) => d.width).attr('height', (d) => d.height);
  layer.selectAll<SVGGElement, (typeof values)[number]>('.graph-region').select('.region-title').attr('x', 12).attr('y', 20).text((d) => d.title);
  const entry = positions.get(cycle[0]);
  const cycleLength = cycle.length;
  layer.selectAll<SVGTextElement, { id: string; x: number; y: number; text: string }>(
    '.graph-annotation',
  ).data([
    ...(entry ? [{ id: 'entry-distance', x: entry.x, y: entry.y + 92, text: '环入口：从起点走 a 步到达' }] : []),
    ...(cycleLength ? [{ id: 'cycle-length', x: Math.max(...cycleXs), y: 500, text: `沿环走一圈：C = ${cycleLength} 步` }] : []),
  ], (d) => d.id).join('text').attr('class', 'graph-annotation').attr('text-anchor', 'middle').attr('x', (d) => d.x).attr('y', (d) => d.y).text((d) => d.text);
}

function renderEdges(layer: d3.Selection<SVGGElement, unknown, null, undefined>, nums: number[], duration: number) {
  const { path, positions } = getFunctionGraphPositions(nums);
  const edges = path.flatMap((from) => {
    const to = nums[from]; const a = positions.get(from); const b = positions.get(to);
    if (!a || !b) return [];
    const dx = b.x - a.x; const dy = b.y - a.y; const length = Math.hypot(dx, dy) || 1;
    return [{ id: `edge-${from}`, from, x1: a.x + dx / length * 25, y1: a.y + dy / length * 25, x2: b.x - dx / length * 30, y2: b.y - dy / length * 30 }];
  });
  layer.selectAll<SVGLineElement, (typeof edges)[number]>('.function-edge').data(edges, (d) => d.id).join(
    (enter) => enter.append('line').attr('class', 'function-edge').attr('marker-end', 'url(#arrowhead)').attr('opacity', 0),
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  ).transition().duration(duration).attr('opacity', 1).attr('x1', (d) => d.x1).attr('y1', (d) => d.y1).attr('x2', (d) => d.x2).attr('y2', (d) => d.y2);
}

function renderNodes(layer: d3.Selection<SVGGElement, unknown, null, undefined>, state: CanvasState, nums: number[], duration: number) {
  const { cycle, current } = getFunctionGraphPositions(nums);
  const nodes = state.linkedListNodes;
  const node = layer.selectAll<SVGGElement, (typeof nodes)[number]>('.function-node').data(nodes, (d) => d.id).join(
    (enter) => { const g = enter.append('g').attr('class', 'function-node').attr('opacity', 0); g.append('circle').attr('r', 25); g.append('text').attr('class', 'node-value').attr('text-anchor', 'middle').attr('y', 5); g.append('text').attr('class', 'node-index').attr('text-anchor', 'middle').attr('y', -36); g.append('text').attr('class', 'node-sublabel').attr('text-anchor', 'middle').attr('y', 42); return g; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  );
  node.transition().duration(duration).attr('opacity', 1).attr('transform', (d) => `translate(${d.x},${d.y})`);
  node.select('circle').transition().duration(duration).attr('fill', (d) => d.isCycleEntry ? '#17765b' : d.highlighted ? '#dda944' : cycle.includes(Number(d.id.slice(5))) ? '#315e52' : '#243a37').attr('stroke', (d) => d.isCycleEntry ? '#55bd95' : d.highlighted ? '#f5cc72' : '#66867b').attr('stroke-width', (d) => d.highlighted ? 4 : 2);
  node.select('.node-value').text((d) => d.id.slice(5));
  node.select('.node-index').text((d) => `节点 ${d.id.slice(5)}`);
  node.select('.node-sublabel').text((d) => `→ ${nums[Number(d.id.slice(5))]}`);
  layer.selectAll<SVGTextElement, number>('.cycle-entry-label').data(cycle.length && nodes.some((n) => n.isCycleEntry) ? [current] : []).join('text').attr('class', 'cycle-entry-label').attr('x', (d) => nodes.find((n) => n.id === `node-${d}`)?.x ?? 0).attr('y', (d) => (nodes.find((n) => n.id === `node-${d}`)?.y ?? 0) + 60).text('环入口');
}

function renderPointers(layer: d3.Selection<SVGGElement, unknown, null, undefined>, state: CanvasState, nums: number[], duration: number) {
  const pointers = layer.selectAll<SVGGElement, (typeof state.pointers)[number]>('.pointer').data(state.pointers, (d) => d.name).join(
    (enter) => { const g = enter.append('g').attr('class', 'pointer').attr('opacity', 0); g.append('path').attr('d', 'M0,0 L-7,10 L7,10 Z'); g.append('text').attr('y', 24).attr('text-anchor', 'middle'); return g; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  );
  pointers.transition().duration(duration).attr('opacity', 1).attr('transform', (d, i) => `translate(${182 + d.targetIndex * 84},${143 + i * 24})`);
  pointers.select('path').attr('fill', (d) => d.color);
  pointers.select('text').attr('fill', (d) => d.color).text((d) => `${d.label} → 下标 ${d.targetIndex}，值 ${nums[d.targetIndex]}`);
}

function renderAnnotations(layer: d3.Selection<SVGGElement, unknown, null, undefined>, state: CanvasState, duration: number) {
  layer.selectAll<SVGTextElement, (typeof state.annotations)[number]>('.annotation').data(state.annotations, (d) => d.id).join(
    (enter) => enter.append('text').attr('class', 'annotation').attr('text-anchor', 'middle').attr('opacity', 0),
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  ).transition().duration(duration).attr('opacity', 1).attr('x', (d) => d.x).attr('y', (d) => d.y).attr('fill', (d) => d.color).attr('font-size', (d) => d.fontSize || 14).text((d) => d.text);
}

export default Canvas;
