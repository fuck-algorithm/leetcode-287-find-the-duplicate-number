# 验收报告

## 基本信息

- 题目：LeetCode 287. 寻找重复数
- 仓库：https://github.com/fuck-algorithm/leetcode-287-find-the-duplicate-number
- 日期：2026-12-01

## 阶段判定（M0-M4）

- 当前阶段：M4（发布封版）
- 进入下一阶段条件是否满足：是
- 说明：阶段通过不等于最终通过，仍需满足 B1-B7

## 本轮变更概览

1. 按 leetcode-skills 模板重建工程骨架：`components/`、`features/`、`services/`、`tests/`、`scripts/`、`docs/`，
   加入 Vitest 单测、Playwright 18 条 E2E、`qa:guard` 门禁与覆盖率的 CI 步骤。
2. 两套解法全部重做为“一步一个语义动作”的分镜：
   - 快慢指针：建立函数图 → 首次 slow/fast 移动 → 每轮（比较 / slow 一步 / fast 两步）→ 相遇 → 换桩 → 每轮同步前进 → 返回。
   - 值域二分：初始化值域 → 取 mid → 逐个扫描计数（含计数箭头）→ 判定 → 收缩区间 → 收敛返回。
3. 画布渲染器升级：节点支持圆形/矩形（数组格子不再用裸数字）、边端点按形状计算、标签按实际尺寸估算宽度、
   矩形格子独立状态色、计数箭头只在本步计入时出现。
4. 布局改为「结构规则 → 一次等比缩放居中」，输入为 5 个元素或 10 个元素都铺满画布。

## 最终判定模型（B1-B7）

| Gate | 说明 | 结果（PASS/FAIL） | 证据 |
| --- | --- | --- | --- |
| B1 | 一票否决项为 0 | PASS | 见下方“一票否决核查” |
| B2 | lint/type-check/build/test:coverage/test:e2e 全通过 | PASS | `npm run qa:full` 全绿 |
| B3 | Playwright 必过集合 100% 通过 | PASS | 18/18 passed（15 通用 + 3 题目专属） |
| B4 | AC-001~AC-023 全部通过 | PASS | 见逐条验收表 |
| B5 | P0/P1 缺陷为 0 | PASS | 缺陷记录表为空 |
| B6 | Rubric 综合分 >= 80 | PASS | 86 分 |
| B7 | 证据完整 | PASS | 覆盖率报告、E2E 输出、ANIMATION_SPEC、本报告 |

## 一票否决核查

| 项 | 结论 |
| --- | --- |
| 紫色主题 | 无（`qa:guard` + E2E-015 双检） |
| 分镜与代码高亮错位 | 无；行号由源码 `// anchor:id` 注释自动推导，单测断言每个 anchor 在四种语言中都存在 |
| 进度条 / 快捷键失效 | 无（E2E-007/008） |
| 非法输入崩溃 | 无（单测覆盖 10 类非法输入，E2E-003） |
| lint/type-check/build 失败 | 无 |
| 覆盖率不达标 | 无（lines 95.39% / functions 96.29% / branches 90.3%） |
| 二维码缺失/404 | 无（`public/assets/qrcode-community.png`，生产预览实测 200） |
| 整屏重建闪烁 | 无（全部 keyed join，禁止 `selectAll('*').remove()`） |
| 缺徽标/解说/图例 | 无（E2E-001/017 + 单测断言解说唯一） |
| 空间分配失衡 | 无（1366×768：非画布 20.6% / 画布 77.4% / SVG 63.8%） |

## AC 逐条验收结果

| AC-ID | 结果 | 证据 | 备注 |
| --- | --- | --- | --- |
| AC-001 | PASS | E2E-001 实测 1920×1080 与 1366×768 | 非画布 14.6%/20.6%，画布 83.9%/77.4%，SVG 74.3%/63.8% |
| AC-002 | PASS | E2E-002 标题含 287 且新标签 | — |
| AC-003 | PASS | E2E-002 hot100 链接 | — |
| AC-004 | PASS | E2E-002/014 | — |
| AC-005 | PASS | GitHubBadge TTL 3600s + 过期缓存回退 + 失败显示 0 | 单测覆盖签名解析 |
| AC-006 | PASS | E2E-011 两解法切换后步数回到 Step 1 | 两解法独立 SolutionDefinition |
| AC-007 | PASS | E2E-003/004 + parseNums 单测 | 非法输入保留上一帧 |
| AC-008 | PASS | E2E-005/006 | 四语言 + 记忆 |
| AC-009 | PASS | E2E-009 | 缩放/平移 |
| AC-010 | PASS | 图节点/数组格子/值域刻度随步骤联动 | ANIMATION_SPEC §2 |
| AC-011 | PASS | E2E-007/008 | — |
| AC-012 | PASS | E2E-013 | — |
| AC-013 | PASS | E2E-012 比例误差 < 2% | — |
| AC-014 | PASS | qa:guard + E2E-015 | — |
| AC-015 | PASS | deploy.yml 含 guard/lint/type-check/coverage/e2e/build/configure-pages/upload/deploy | — |
| AC-016 | PASS | lint / type-check / build 均 exit 0 | — |
| AC-017 | PASS | 18/18 E2E 通过 | — |
| AC-018 | PASS | README 仅标题 + 一句话 + 链接 | — |
| AC-019 | PASS | lines 95.39% / funcs 96.29% / branches 90.3% | 阈值 60/60/50 |
| AC-020 | PASS | `tests/unit/` 9 个测试文件 | — |
| AC-021 | PASS | package.json 含 test:unit 与 vitest | — |
| AC-022 | PASS | `parseNums` 正负向单测 + 两种解法都注册该校验 | — |
| AC-023 | PASS | ANIMATION_SPEC + E2E-006/017 + exitCleanup 单测 | reduced motion 走 motionDuration=0 |

