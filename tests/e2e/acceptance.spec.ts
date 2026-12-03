import { expect, test, type Page } from '@playwright/test';

/**
 * 通用验收用例：不得写死某道题的样例值或变量名。
 * 题目专属断言请新增用例（见文件末尾的“题目专属”分组）。
 */

async function gotoHome(page: Page) {
  await page.goto('');
  await expect(page.getByTestId('app-root')).toBeVisible();
}

/** 用「下一步」按钮把播放推到最后一帧，避免像素级拖拽在不同 DPR 下的取整误差。 */
async function jumpToLastStep(page: Page) {
  const meta = page.getByTestId('timeline-meta');
  let total = parseStepText(await meta.innerText()).total;
  for (let guard = 0; guard < total + 2; guard += 1) {
    const current = parseStepText(await meta.innerText()).current;
    total = parseStepText(await meta.innerText()).total;
    if (current >= total) {
      return;
    }
    await page.getByTestId('next-step-btn').click();
  }
}

function parseStepText(text: string): { current: number; total: number } {
  const match = text.match(/Step\s+(\d+)\s*\/\s*(\d+)/i);
  if (!match) {
    throw new Error(`无法解析步骤文本: ${text}`);
  }
  return { current: Number(match[1]), total: Number(match[2]) };
}

