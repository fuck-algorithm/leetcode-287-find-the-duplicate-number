import { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import type { AlgorithmStep, CanvasState } from '../../types';
import './Canvas.css';

interface CanvasProps {
  currentStep: AlgorithmStep | null;
  nums: number[];
  solution: 'floyd' | 'value-range';
}

const Canvas: React.FC<CanvasProps> = ({ currentStep, nums, solution }) => {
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
    const bounds = solution === 'floyd'
      ? { minX: Math.min(140, ...graphXs) - 40, maxX: Math.max(140 + (nums.length - 1) * 84 + 50, ...graphXs) + 40, minY: 0, maxY: Math.max(154, ...graphYs) + 45 }
      : { minX: 100, maxX: 900, minY: 220, maxY: 510 };
    const scale = Math.min(1, (dimensions.width - 48) / (bounds.maxX - bounds.minX), (dimensions.height - 90) / (bounds.maxY - bounds.minY));
    const initialTransform = d3.zoomIdentity
      .translate((dimensions.width - (bounds.maxX - bounds.minX) * scale) / 2 - bounds.minX * scale, (dimensions.height - (bounds.maxY - bounds.minY) * scale) / 2 - bounds.minY * scale)
      .scale(scale);
    svg.call(zoom.transform, initialTransform);
    return () => { svg.on('.zoom', null); };
  }, [dimensions, nums, solution]);

  useEffect(() => {
    if (!svgRef.current || !currentStep) return;
    if (solution === 'floyd') renderFrame(d3.select(svgRef.current), currentStep.canvasState, nums);
    else renderValueRangeFrame(d3.select(svgRef.current), currentStep.canvasState, nums);
  }, [currentStep, nums, solution]);

  return (
    <div className="canvas-container" ref={containerRef}>
      <div className="canvas-header">
        <span className="canvas-title">{solution === 'floyd' ? '怎么读：数组格子是数据；下方节点是下标；箭头 i → nums[i] 是下一步' : '值域二分：统计 ≤ mid 的元素个数，判断重复值在哪半区'}</span>
        <span className="canvas-hint">拖动平移 · 滚轮缩放</span>
      </div>
      <svg ref={svgRef} className="canvas-svg" viewBox={`0 0 ${dimensions.width} ${Math.max(0, dimensions.height - 36)}`}>
        <g className="canvas-content" clipPath="url(#canvas-clip)" transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
          <defs><clipPath id="canvas-clip"><rect x="0" y="0" width={dimensions.width} height={Math.max(0, dimensions.height - 36)} /></clipPath><marker id="arrowhead" viewBox="0 -5 10 10" refX="8" refY="0" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,-5L10,0L0,5" fill="#89a69c" /></marker></defs>
          <g className="range-layer" />
          <g className="array-layer" />
          <g className="region-layer" transform="translate(0, 190)" />
          <g className="edge-layer" transform="translate(0, 190)" />
          <g className="node-layer" transform="translate(0, 190)" />
          <g className="pointer-layer" />
        </g>
      </svg>
      <div className="canvas-teaching" aria-live="polite">
        <div className="teaching-topline">
          <strong>步骤 {currentStep ? currentStep.id + 1 : 0}</strong>
          <span className="operation-badge" data-operation={currentStep?.operation}>{currentStep ? operationLabel(currentStep) : '等待数据'}</span>
          {currentStep?.canvasState.foundDuplicate !== undefined && <b className="result-badge">重复数 {currentStep.canvasState.foundDuplicate}</b>}
        </div>
        <p>{currentStep?.narration || '输入合法数组后开始演示。'}</p>
        {solution === 'floyd' && currentStep?.canvasState.phase && <p className="phase-explainer">{phaseExplanation(currentStep.canvasState, nums)}</p>}
        {solution === 'floyd' && currentStep && <div className="pointer-watch" aria-label="当前指针位置">
          {currentStep.canvasState.pointers.length ? currentStep.canvasState.pointers.map((pointer) => (
            <span key={pointer.name} style={{ color: pointer.color }}>
              <b>{pointer.label}</b> 当前下标 {pointer.targetIndex} · nums[{pointer.targetIndex}] = {nums[pointer.targetIndex]}
            </span>
          )) : <span>指针尚未移动：slow = 0，fast = 0</span>}
        </div>}
        {solution === 'floyd' && currentStep?.canvasState.pointers.length ? <div className="movement-key">
          {currentStep.canvasState.pointers.map((pointer) => (
            <span key={pointer.name} style={{ color: pointer.color }}><i />{pointer.label}</span>
          ))}
          <span><i className="edge-swatch" />nums[i] 指向下一节点</span>
        </div> : null}
        <div className="canvas-legend">
          {solution === 'floyd' ? <>
            <span><i className="legend-current" />黄框：本步访问位置</span>
            <span><i className="legend-cycle" />灰绿区：重复访问后形成的环</span>
            <span><i className="legend-done" />绿节点：环入口 / 重复数</span>
            <span className="canvas-metrics">节点 {currentStep?.canvasState.linkedListNodes.length ?? nums.length} · 指针 {currentStep?.canvasState.pointers.length ?? 0}</span>
          </> : <>
            <span><i className="legend-current" />黄框：当前二分 mid</span>
            <span><i className="legend-cycle" />着色格：满足 value ≤ mid</span>
            <span><i className="legend-done" />绿框：重复数</span>
            <span className="canvas-metrics">本轮 count {currentStep?.canvasState.valueRange?.count ?? 0} / mid {currentStep?.canvasState.valueRange?.mid ?? '—'}</span>
          </>}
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
  return `slow 是单步指针：i=${slowIndex}，下一站 ${nums[slowIndex]}。fast 是双步指针：i=${fastIndex} → ${firstHop} → ${secondHop}。进入环后 fast 每轮追近 1 个节点；两者沿箭头走到同一节点时即相遇。当前环内间隔 ${gap} 条边。`;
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

function renderValueRangeFrame(svg: d3.Selection<SVGSVGElement, unknown, null, undefined>, state: CanvasState, nums: number[]) {
  const layer = svg.select<SVGGElement>('.range-layer');
  const range = state.valueRange;
  if (!range) return;
  svg.selectAll('.array-layer, .region-layer, .edge-layer, .node-layer, .pointer-layer').style('visibility', 'hidden');
  layer.style('visibility', 'visible');
  layer.selectAll('*').interrupt();
  const barX = 120; const barY = 300; const barWidth = 760; const maxValue = nums.length - 1;
  layer.selectAll<SVGTextElement, string>('.range-caption').data(['答案不是数组下标，而是值域 [1, n] 中的一个数'], (d) => d).join('text').attr('class', 'range-caption').attr('x', 120).attr('y', 245).text((d) => d);
  layer.selectAll<SVGTextElement, string>('.range-interval').data([`候选重复值：${range.low} 到 ${range.high}`], (d) => d).join('text').attr('class', 'range-interval').attr('x', 120).attr('y', 270).text((d) => d);
  layer.selectAll<SVGLineElement, string>('.range-axis').data(['axis']).join('line').attr('class', 'range-axis').attr('x1', barX).attr('x2', barX + barWidth).attr('y1', barY).attr('y2', barY);
  const ticks = Array.from({ length: maxValue }, (_, index) => index + 1);
  layer.selectAll<SVGGElement, number>('.range-tick').data(ticks, String).join(
    (enter) => { const group = enter.append('g').attr('class', 'range-tick'); group.append('line'); group.append('text'); return group; },
    (update) => update,
    (exit) => exit.remove(),
  ).attr('transform', (value) => `translate(${barX + (value - 1) * barWidth / Math.max(1, maxValue - 1)},${barY})`)
    .select('line').attr('y1', -8).attr('y2', 8);
  layer.selectAll<SVGGElement, number>('.range-tick').select('text').attr('y', 26).attr('text-anchor', 'middle').text((value) => String(value));
  const zoneX = barX + (range.low - 1) * barWidth / Math.max(1, maxValue - 1);
  const zoneWidth = Math.max(8, (range.high - range.low) * barWidth / Math.max(1, maxValue - 1));
  layer.selectAll<SVGRectElement, string>('.candidate-zone').data(['zone']).join('rect').attr('class', 'candidate-zone').attr('x', zoneX).attr('y', barY - 14).attr('width', zoneWidth).attr('height', 28).attr('rx', 8);
  const midX = barX + (range.mid - 1) * barWidth / Math.max(1, maxValue - 1);
  layer.selectAll<SVGLineElement, number>('.mid-marker').data(range.mid && range.decision !== 'init' ? [range.mid] : []).join('line').attr('class', 'mid-marker').attr('x1', midX).attr('x2', midX).attr('y1', barY - 50).attr('y2', barY + 48);
  layer.selectAll<SVGTextElement, number>('.mid-label').data(range.mid && range.decision !== 'init' ? [range.mid] : []).join('text').attr('class', 'mid-label').attr('x', midX).attr('y', barY - 58).attr('text-anchor', 'middle').text((value) => `mid = ${value}`);
  const candidates = nums.map((value, index) => ({ value, index })).filter((item) => range.decision !== 'init' && item.value <= range.mid);
  const dots = layer.selectAll<SVGCircleElement, (typeof candidates)[number]>('.count-dot').data(candidates, (d) => String(d.index)).join('circle').attr('class', 'count-dot').attr('cx', (d) => barX + (d.value - 1) * barWidth / Math.max(1, maxValue - 1)).attr('cy', (_, index) => barY - 30 - (index % 4) * 12).attr('r', 5).attr('data-index', (d) => d.index);
  dots.attr('fill', (d) => d.value === range.mid && range.decision === 'found' ? '#2b9c70' : '#dda944');
  layer.selectAll<SVGTextElement, string>('.count-label').data([range.decision === 'init' ? '先观察候选范围；下一步才计算 mid 并扫描数组' : `count(values ≤ ${range.mid}) = ${range.count} · ${range.count > range.mid ? `count > mid，答案在左半区 [${range.low}, ${range.mid}]` : `count ≤ mid，答案在右半区 [${range.low}, ${range.high}]`}`], (d) => d).join('text').attr('class', 'count-label').attr('x', 120).attr('y', 390).text((d) => d);
  layer.selectAll<SVGTextElement, string>('.range-input').data([`输入数组：[${nums.join(', ')}]`], (d) => d).join('text').attr('class', 'range-input').attr('x', 120).attr('y', 430).text((d) => d);
  layer.selectAll<SVGTextElement, number>('.range-result').data(state.foundDuplicate === undefined ? [] : [state.foundDuplicate]).join('text').attr('class', 'range-result').attr('x', 120).attr('y', 485).text((value) => `区间收敛：low = high = ${value}，重复数是 ${value}`);
}

function renderFrame(svg: d3.Selection<SVGSVGElement, unknown, null, undefined>, state: CanvasState, nums: number[]) {
  const content = svg.select<SVGGElement>('.canvas-content');
  svg.select('.range-layer').style('visibility', 'hidden');
  svg.selectAll('.array-layer, .region-layer, .edge-layer, .node-layer, .pointer-layer').style('visibility', 'visible');
  const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260;
  content.selectAll('*').interrupt();
  renderArray(content.select<SVGGElement>('.array-layer'), state, nums, duration);
  renderRegions(content.select<SVGGElement>('.region-layer'), nums, duration);
  renderEdges(content.select<SVGGElement>('.edge-layer'), nums, duration);
  renderNodes(content.select<SVGGElement>('.node-layer'), state, nums, duration);
  renderPointers(content.select<SVGGElement>('.pointer-layer'), state, duration);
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
    return [{ id: `edge-${from}`, from, to, x1: a.x + dx / length * 25, y1: a.y + dy / length * 25, x2: b.x - dx / length * 30, y2: b.y - dy / length * 30, labelX: (a.x + b.x) / 2, labelY: (a.y + b.y) / 2 - 12 }];
  });
  layer.selectAll<SVGGElement, (typeof edges)[number]>('.edge-group').data(edges, (d) => d.id).join(
    (enter) => { const group = enter.append('g').attr('class', 'edge-group').attr('opacity', 0); group.append('line').attr('class', 'function-edge').attr('marker-end', 'url(#arrowhead)'); group.append('text').attr('class', 'edge-label').attr('text-anchor', 'middle'); return group; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  ).transition().duration(duration).attr('opacity', 1);
  const groups = layer.selectAll<SVGGElement, (typeof edges)[number]>('.edge-group');
  groups.select('line').attr('x1', (d) => d.x1).attr('y1', (d) => d.y1).attr('x2', (d) => d.x2).attr('y2', (d) => d.y2);
  groups.select('text').attr('x', (d) => d.labelX).attr('y', (d) => d.labelY).text((d) => `nums[${d.from}]=${d.to}`);
  layer.selectAll<SVGTextElement, string>('.edge-guide').data(['箭头方向：当前下标 → nums[当前下标]'], (d) => d).join('text').attr('class', 'edge-guide').attr('x', 24).attr('y', 34).text((d) => d);
}

