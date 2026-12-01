# 动画规格说明（ANIMATION_SPEC）— LeetCode 287 寻找重复数

> 对应验收项：AC-023（动效语法与教学层完整）。
> 方法论见 Skill 内置的《动画与运动设计规范》（`references/08-animation-motion-design.md`）。
> 两种解法各有独立的 `SolutionDefinition`、独立步骤序列与独立画布坐标系。

## 1. 结构与焦点总览

| 项目 | 快慢指针（Floyd） | 值域二分 |
| --- | --- | --- |
| 主结构 | 函数图：圆点 = 下标 i，边 = i → nums[i] | 值域轴：圆点 = 值 1..n |
| 辅助结构 | 上方数组格子（值 nums[i]），与圆点同属一个下标 | 下方数组格子，作为计数来源 |
| 标量 | `slow`、`fast`、`pre1`、`pre2`、当前轮次 | `low`、`high`、`mid`、`count` |
| 每步焦点上限 | 1 个 `current`，至多 2 个 `compare` | 1 个 `current` |
| 典型步数 | 9–29（示例1 为 22） | 13–41（随 n 增长） |
| 稳定 ID | 图节点 `n{i}`、格子 `a{i}`、边 `e{i}` | 值域刻度 `t{v}`、格子 `a{i}`、轴连线 `axis-{v}` |

## 2. 步骤规划表（快慢指针，示例 1 `[1,3,4,2,2]`）

| step | operation | 焦点元素 | 状态变化 | 解说要点 | 代码锚点 |
| --- | --- | --- | --- | --- | --- |
| 0 | init | 下标 0 | 0: idle → current | 建图：重复值让两个下标汇入同一圆点，形成环 | init |
| 1 | move | slow 落点 | 0 → visited，落点 current | slow 走一条边，用箭头指向新位置 | slow-1 |
| 2 | read | fast 第一跳 | fast 中间位置 current | fast 读第一层 nums，先到中间位置 | fast-2 |
| 3 | move | fast 落点 | 中间位置 visited，落点 current | fast 走完两条边 | fast-2 |
| 4 | compare | slow / fast | slow current、fast compare | 位置不同，说明环内追及距离 | while |
| 5 | move | slow 新位置 | 旧位置 visited | slow 每次只走一条边 | slow-step |
| 6 | move | fast 新位置 | 两条边都留痕 | fast 读两个 nums | fast-step |
| … | … | … | 重复 4–6 | 直到相遇 | while |
| n-1 | compare | 相遇点 | 相遇点 done（主体） | 相遇 ≠ 入口，换桩 | meet |
| n | init | pre1=0、pre2=相遇点 | 两指针同时 current/compare | 解释 a = kC - b | meet |
| n+k | move | pre1/pre2 | 落点 current，旧点 visited | 两指针等速同步前进 | sync-step / sync-step-2 |
| 末 | done | 环入口 | 入口 done，入口值格子 done | 返回重复值 | return |

要求：

- 每个 step 只有一种语义动作（`operation`），解说互不重复。
- 相邻步骤至少 60% 元素位置不变（固定坐标，全部由输入一次计算）。
- 焦点离开后转 `visited`，最终结果转 `done`。

## 3. 运动语法

| 变化 | 实现 | 时长（1x） | 缓动 |
| --- | --- | --- | --- |
| 入场 | 0.6 倍缩放 + 淡入（`easeBackOut`） | 220ms | easeBackOut |
| 移动 | `transform` 平移到新坐标 | 360ms | easeCubicOut |
| 状态切换 | CSS 颜色过渡 | 240ms | ease |
| 退场 | 淡出后由 `fadeOutAndRemove` 移除 | 180ms | easeCubicIn |
| 箭头 | `pathLength=1` + dash offset 生长 | 420ms | easeCubicOut |

时间 token 全部来自 `features/animation/motion.ts` 的 `MOTION`；停留时间 1000ms，
任何过渡 ≤ 停留 × 0.45，倍速播放时动画与停留按倍率同步缩放。

## 4. 状态图例

| 状态 | 含义 | 本题是否使用 |
| --- | --- | --- |
| `current` | 当前焦点（指针落点 / 当前扫描格） | 是 |
| `compare` | 另一侧参与比较的指针 | 是（Floyd 第二阶段） |
| `visited` | 指针走过 / 已被计入 count | 是 |
| `done` | 环入口、重复值 | 是 |
| `path` | 最终路径 | 否 |
| `error` | 冲突/剪枝 | 否 |

