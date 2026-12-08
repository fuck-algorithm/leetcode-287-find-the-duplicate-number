import { useState } from 'react';

type Question = {
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
};

const PRE_QUESTIONS: Question[] = [
  {
    prompt: '快慢指针第一次相遇，能得出什么结论？',
    options: ['就是重复值', '只证明进入了环', '数组已经排好序'],
    correct: 1,
    explanation: '相遇点可能在环内任意位置，不一定是入口。还要把一个指针放回起点，再等速前进。'
  },
  {
    prompt: '格子 4 里写着 2，箭头 4 → 2 表示什么？',
    options: ['下标 4 的值是 2，下一步去下标 2', '下标 2 的值是 4', '数字 4 减去 2'],
    correct: 0,
    explanation: '格子位置是数组下标，格子里的数字 nums[i] 就是下一格的下标。'
  },
  {
    prompt: 'fast 每轮走两条边，slow 每轮走一条边。进环后会怎样？',
    options: ['fast 每轮多走一条边，沿环追上 slow', '两者距离不变', 'slow 会跑到 fast 前面'],
    correct: 0,
    explanation: '在环上，fast 每轮比 slow 多走一格；环长有限，所以它最终会追上 slow。'
  },
  {
    prompt: '第二阶段应该怎样找环入口？',
    options: ['两指针都从起点出发，仍然一快一慢', '一个回到起点，另一个留在相遇点，然后等速各走一步', '从数组里删除一个重复值'],
    correct: 1,
    explanation: '用默认样例核对：起点到入口 a=3 步；入口沿环到相遇点 b=1 步；环长 C=2。a+b=4=2C，所以相遇点再走 a 步，会与从起点走 a 步的指针同时落在入口。'
  }
];

const POST_QUESTIONS: Question[] = [
  {
    prompt: '慢指针和快指针在同一格相遇，能直接返回这个格子的编号吗？',
    options: ['不行，因为数组要先排序', '可以，相遇格就是重复值', '不行，这只说明已经进入环'],
    correct: 2,
    explanation: PRE_QUESTIONS[0].explanation
  },
  {
    prompt: '若格子 i 写着 j，沿箭头 i → j 表示什么？',
    options: ['下标 i 与下标 j 做比较', 'nums[i] 等于 j，下一站是下标 j', 'nums[j] 等于 i'],
    correct: 1,
    explanation: PRE_QUESTIONS[1].explanation
  },
  {
    prompt: '进入环后，快指针每轮相对慢指针多走多少条边？',
    options: ['零条，因此距离不变', '两条，因此永远追不上', '一条，因此会沿环追上'],
    correct: 2,
    explanation: PRE_QUESTIONS[2].explanation
  },
  {
    prompt: '相遇之后要怎样让两指针在入口重逢？',
    options: ['都回到下标 0 再比较 nums[0]', '都留在相遇点并保持快慢速度', '一个回到起点，另一个留在相遇点，两者等速走'],
    correct: 2,
    explanation: '设起点到入口有 a 条边，入口沿环到相遇点有 b 条边，环长为 C。相遇时两者路程差是 C 的整数倍，因此 a+b=kC；从相遇点再走 a 步，位置等价于从入口走 a+b 步，也就是绕完整数圈后回到入口。'
  }
];

type Props = {
  stage: 'pre' | 'post';
  baselineScore: number | null;
  onClose: () => void;
  onComplete: (score: number) => void;
};

export function FloydComprehensionCheck({ stage, baselineScore, onClose, onComplete }: Props) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const questions = stage === 'pre' ? PRE_QUESTIONS : POST_QUESTIONS;
  const question = questions[index];
  const isCorrect = selected === question.correct;

  const continueCheck = () => {
    if (selected === null) return;
    const nextAnswers = [...answers, selected];
    setAnswers(nextAnswers);
    setSelected(null);
    if (index === questions.length - 1) {
      setFinished(true);
    } else {
      setIndex(index + 1);
    }
  };

  const restart = () => {
    setAnswers([]);
    setIndex(0);
    setSelected(null);
    setFinished(false);
  };

  return (
    <div className="modal-mask" data-testid="comprehension-check">
      <section className="thought-modal comprehension-modal" role="dialog" aria-modal="true" aria-labelledby="comprehension-title">
        <header className="thought-header">
          <h3 id="comprehension-title">{stage === 'pre' ? '学习前：你现在怎么理解？' : '动画后：再检查一次'}</h3>
          <button type="button" className="close-btn" aria-label="关闭理解自测" onClick={onClose}>关闭</button>
        </header>
        {finished ? (
          <div className="comprehension-content" data-testid="comprehension-result">
            <p className="comprehension-score">{answers.filter((answer, i) => answer === questions[i].correct).length} / {questions.length} 答对</p>
            {stage === 'pre' ? (
              <p>前测记录完成。接下来关闭测验、逐步播放动画，再回来做复测。</p>
            ) : (
              <>
                <p>答对不等于所有人都理解；本次个人前后变化也不能代表所有用户。</p>
                {baselineScore !== null && (
                  <p className="comprehension-delta" data-testid="comprehension-delta">
                    前测 {baselineScore}/{questions.length} → 复测 {answers.filter((answer, i) => answer === questions[i].correct).length}/{questions.length}
                    {' '}{answers.filter((answer, i) => answer === questions[i].correct).length > baselineScore ? '本次作答有所提升' : '本次未见分数提升'}
                  </p>
                )}
              </>
            )}
            {answers.map((answer, questionIndex) => answer === questions[questionIndex].correct ? null : (
              <article className="comprehension-review" key={questions[questionIndex].prompt}>
                <b>{questions[questionIndex].prompt}</b>
                <p>你的选择：{questions[questionIndex].options[answer]}</p>
                <p>正确理解：{questions[questionIndex].options[questions[questionIndex].correct]}</p>
                <p>{questions[questionIndex].explanation}</p>
              </article>
            ))}
            <div className="comprehension-actions">
              <button type="button" className="input-action-btn" onClick={restart}>重做本轮</button>
              {stage === 'pre' ? (
                <button type="button" className="input-random-btn" onClick={() => onComplete(answers.filter((answer, i) => answer === questions[i].correct).length)}>
                  开始看动画
                </button>
              ) : (
                <button type="button" className="input-action-btn" onClick={() => onComplete(answers.filter((answer, i) => answer === questions[i].correct).length)}>
                  完成
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="comprehension-content">
            <p className="comprehension-progress" data-testid="comprehension-progress">{index + 1} / {questions.length}</p>
            <h4>{question.prompt}</h4>
            <div className="comprehension-options">
              {question.options.map((option, optionIndex) => (
                <button
                  key={option}
                  type="button"
                  className={selected === optionIndex ? 'comprehension-option selected' : 'comprehension-option'}
                  aria-pressed={selected === optionIndex}
                  onClick={() => setSelected(optionIndex)}
                >
                  {option}
                </button>
              ))}
            </div>
            {selected !== null && stage === 'post' && (
              <div className={isCorrect ? 'comprehension-feedback correct' : 'comprehension-feedback incorrect'} data-testid="comprehension-feedback">
                <b>{isCorrect ? '答对了' : '再想一想'}</b>
                <p>{question.explanation}</p>
              </div>
            )}
            <div className="comprehension-actions">
              <button type="button" className="input-action-btn" onClick={onClose}>稍后再测</button>
              <button type="button" className="input-random-btn" disabled={selected === null} onClick={continueCheck}>
                {index === questions.length - 1 ? '查看结果' : '继续'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