function renderNodes(layer: d3.Selection<SVGGElement, unknown, null, undefined>, state: CanvasState, nums: number[], duration: number) {
  const { cycle, current } = getFunctionGraphPositions(nums);
  const nodes = state.linkedListNodes;
  const node = layer.selectAll<SVGGElement, (typeof nodes)[number]>('.function-node').data(nodes, (d) => d.id).join(
    (enter) => { const g = enter.append('g').attr('class', 'function-node').attr('opacity', 0); g.append('circle').attr('r', 29); g.append('text').attr('class', 'node-value').attr('text-anchor', 'middle').attr('y', 5); g.append('text').attr('class', 'node-index').attr('text-anchor', 'middle').attr('y', -40); g.append('text').attr('class', 'node-sublabel').attr('text-anchor', 'middle').attr('y', 48); g.append('text').attr('class', 'node-value-label').attr('text-anchor', 'middle').attr('y', 64); return g; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  );
  node.transition().duration(duration).attr('opacity', 1).attr('transform', (d) => `translate(${d.x},${d.y})`);
  node.select('circle').transition().duration(duration).attr('fill', (d) => d.isCycleEntry ? '#17765b' : d.highlighted ? '#dda944' : cycle.includes(Number(d.id.slice(5))) ? '#315e52' : '#243a37').attr('stroke', (d) => d.isCycleEntry ? '#55bd95' : d.highlighted ? '#f5cc72' : '#66867b').attr('stroke-width', (d) => d.highlighted ? 4 : 2);
  node.select('.node-value').text((d) => d.id.slice(5));
  node.select('.node-index').text((d) => `节点 / 下标 ${d.id.slice(5)}`);
  node.select('.node-sublabel').text('下一条边 ↓');
  node.select('.node-value-label').text((d) => `nums[${d.id.slice(5)}]=${nums[Number(d.id.slice(5))]}`);
  layer.selectAll<SVGTextElement, number>('.cycle-entry-label').data(cycle.length && nodes.some((n) => n.isCycleEntry) ? [current] : []).join('text').attr('class', 'cycle-entry-label').attr('x', (d) => nodes.find((n) => n.id === `node-${d}`)?.x ?? 0).attr('y', (d) => (nodes.find((n) => n.id === `node-${d}`)?.y ?? 0) + 60).text('环入口');
}

function renderPointers(layer: d3.Selection<SVGGElement, unknown, null, undefined>, state: CanvasState, duration: number) {
  const pointers = layer.selectAll<SVGGElement, (typeof state.pointers)[number]>('.pointer').data(state.pointers, (d) => d.name).join(
    (enter) => { const group = enter.append('g').attr('class', 'pointer').attr('opacity', 0); group.append('path').attr('d', 'M0,0 L-7,10 L7,10 Z'); return group; },
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  );
  pointers.transition().duration(duration).attr('opacity', 1).attr('transform', (d, i) => `translate(${182 + d.targetIndex * 84},${143 + i * 12})`);
  pointers.select('path').attr('fill', (d) => d.color);
  pointers.select('path').attr('fill', (d) => d.color);
}

function renderAnnotations(layer: d3.Selection<SVGGElement, unknown, null, undefined>, state: CanvasState, duration: number) {
  layer.selectAll<SVGTextElement, (typeof state.annotations)[number]>('.annotation').data(state.annotations, (d) => d.id).join(
    (enter) => enter.append('text').attr('class', 'annotation').attr('text-anchor', 'middle').attr('opacity', 0),
    (update) => update,
    (exit) => exit.transition('exit').duration(duration).attr('opacity', 0).on('end', function () { d3.select(this).remove(); }),
  ).transition().duration(duration).attr('opacity', 1).attr('x', (d) => d.x).attr('y', (d) => d.y).attr('fill', (d) => d.color).attr('font-size', (d) => d.fontSize || 14).text((d) => d.text);
}

export default Canvas;
