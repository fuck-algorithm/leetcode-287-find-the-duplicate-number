import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FloydComprehensionCheck } from '../../../../components/overlay/FloydComprehensionCheck';

const completeQuestions = (stage: 'pre' | 'post') => {
  const answers = stage === 'pre'
    ? ['只证明进入了环', '下标 4 的值是 2，下一步去下标 2', 'fast 每轮多走一条边，沿环追上 slow', '一个回到起点，另一个留在相遇点，然后等速各走一步']
    : ['不行，这只说明已经进入环', 'nums[i] 等于 j，下一站是下标 j', '一条，因此会沿环追上', '一个回到起点，另一个留在相遇点，两者等速走'];
  for (let index = 0; index < answers.length; index += 1) {
    fireEvent.click(screen.getByRole('button', { name: answers[index] }));
    if (index < answers.length - 1) fireEvent.click(screen.getByRole('button', { name: '继续' }));
  }
  fireEvent.click(screen.getByRole('button', { name: '查看结果' }));
};

describe('FloydComprehensionCheck', () => {
  it('uses alternate post-test wording and reports individual score change', () => {
    render(<FloydComprehensionCheck stage="pre" baselineScore={null} onComplete={() => undefined} onClose={() => undefined} />);
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent('第一次相遇');
    expect(screen.queryByRole('button', { name: '不行，这只说明已经进入环' })).toBeNull();
  });

  it('uses concepts rather than default-sample indices in the post-test', () => {
    render(<FloydComprehensionCheck stage="post" baselineScore={null} onComplete={() => undefined} onClose={() => undefined} />);
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent('在同一格相遇');
    expect(screen.getByRole('heading', { level: 4 })).not.toHaveTextContent('格子 4');
    fireEvent.click(screen.getByRole('button', { name: '不行，这只说明已经进入环' }));
    fireEvent.click(screen.getByRole('button', { name: '继续' }));
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent('格子 i 写着 j');
    expect(screen.getByRole('heading', { level: 4 })).not.toHaveTextContent('1 → 3');
  });

  it('explains the entrance proof with general distances, not sample-specific numbers', () => {
    render(<FloydComprehensionCheck stage="post" baselineScore={null} onComplete={() => undefined} onClose={() => undefined} />);
    for (const answer of [
      '不行，这只说明已经进入环',
      'nums[i] 等于 j，下一站是下标 j',
      '一条，因此会沿环追上'
    ]) {
      fireEvent.click(screen.getByRole('button', { name: answer }));
      fireEvent.click(screen.getByRole('button', { name: '继续' }));
    }
    fireEvent.click(screen.getByRole('button', { name: '一个回到起点，另一个留在相遇点，两者等速走' }));
    expect(screen.getByTestId('comprehension-feedback')).toHaveTextContent('a+b');
    expect(screen.getByTestId('comprehension-feedback')).toHaveTextContent('C');
    expect(screen.getByTestId('comprehension-feedback')).not.toHaveTextContent('a=3');
    expect(screen.getByTestId('comprehension-feedback')).not.toHaveTextContent('b=1');
  });

  it('does not reveal answers during the pre-test', () => {
    render(<FloydComprehensionCheck stage="pre" baselineScore={null} onComplete={() => undefined} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: '就是重复值' }));
    expect(screen.queryByTestId('comprehension-feedback')).toBeNull();
  });

  it('completes a pre-check and reports its baseline score', () => {
    const complete = vi.fn();
    render(<FloydComprehensionCheck stage="pre" baselineScore={null} onComplete={complete} onClose={() => undefined} />);
    completeQuestions('pre');
    fireEvent.click(screen.getByRole('button', { name: '开始看动画' }));
    expect(complete).toHaveBeenCalledWith(4);
  });

  it('provides numeric explanation and error review on post-check', () => {
    render(<FloydComprehensionCheck stage="post" baselineScore={4} onComplete={() => undefined} onClose={() => undefined} />);
    completeQuestions('post');
    expect(screen.getByTestId('comprehension-delta')).toHaveTextContent('前测 4/4 → 复测 4/4');
    expect(screen.getByTestId('comprehension-result')).not.toHaveTextContent('本次作答有所提升');
    expect(screen.getByTestId('comprehension-result')).not.toHaveTextContent('a+b=4=2C');
    expect(screen.getByTestId('comprehension-result')).not.toHaveTextContent('2+1=3=C');
  });

  it('lets the learner close the check', () => {
    const onClose = vi.fn();
    render(<FloydComprehensionCheck stage="pre" baselineScore={null} onComplete={() => undefined} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: '关闭理解自测' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
