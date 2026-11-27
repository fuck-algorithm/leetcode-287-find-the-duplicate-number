import React, { useEffect, useState } from 'react';
import { getGitHubStars, GITHUB_REPO_URL } from '../../utils/github';
import './Header.css';

interface HeaderProps {
  onShowThought: () => void;
  solution: 'floyd' | 'value-range';
  onSolutionChange: (solution: 'floyd' | 'value-range') => void;
}

const Header: React.FC<HeaderProps> = ({ onShowThought, solution, onSolutionChange }) => {
  const [stars, setStars] = useState<number>(0);

  useEffect(() => {
    getGitHubStars().then(setStars);
  }, []);

  return (
    <header className="header">
      <div className="header-left">
        <a
          href="https://fuck-algorithm.github.io/leetcode-hot-100/"
          target="_blank"
          rel="noopener noreferrer"
          className="back-link"
        >
          ← 返回 Leetcode Hot 100
        </a>
      </div>
      
      <div className="header-center">
        <a
          href="https://leetcode.cn/problems/find-the-duplicate-number/"
          target="_blank"
          rel="noopener noreferrer"
          className="title-link"
        >
          <h1 className="title">287. 寻找重复数</h1>
        </a>
      </div>
      
      <div className="header-right">
        <div className="solution-tabs" role="tablist" aria-label="选择算法解法">
          <button role="tab" aria-selected={solution === 'floyd'} className={solution === 'floyd' ? 'active' : ''} onClick={() => onSolutionChange('floyd')}>快慢指针</button>
          <button role="tab" aria-selected={solution === 'value-range'} className={solution === 'value-range' ? 'active' : ''} onClick={() => onSolutionChange('value-range')}>值域二分</button>
        </div>
        <button className="thought-btn" onClick={onShowThought}>
          💡 算法思路
        </button>
        
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="github-link"
          title="去 GitHub 仓库 Star 支持一下"
        >
          <svg className="github-icon" viewBox="0 0 16 16" fill="currentColor">
            <path fillRule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          <span className="star-count">⭐ {stars}</span>
        </a>
      </div>
    </header>
  );
};

export default Header;