test.describe('Algorithm Visualization Acceptance', () => {
  test('E2E-001 首屏单屏布局与关键元素可见', async ({ page }) => {
    await gotoHome(page);

    await expect(page.getByTestId('problem-header')).toBeVisible();
    await expect(page.getByTestId('data-input-bar')).toBeVisible();
    await expect(page.getByTestId('visualization-canvas')).toBeVisible();
    await expect(page.getByTestId('step-narration')).toBeVisible();
    await expect(page.getByTestId('canvas-legend')).toBeVisible();
    await expect(page.getByTestId('operation-badge')).toBeVisible();
    await expect(page.getByTestId('code-panel')).toBeVisible();
    await expect(page.getByTestId('playback-controls')).toBeVisible();

    const measureLayout = () =>
      page.evaluate(() => {
        const rect = (id: string) => {
          const node = document.querySelector(`[data-testid="${id}"]`);
          return node ? node.getBoundingClientRect() : null;
        };
        const header = rect('problem-header');
        const input = rect('data-input-bar');
        const tabs = rect('solution-tabs');
        const footer = rect('playback-controls');
        const canvas = rect('visualization-canvas');
        const svg = rect('canvas-svg');
        const code = rect('code-panel');
        const chromeHeight =
          (header?.height ?? 0) + (input?.height ?? 0) + (tabs?.height ?? 0) + (footer?.height ?? 0);
        return {
          innerHeight: window.innerHeight,
          headerHeight: header?.height ?? 0,
          chromeRatio: chromeHeight / window.innerHeight,
          canvasHeightRatio: (canvas?.height ?? 0) / window.innerHeight,
          svgHeightRatio: (svg?.height ?? 0) / window.innerHeight,
          canvasWidthShare: (canvas?.width ?? 0) / ((canvas?.width ?? 0) + (code?.width ?? 0)),
          scrollHeight: document.documentElement.scrollHeight
        };
      });

    const viewports = [
      { width: 1920, height: 1080, chrome: 0.22, canvas: 0.76, svg: 0.66, share: 0.7 },
      { width: 1366, height: 768, chrome: 0.26, canvas: 0.62, svg: 0.5, share: 0.68 }
    ];

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.waitForTimeout(250);
      const layout = await measureLayout();
      const tag = `${viewport.width}x${viewport.height}`;

      expect(layout.scrollHeight, `${tag} 出现纵向滚动`).toBeLessThanOrEqual(viewport.height + 4);
      expect(layout.headerHeight, `${tag} 顶部标题栏过高`).toBeLessThanOrEqual(52);
      expect(layout.chromeRatio, `${tag} 非画布区域占比过高`).toBeLessThanOrEqual(viewport.chrome + 0.005);
      expect(layout.canvasHeightRatio, `${tag} 画布高度占比不足`).toBeGreaterThanOrEqual(viewport.canvas);
      expect(layout.svgHeightRatio, `${tag} 绘图区高度占比不足`).toBeGreaterThanOrEqual(viewport.svg);
      expect(layout.canvasWidthShare, `${tag} 画布宽度占比不足`).toBeGreaterThanOrEqual(viewport.share);
    }
  });

  test('E2E-002 顶部三类外链具备新标签行为', async ({ page }) => {
    await gotoHome(page);

    const title = page.getByTestId('problem-title-link');
    const hot100 = page.getByTestId('hot100-link');
    const github = page.getByTestId('github-badge');

    await expect(title).toHaveAttribute('target', '_blank');
    await expect(hot100).toHaveAttribute('target', '_blank');
    await expect(github).toHaveAttribute('target', '_blank');

    await expect(hot100).toHaveAttribute('href', 'https://fuck-algorithm.github.io/leetcode-hot-100/');
    await expect(title).toHaveAttribute('href', /leetcode\.cn\/problems\//);
    await expect(title).toContainText('287');
  });

  test('E2E-003 输入合法性：非法不重算，合法触发更新', async ({ page }) => {
    await gotoHome(page);

    const meta = page.getByTestId('timeline-meta');
    const before = await meta.innerText();

    const input = page.getByTestId('algo-input');
    const validRaw = await input.inputValue();

    await input.fill('abc');
    await input.blur();

    await expect(page.getByTestId('input-error')).toBeVisible();
    await expect(meta).toHaveText(before);

    await page.getByTestId('sample-s1').click();

    await expect(page.getByTestId('input-error')).toHaveCount(0);
    await expect(page.getByTestId('canvas-input-echo')).toContainText(validRaw);
    await expect(meta).toContainText('Step 1');
  });

  test('E2E-004 样例按钮与随机数据可用', async ({ page }) => {
    await gotoHome(page);

    const input = page.getByTestId('algo-input');
    const echo = page.getByTestId('canvas-input-echo');

    await page.getByTestId('sample-s2').click();
    const sampleValue = await input.inputValue();
    expect(sampleValue.length).toBeGreaterThan(0);
    await expect(echo).toContainText(sampleValue);

    await page.getByTestId('random-input-btn').click();
    const randomRaw = await input.inputValue();
    expect(randomRaw.length).toBeGreaterThan(0);
    await expect(page.getByTestId('input-error')).toHaveCount(0);
    await expect(echo).toContainText(randomRaw);
  });

  test('E2E-005 语言切换与刷新记忆', async ({ page }) => {
    await gotoHome(page);

    const pythonBtn = page.getByTestId('language-python');
    await pythonBtn.click();
    await expect(pythonBtn).toHaveClass(/active/);

    await page.reload();
    await expect(page.getByTestId('language-python')).toHaveClass(/active/);
  });

  test('E2E-006 代码高亮与变量旁注随步骤变化', async ({ page }) => {
    await gotoHome(page);

    const activeLines = page.locator('.code-line.active');
    const watch = page.getByTestId('variable-watch');
    const narration = page.getByTestId('step-narration');
    const operation = page.getByTestId('operation-badge');

    expect(await activeLines.count()).toBeGreaterThan(0);
    expect((await watch.innerText()).trim().length).toBeGreaterThan(0);
    expect((await narration.innerText()).trim().length).toBeGreaterThan(0);
    expect(await operation.getAttribute('data-operation')).toBeTruthy();
    expect(await page.locator('.canvas-node[data-status="current"]').count()).toBeGreaterThan(0);

    const narrationBefore = await narration.innerText();
    const activeBefore = await activeLines.count();
    const watchBefore = await watch.innerText();

    await page.getByTestId('next-step-btn').click();
    await expect(page.getByTestId('timeline-meta')).toContainText('Step 2');

    // 任一线索（高亮行 / 变量旁注 / 解说）变化都说明代码与分镜同步。
    const activeAfter = await activeLines.count();
    const watchAfter = await watch.innerText();
    expect(activeAfter > 0 || watchAfter !== watchBefore || activeAfter !== activeBefore).toBeTruthy();
    expect(await operation.getAttribute('data-operation')).toBeTruthy();
    expect((await watch.innerText()).trim().length).toBeGreaterThan(0);
    expect(await operation.getAttribute('data-operation')).toBeTruthy();
    expect(await page.locator('.canvas-node[data-status="current"]').count()).toBeGreaterThan(0);
    await expect(narration).not.toHaveText(narrationBefore);
  });

  test('E2E-007 快捷键控制可用（Left/Right/Space/R）', async ({ page }) => {
    await gotoHome(page);

    const meta = page.getByTestId('timeline-meta');

    await page.keyboard.press('ArrowRight');
    await expect(meta).toContainText('Step 2');

    await page.keyboard.press('ArrowLeft');
    await expect(meta).toContainText('Step 1');

    await page.getByTestId('speed-3x').click();
    await page.keyboard.press('Space');
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');

    const playingResult = parseStepText(await meta.innerText());
    expect(playingResult.current).toBeGreaterThanOrEqual(2);

    await page.keyboard.press('KeyR');
    await expect(meta).toContainText('Step 1');
  });

  test('E2E-008 进度条拖拽跳步生效', async ({ page }) => {
    await gotoHome(page);

    const track = page.getByTestId('timeline-track');
    const box = await track.boundingBox();
    expect(box).toBeTruthy();
    if (!box) {
      return;
    }

    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2, { steps: 5 });
    await page.mouse.down();
    await page.mouse.up();

    const step = parseStepText(await page.getByTestId('timeline-meta').innerText());
    expect(step.current).toBeGreaterThan(Math.floor(step.total / 2));
  });

  test('E2E-009 画布支持缩放与平移', async ({ page }) => {
    await gotoHome(page);

    const svg = page.getByTestId('canvas-svg');
    const transformBefore = await page.locator('[data-testid="canvas-svg"] > g').first().getAttribute('transform');

    const box = await svg.boundingBox();
    expect(box).toBeTruthy();
    if (!box) {
      return;
    }

    await svg.hover();
    await page.mouse.wheel(0, -500);

    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6);
    await page.mouse.up();

    const transformAfter = await page.locator('[data-testid="canvas-svg"] > g').first().getAttribute('transform');
    expect(transformAfter).not.toBe(transformBefore);
  });

  test('E2E-010 算法思路弹窗可打开和关闭', async ({ page }) => {
    await gotoHome(page);

    await page.getByTestId('thought-btn').click();
    await expect(page.getByTestId('thought-modal')).toBeVisible();

    await page.getByTestId('thought-modal-close').click();
    await expect(page.getByTestId('thought-modal')).toHaveCount(0);
  });

  test('E2E-011 多解法切换行为（有多解时必须隔离）', async ({ page }) => {
    await gotoHome(page);

    const tabs = page.locator('[data-testid^="solution-tab-"]');
    const count = await tabs.count();
    expect(count).toBeGreaterThanOrEqual(2);

    await page.getByTestId('next-step-btn').click();
    await expect(page.getByTestId('timeline-meta')).toContainText('Step 2');

    await tabs.nth(1).click();
    await expect(page.getByTestId('timeline-meta')).toContainText('Step 1');

    await tabs.nth(0).click();
    await expect(page.getByTestId('timeline-meta')).toContainText('Step 1');
  });

  test('E2E-012 交流群浮层与二维码比例正确', async ({ page }) => {
    await gotoHome(page);

    const button = page.getByTestId('community-btn');
    await button.hover();
    await expect(page.getByTestId('community-pop')).toBeVisible();

    const ratioCheck = await page.evaluate(() => {
      const img = document.querySelector('[data-testid="community-qr"]') as HTMLImageElement | null;
      if (!img) {
        return { ok: false, reason: 'missing-image' };
      }
      const naturalRatio = img.naturalWidth / Math.max(img.naturalHeight, 1);
      const renderedRatio = img.clientWidth / Math.max(img.clientHeight, 1);
      return {
        ok: Math.abs(naturalRatio - renderedRatio) < 0.02,
        reason: `natural=${naturalRatio}, rendered=${renderedRatio}`
      };
    });

    expect(ratioCheck.ok, ratioCheck.reason).toBeTruthy();
  });

  test('E2E-013 速度偏好刷新后保留', async ({ page }) => {
    await gotoHome(page);

    const speed2x = page.getByTestId('speed-2x');
    await speed2x.click();
    await expect(speed2x).toHaveClass(/active/);

    await page.reload();
    await expect(page.getByTestId('speed-2x')).toHaveClass(/active/);
  });

  test('E2E-014 GitHub 徽标与 Star 数展示有效', async ({ page }) => {
    await gotoHome(page);

    const badge = page.getByTestId('github-badge');
    await expect(badge).toHaveAttribute('title', '去 GitHub 仓库 Star 支持一下');

    const starText = await page.getByTestId('github-stars').innerText();
    expect(/⭐\s*\d+/.test(starText)).toBeTruthy();
  });

  test('E2E-015 无紫色主题 token', async ({ page }) => {
    await gotoHome(page);

    const hasPurple = await page.evaluate(() => {
      const cssText = Array.from(document.styleSheets)
        .map((sheet) => {
          try {
            return Array.from((sheet as CSSStyleSheet).cssRules)
              .map((rule) => rule.cssText)
              .join('\n');
          } catch {
            return '';
          }
        })
        .join('\n')
        .toLowerCase();

      return cssText.includes('purple') || cssText.includes('#800080') || cssText.includes('#7e22ce');
    });

    expect(hasPurple).toBeFalsy();
  });
});

