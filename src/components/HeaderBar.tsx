import React from 'react';
import { Play, Square } from 'lucide-react';

export type AppView = 'workspace' | 'quiz' | 'guide';

interface HeaderBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  isRunning: boolean;
  onToggleRun: () => void;
  canRun: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeView,
  onChangeView,
  isRunning,
  onToggleRun,
  canRun,
}) => {
  return (
    <header className="bg-white border-b border-slate-200 px-3 sm:px-6 py-3">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-8">
        <a
          href="#top"
          onClick={e => {
            e.preventDefault();
            onChangeView('workspace');
          }}
          className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          <span className="sm:hidden">情報Ⅰ トレース</span>
          <span className="hidden sm:inline">情報Ⅰ プログラムトレース学習</span>
        </a>

        <nav className="flex items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium" aria-label="メインナビゲーション">
          <button
            type="button"
            onClick={() => onChangeView('workspace')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'workspace'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="sm:hidden">ブロック</span>
            <span className="hidden sm:inline">ブロック学習</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView('quiz')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'quiz'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="sm:hidden">穴埋め</span>
            <span className="hidden sm:inline">穴埋め問題</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView('guide')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'guide'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="sm:hidden">表記ガイド</span>
            <span className="hidden sm:inline">共通テスト表記ガイド</span>
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onToggleRun}
            disabled={!canRun && !isRunning}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              isRunning
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isRunning ? (
              <>
                <Square className="w-3.5 h-3.5" />
                停止
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                実行
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