## 验收轮次记录（Round N）

| Round | 失败项 | 缺陷等级 | 根因 | 修复动作 | 复测结果 | 结论 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 单测：解说重复、current 数量超限、边引用不存在的下标 | P1 | 链外下标也画了出边；fast 解说模板重样 | 只画链上节点的边；fast 解说加入轮次与回环说明 | 28/28 通过 | PASS |
| 2 | E2E：空间预算超限（1366×768 非画布 26.7%） | P1 | 输入栏换成两行 | 样例/随机按钮并入输入行，页签压缩到 27px | 20.6% | PASS |
| 3 | E2E：进度条拖拽未跳到末尾；拖拽后无过渡帧 | P1 | 轨道只有 10px 且带 overflow 裁剪 | 轨道命中区 18px、改 pointer 事件 | 拖拽命中 | PASS |
| 4 | 视觉：数组格子显示为黑块；矩形定位偏移 | P1 | rect 未命名类、坐标未减半宽 | 新增 node-box 与状态样式、rect 以中心定位 | 正常显示 | PASS |
| 5 | 视觉：值域二分画面只占左上角 | P2 | 刻度与数组共用一套逻辑坐标 | 值域轴与数组各自铺满 1120px 再统一缩放 | 铺满画布 | PASS |
| 6 | 线上：值域二分扫描帧把 mid/count 显示成 “—” | P1 | 指标按 decision==='init' 判断，扫描帧也属于 init | 改为按是否已取得 mid 判断，并补单测 | 线上指标正常 | PASS |
| 7 | 线上：判定帧「保留左半」卡片压住 mid 徽标 | P2 | 标签偏移未给节点徽标留位 | 标签为徽标预留 16px；结果帧副标题改短 | 线上无重叠 | PASS |

## 质量评分（Rubric）

| 项目 | 分数（0-5） | 备注 |
| --- | --- | --- |
| 首屏信息架构 | 4 | 单屏、画布占主体 |
| 分镜清晰度 | 4 | 一步一动作，解说含原因 |
| 动效与运动语法 | 4 | keyed join + 统一 motion token |
| 代码同步准确性 | 4 | 锚点由源码注释推导，四语言一致 |
| 画布信息密度 | 4 | 上下呼应（数组与下标/值域与计数） |
| 交互可控性 | 4 | 快捷键、进度条、倍速、解法切换 |
| 多解法可比性 | 4 | 两解法独立分镜与坐标系 |
| 稳定性 | 5 | 10 类非法输入 + 30 次随机 |
| 工程发布质量 | 4 | CI 含 guard/测试/构建/部署 |
| 文档完整性 | 4 | 7 份 docs + 验收报告 |

- Rubric 综合分：86

## 命令结果

```bash
npm run qa:full   # guard + lint + type-check + build + test:coverage + test:e2e 全绿
```

- 单测：72 passed（9 个文件）
- E2E：18 passed
- 覆盖率：lines 95.39% / functions 96.29% / branches 90.3%

## 缺陷记录

| ID | 等级 | 描述 | 状态 |
| --- | --- | --- | --- |
| | | 无未闭环 P0/P1 | 已闭环 |

## 本轮交付（2026-12-03）

