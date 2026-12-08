import { useMemo, useState } from 'react';
import { ProblemHeader } from './components/header/ProblemHeader';
import { GitHubBadge } from './components/header/GitHubBadge';
import { AlgorithmThoughtModal } from './components/overlay/AlgorithmThoughtModal';
import { FloydComprehensionCheck } from './components/overlay/FloydComprehensionCheck';
import { DataInputBar } from './components/input/DataInputBar';
import { VisualizationCanvas } from './components/canvas/VisualizationCanvas';
import { CodePanel } from './components/code/CodePanel';
import { PlaybackControls } from './components/controls/PlaybackControls';
import { CommunityFloat } from './components/overlay/CommunityFloat';
import { usePlayback } from './features/playback/usePlayback';
import { buildStepsFor, createSolutionRegistry, DEFAULT_SAMPLE, parseOrDefault } from './features/solutions/registry';
import type { Language, ProblemConfig, ProblemData } from './types';

/**
 * App 只做页面编排：
 * 步骤序列只在输入或解法变化时重建一次，播放器只重放预计算快照；
 * 每种解法有独立的 SolutionDefinition（独立步骤与独立代码映射）。
 */
const PROBLEM_CONFIG: ProblemConfig = {
  number: 287,
  title: '寻找重复数',
  slug: 'find-the-duplicate-number',
  leetcodeUrl: 'https://leetcode.cn/problems/find-the-duplicate-number/',
  hot100Url: 'https://fuck-algorithm.github.io/leetcode-hot-100/',
  githubRepoUrl: 'https://github.com/fuck-algorithm/leetcode-287-find-the-duplicate-number'
};

const DEFAULT_LANGUAGE: Language = 'java';

function App() {
  const [inputData, setInputData] = useState<ProblemData>(() => ({
    raw: DEFAULT_SAMPLE,
    parsed: parseOrDefault(DEFAULT_SAMPLE)
  }));
  const [dataVersion, setDataVersion] = useState(0);
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);
  const [isThoughtOpen, setThoughtOpen] = useState(false);
  const [isComprehensionOpen, setComprehensionOpen] = useState(false);
  const [comprehensionStage, setComprehensionStage] = useState<'pre' | 'post'>('pre');
  const [baselineScore, setBaselineScore] = useState<number | null>(null);

  const solutions = useMemo(() => createSolutionRegistry(), []);
  const [activeSolutionId, setActiveSolutionId] = useState<string>(solutions[0].id);
  const activeSolution = solutions.find((solution) => solution.id === activeSolutionId) ?? solutions[0];

  const steps = useMemo(
    () => buildStepsFor(activeSolution.id, parseOrDefault(inputData.raw)),
    [activeSolution.id, inputData.raw]
  );

  const playback = usePlayback({ totalSteps: steps.length, initialSpeed: 1 });
  const currentStep = steps[Math.min(playback.currentStep, steps.length - 1)] ?? steps[0];
  const canStartPostCheck = comprehensionStage === 'post' && playback.currentStep === steps.length - 1;

  const commitInput = (data: ProblemData) => {
    if (comprehensionStage === 'post') {
      setComprehensionStage('pre');
      setBaselineScore(null);
    }
    setInputData(data);
    setDataVersion((version) => version + 1);
    playback.reset();
  };

  const switchSolution = (solutionId: string) => {
    if (comprehensionStage === 'post') {
      setComprehensionStage('pre');
      setBaselineScore(null);
    }
    if (solutionId === activeSolutionId) {
      return;
    }
    setActiveSolutionId(solutionId);
    playback.reset();
  };

  return (
    <div className="app-root" data-testid="app-root">
      <ProblemHeader config={PROBLEM_CONFIG} />

      <div className="top-actions" data-testid="top-actions">
        <button className="thought-btn" data-testid="thought-btn" type="button" onClick={() => setThoughtOpen(true)}>
          算法思路
        </button>
        {activeSolution.id === 'floyd' && (
          <button
            className="thought-btn comprehension-trigger"
            data-testid="comprehension-trigger"
            type="button"
            disabled={comprehensionStage === 'post' && !canStartPostCheck}
            title={comprehensionStage === 'post' && !canStartPostCheck ? '播放到最后一步后进行复测' : undefined}
            onClick={() => setComprehensionOpen(true)}
          >
            {comprehensionStage === 'pre' ? '学习前测' : '动画后复测'}
          </button>
        )}
        <GitHubBadge repoUrl={PROBLEM_CONFIG.githubRepoUrl} />
      </div>

      <AlgorithmThoughtModal
        open={isThoughtOpen}
        title={activeSolution.name}
        content={activeSolution.thought}
        onClose={() => setThoughtOpen(false)}
      />
      {isComprehensionOpen && (
        <FloydComprehensionCheck
          stage={comprehensionStage}
          baselineScore={baselineScore}
          onClose={() => setComprehensionOpen(false)}
          onComplete={(score) => {
            if (comprehensionStage === 'pre') {
              setBaselineScore(score);
              setComprehensionStage('post');
              setComprehensionOpen(false);
              playback.reset();
              playback.togglePlay();
              return;
            }
            setComprehensionOpen(false);
            setComprehensionStage('pre');
            setBaselineScore(null);
          }}
        />
      )}

      <DataInputBar
        samples={activeSolution.samples}
        validator={activeSolution.validateInput}
        randomGenerator={activeSolution.generateRandom}
        onChange={commitInput}
      />

      <div className="solution-tabs" data-testid="solution-tabs">
        {solutions.map((solution) => (
          <button
            key={solution.id}
            data-testid={`solution-tab-${solution.id}`}
            className={solution.id === activeSolutionId ? 'tab-btn active' : 'tab-btn'}
            type="button"
            onClick={() => switchSolution(solution.id)}
          >
            {solution.name}
          </button>
        ))}
      </div>

      <main className="workspace">
        <section className="canvas-section">
          <VisualizationCanvas
            data={inputData}
            step={currentStep}
            totalSteps={steps.length}
            solutionName={activeSolution.name}
            speed={playback.speed}
            dataVersion={dataVersion}
            solutionId={activeSolution.id}
          />
        </section>

        <aside className="code-section">
          <CodePanel
            language={language}
            onLanguageChange={setLanguage}
            codeArtifacts={activeSolution.codes}
            step={currentStep}
          />
        </aside>
      </main>

      <PlaybackControls
        currentStep={playback.currentStep}
        totalSteps={steps.length}
        isPlaying={playback.isPlaying}
        speed={playback.speed}
        onPrev={playback.prev}
        onNext={playback.next}
        onPlayPause={playback.togglePlay}
        onReset={playback.reset}
        onSpeedChange={playback.setSpeed}
        onSeek={playback.seek}
      />

      <CommunityFloat />
    </div>
  );
}

export default App;