- 图例固定在画布底部，跨步骤与跨解法都不变，顺序不重排。
- 颜色不是唯一信号：`current` 带外圈虚线与光晕，`done` 加粗描边并配文字徽标。
- 禁止紫色；同屏高饱和色只有绿（current）/琥珀（compare）/深绿（done）三种。

## 5. 辅助结构容器（栈 / 队列）

本题不使用栈或队列，没有 `CanvasContainer`。数组格子用 `shape: 'rect'` 的圆角矩形节点表达，
与圆形下标节点共用同一套状态色板与 `renderNodes` 的 keyed join（容器渲染器与测试仍完整保留，
供后续题目复用）。

## 6. 箭头与标注规范

| 项目 | 规则 |
| --- | --- |
| 指针箭头 | 文字写「slow 走 1 条边」「fast 第 2 条边」「pre1 走 1 条边」等动作 + 对象 |
| 计数箭头 | 值域二分仅在本步计入时画「≤ mid 计入 count」，不计入时不画 |
| 标注文字 | `text` 说明对象（起点 / 相遇点 / 环入口），`detail` 说明下一步或原因 |
| 标注位置 | 按标签实际尺寸 + 节点半径 + 14px 间距计算；矩形节点按半宽/半高计算 |
| 引导线 | `variant: 'pointer'` 时画；callout 不画，避免压住节点 |
| 层级 | 容器 < 边 < 箭头 < 节点 < 标签 |

## 7. 稳定布局、空间预算与坐标

**画布优先**：1366×768 实测非画布区域 20.6%（≤26%），画布卡片 77.4%（≥62%），SVG 63.8%（≥50%）；
1920×1080 为 14.6% / 83.9% / 74.3%。顶部栏 44px 单行，控制栏 48px 单行，外层间距只用 4/8/12/16px。

- 逻辑画布 1200×720，按容器比例扩展 `viewBox`，无黑边。
- Floyd：先按结构规则排逻辑坐标（前缀水平、环沿椭圆、数组格子在最上方），
  再用 `fitToCanvas` 一次等比缩放居中；`slow`/`fast` 与 `pre1`/`pre2` 都用节点徽标 + 指针箭头表达。
- 值域二分：值域刻度一行（1..n 横向铺满 1120 逻辑像素），数组一行按出现顺序同样铺满，二者统一缩放居中。
- 节点最小间距 ≥ 2 × radius + 16；环上节点按 `max(190, size*62)` 的椭圆半径展开。
- 稳定 ID 规则：`n{下标}`、`a{下标}`、`e{下标}`、`t{值}`、`axis-{值}`，跨步骤复用。
- 镜头：默认全览居中；输入变化或切换解法时重置缩放；用户手动缩放/平移后本次播放不再自动移动。

## 8. 教学层

- 步骤标题：`Step N / 总数 · 解法名 · 动作`，与操作徽标并排。
- 操作徽标由 `step.operation` 渲染（初始化 / 读取 / 比较 / 移动 / 完成）。
- 解说使用“动作 + 对象 + 原因/结果”，1–2 句，相邻不重复。
- 指标：固定 3 个（Floyd：节点/环长/轮次；值域：候选值域/mid/count）。
- 代码同步：每步绑定 `anchorIds`，行号由源码里的 `// anchor:id` 注释自动推导；
  变量旁注只展示当前 2–4 个关键变量。
- 图例与指标全部来自当前快照，不按动画进度临时计算。

## 9. 无障碍

- `prefers-reduced-motion: reduce` 时 JS 过渡时长归零（`motionDuration` 返回 0），
  CSS 过渡与脉冲动画关闭，但状态、解说、图例、代码高亮仍完整更新。
- 状态不只靠颜色：current 有虚线外圈，done 有加粗描边与文字徽标，visited 有 + 徽标。

## 10. 验收清单

- [x] 相邻步骤位置稳定，无整屏重绘闪烁（全部 keyed join + 过渡）。
- [x] 每步只有一个焦点，旧焦点转 `visited`。
- [x] 每步有 `operation` 徽标与独立解说（单测断言互不重复）。
- [x] 图例始终可见且跨步骤稳定。
- [x] 代码高亮、变量旁注、画布、解说四者同步。
- [x] 1x 播放节奏可读；3x 播放过渡不排队、不闪回。
- [x] 随机跳步 10 次、快速切换解法 3 次，画面与目标步骤一致且无残留元素（E2E-011/E2E-017 + exitCleanup 单测）。
- [x] reduced motion 下信息完整。
- [x] 无紫色、无重叠、无箭头穿过节点中心（矩形格子端点从边框计算）。
- [x] 值域刻度、候选区间、count 计数与箭头逐帧正确。