- 用户反馈：演示动画难以理解；本轮按新手视角复核并修正教学步骤。
- 变更：Floyd 路线逐边展开；前测/复测使用不同题面；前测不泄露答案、提交后自动播放、播完才可复测。入口距离关系更正为 `a+b=kC`，其中 `a` 是起点到入口距离，`b` 是入口沿环正向到相遇点距离；默认样例 `a=3,b=1,C=2`，因此 `3+1=2×2`。
- 本地验证：单测 83 项；Playwright 19 项（2 workers）；lint/type-check/build/qa:guard 通过。覆盖率 lines 89.72% / functions 90.17% / branches 90.41%。
- Pages：提交 `079c63a`；Actions run `47080091777` 成功。线上首页 HTTP 200，加载带哈希构建资源；浏览器实测前测反馈、自动播放、未播完禁用复测、末步启用复测，控制台无页面异常。
- 追加教学修正：`fast = nums[nums[fast]]` 的第一帧只显示临时查表下标，fast 徽标留在原格；第二帧才显示跨两条边的一次赋值和最终落点。对应单测断言中间帧与最终帧的焦点位置。
- 入口证明采用标准定义：`a` 起点到入口，`b` 入口沿环到相遇点，`C` 环长；`a+b=kC`。默认示例 `3+1=2×2`。
- 用户理解边界：线上走查由自动化浏览器完成，不是真实新手研究；不声称理解率提升或因果效果已验证。

## 本轮交付（2026-12-14）

- 依据 leetcode-skills 方法论（B04-C003 因果切步、B04-C007-R04 终止检查、B04-C011 拆步判定、B08-C004-R02 mid 独立可见）复核两套分镜，修正四处教学缺口：
  1. **Floyd 终止帧缺失**：第一阶段 `while (slow != fast)` 为 false 单独成 `compare` 帧（绑定 `while`），随后才进入相遇；第二阶段每轮先判断 `phase2`，循环结束再单独成帧，最后才 `return` / `done`。终止帧不推动指针，可从最后一轮回退验证。
  2. **Floyd 使用代码外变量**：第二阶段原用 `pre1`/`pre2`，真实代码复用的是 `slow`/`fast`（`slow = 0`）。徽标、指标、解说与 ANIMATION_SPEC 统一改为 `slow`/`fast`，锚点换到真实的 `meet`。
  3. **值域二分 mid 误标为读取**：`mid = low + ⌊(high - low) / 2⌋` 改为独立 `calculate` 帧（B08-C004-R02）；`StepOperation` 增加 `calculate` / `update` 及对应徽标文案。
  4. **扫描读取夹带计数写回**：每格先 `read` 判断 `≤ mid`（count 不变），条件成立才另起 `update` 帧展示 `count: 旧 → 新` 与计数箭头，满足 AC-023「读取不得夹带累加」；`while` 退出（`low = high`）也单独成 `compare` 帧。
- 其它：单测修正一处 O(n²) 重建导致的超时，并新增四条红灯→绿灯断言；`playwright.config.ts` 超时放宽到 120s（逐帧步进到末尾的用例随分镜增长）。
- 本地验证：`type-check` / `lint` / `build` / `qa:guard` 通过；单测 89 项通过，覆盖率 lines 90.25% / functions 90.2% / branches 90.26%；Playwright 19 项通过（15 通用 + 4 题目专属，用本机缓存 chromium-1217 执行）。
- 环境限制：本机为 Ubuntu 20.04，`playwright install chromium` 不支持该平台，E2E 用缓存浏览器经临时配置执行，不进入提交；CI 在 Ubuntu 24.04 上使用常规安装。
- 线上验收：见下方「线上验收（GitHub Pages）」本轮追加记录。

## 豁免项（如有）

- 本轮未进行真实参与者可理解性研究；不得据此声称目标用户已经理解。

## 线上验收（GitHub Pages）

- 部署提交：`e025c5d`（工作流 `Deploy to GitHub Pages` run `49138508091`，build-and-deploy job 全步骤 success）
- 线上首页 HTTP 200，加载本次构建资源 `/leetcode-287-find-the-duplicate-number/assets/index-DszxxG6t.js`（哈希与本地 `dist/` 一致）
- 浏览器实测（缓存 chromium，1920×1080）：
  - Floyd 共 35 步；`Step 22` 为「第一阶段结束：slow 与 fast 已经重合」`比较` 徽标、绑定 `while`；`Step 34` 为「第二阶段结束：两指针在入口重逢」`比较`、绑定 `phase2`；此后才 `match`/`done`。
  - 第二阶段每轮先出现「第 N 轮开始：slow 和 fast 还没重逢」`比较`，再 `slow 跳一格`、`fast 跳一格`；标题与解说均不再出现 `pre1`/`pre2`。
  - 值域二分共 23 步：2 个 `calculate`（`取中点 mid = 2`，指标 `count` 为 0，未提前扫描）、4 个 `update`（`count 写回`）、`Step 22` 为「循环结束：low = high = 2」`比较`。
  - 控制台无页面脚本错误；仅 `api.github.com/repos/...` 匿名 Star 请求 403（GitHub 未认证限流，页面按设计回退显示 0，非本轮回归）。

## 最终结论

- B1-B7 全部通过，结论为 `PASS`。