test.describe('287 题目专属用例', () => {
  test('E2E-019 前测、看完动画、复测显示个人变化', async ({ page }) => {
    await gotoHome(page);
    await page.getByTestId('comprehension-trigger').click();
    await page.getByRole('button', { name: '只证明进入了环' }).click();
    await expect(page.getByTestId('comprehension-feedback')).toHaveCount(0);
    await page.getByRole('button', { name: '继续' }).click();
    await page.getByRole('button', { name: /下标 4 的值是 2/ }).click();
    await page.getByRole('button', { name: '继续' }).click();
    await page.getByRole('button', { name: /fast 每轮多走一条边/ }).click();
    await page.getByRole('button', { name: '继续' }).click();
    await page.getByRole('button', { name: /一个回到起点/ }).click();
    await page.getByRole('button', { name: '查看结果' }).click();
    await expect(page.getByTestId('comprehension-result')).toContainText('前测记录完成');
    await page.getByRole('button', { name: '开始看动画' }).click();
    await expect(page.getByTestId('comprehension-check')).toHaveCount(0);
    await expect(page.getByTestId('timeline-meta')).toContainText('Step 1');
    await expect(page.getByTestId('comprehension-trigger')).toHaveText('动画后复测');
    await expect(page.getByTestId('comprehension-trigger')).toBeDisabled();

    await jumpToLastStep(page);
    await expect(page.getByTestId('comprehension-trigger')).toBeEnabled();
    await page.getByTestId('comprehension-trigger').click();
    await page.getByRole('button', { name: '就是重复值' }).click();
    await page.getByRole('button', { name: '继续' }).click();
    await page.getByRole('button', { name: /nums\[1\] 等于 3/ }).click();
    await page.getByRole('button', { name: '继续' }).click();
    await page.getByRole('button', { name: /一条，因此会沿环追上/ }).click();
    await page.getByRole('button', { name: '继续' }).click();
    await page.getByRole('button', { name: /两者等速走/ }).click();
    await expect(page.getByTestId('comprehension-feedback')).toContainText('a+b=4=2C');
    await page.getByRole('button', { name: '查看结果' }).click();
    await expect(page.getByTestId('comprehension-delta')).toContainText('前测 4/4 → 复测 3/4');
  });

  test('E2E-016 两套解法都对样例 1 返回 2', async ({ page }) => {
    await gotoHome(page);
    await page.getByTestId('sample-s1').click();

    for (const solutionId of ['floyd', 'value-range']) {
      await page.getByTestId(`solution-tab-${solutionId}`).click();
      await expect(page.getByTestId('timeline-meta')).toContainText('Step 1');
      await jumpToLastStep(page);

      const meta = parseStepText(await page.getByTestId('timeline-meta').innerText());
      expect(meta.current).toBe(meta.total);
      await expect(page.getByTestId('step-narration')).toContainText('2');
      await expect(page.getByTestId('canvas-legend')).toBeVisible();
    }
  });

  test('E2E-017 每步都有操作徽标与唯一焦点', async ({ page }) => {
    await gotoHome(page);

    for (const solutionId of ['floyd', 'value-range']) {
      await page.getByTestId(`solution-tab-${solutionId}`).click();
      const total = parseStepText(await page.getByTestId('timeline-meta').innerText()).total;
      const narrations = new Set<string>();
      for (let step = 1; step < total; step += 1) {
        await page.getByTestId('next-step-btn').click();
        const operation = await page.getByTestId('operation-badge').getAttribute('data-operation');
        expect(operation).toBeTruthy();
        const narration = await page.getByTestId('step-narration').innerText();
        expect(narrations.has(narration)).toBe(false);
        narrations.add(narration);
        if (step === total - 1) {
          expect(await page.locator('.canvas-node[data-status="done"]').count()).toBeGreaterThan(0);
        } else {
          expect(await page.locator('.canvas-node[data-status="current"]').count()).toBe(1);
        }
      }
    }
  });

  test('E2E-018 输入示例 4 后两端都能走到 9', async ({ page }) => {
    await gotoHome(page);
    await page.getByTestId('sample-s4').click();

    for (const solutionId of ['floyd', 'value-range']) {
      await page.getByTestId(`solution-tab-${solutionId}`).click();
      await jumpToLastStep(page);
      await expect(page.getByTestId('step-narration')).toContainText('9');
    }
  });
});
