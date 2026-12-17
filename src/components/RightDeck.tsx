import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, HelpCircle, Lightbulb, Sparkles, XCircle } from 'lucide-react';
import { formatValue } from '../engine/evaluator';
import { PROBLEMS, checkProblemOutput } from '../engine/problems';
import type { Block, CodeLine, Problem, RuntimeState } from '../engine/types';

type MonitorTab = 'variables' | 'history' | 'trace';

interface RightDeckProps {
  runtime: RuntimeState;
  isRunning: boolean;
  codeLines: CodeLine[];
  predictionMode: boolean;
  waitingPredictionReveal: boolean;
  onRevealPrediction: () => void;
  selectedProblemId: number;
  onSelectProblemId: (id: number) => void;
  onLoadStarterForProblem: (problem: Problem) => void;
  onLoadSolutionForProblem: (blocks: Block[], title: string) => void;
  onRunCheckForProblem: (problem: Problem) => RuntimeState;
}

export const RightDeck: React.FC<RightDeckProps> = ({
  runtime,
  isRunning,
  codeLines,
  predictionMode,
  waitingPredictionReveal,
  onRevealPrediction,
  selectedProblemId,
  onSelectProblemId,
  onLoadStarterForProblem,
  onLoadSolutionForProblem,
  onRunCheckForProblem,
}) => {
  const [activeTab, setActiveTab] = useState<MonitorTab>('variables');
  const [showHint, setShowHint] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [checkFeedback, setCheckFeedback] = useState<{
    passed: boolean;
    message: string;
  } | null>(null);

  const historyScrollRef = useRef<HTMLDivElement>(null);
  const outputScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (historyScrollRef.current) {
      historyScrollRef.current.scrollTop = historyScrollRef.current.scrollHeight;
    }
  }, [runtime.history.length, runtime.traceRows.length, activeTab]);

  useEffect(() => {
    if (outputScrollRef.current) {
      outputScrollRef.current.scrollTop = outputScrollRef.current.scrollHeight;
    }
  }, [runtime.output.length]);

  const selectedProblem =
    PROBLEMS.find(p => p.id === selectedProblemId) ?? PROBLEMS[0];

  const handleChangeProblem = (id: number) => {
    onSelectProblemId(id);
    setShowHint(false);
    setShowAnswer(false);
    setCheckFeedback(null);
  };

  const handleCheckAnswer = () => {
    const finalState = runtime.finished
      ? runtime
      : onRunCheckForProblem(selectedProblem);

    if (finalState.error) {
      setCheckFeedback({
        passed: false,
        message: `実行中にエラーが発生しました: ${finalState.error}`,
      });
      return;
    }

    const ok = checkProblemOutput(selectedProblem, finalState.output);
    const actualText =
      finalState.output.length > 0
        ? finalState.output.map(v => formatValue(v)).join(', ')
        : '(出力なし)';
    const expectedText = selectedProblem.expectedOutput.join(', ');

    if (ok) {
      setCheckFeedback({
        passed: true,
        message: `正解です！出力（${actualText}）が期待通りになりました。`,
      });
    } else {
      setCheckFeedback({
        passed: false,
        message: `もう少しです。期待する出力: [${expectedText}] ／ 現在の出力: [${actualText}]`,
      });
    }
  };

  const variableNames = runtime.variableOrder;

  return (
    <aside className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
      {/* 1. Execution status & explanation */}
      <section className="p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">実行状態・解説</h2>
          <span
            data-testid="runtime-status"
            className={`text-xs font-semibold tabular-nums ${
              runtime.error
                ? 'text-red-700'
                : runtime.finished
                  ? 'text-emerald-700'
                  : isRunning
                    ? 'text-blue-700'
                    : 'text-slate-600'
            }`}
          >
            {runtime.error
              ? `エラー · ステップ ${runtime.stepCount}`
              : runtime.finished && runtime.stepCount > 0
                ? `完了 · ステップ ${runtime.stepCount}`
                : isRunning
                  ? `実行中 · ステップ ${runtime.stepCount}`
                  : runtime.stepCount > 0
                    ? `一時停止 · ステップ ${runtime.stepCount}`
                    : '待機中 · ステップ 0'}
          </span>
        </div>

        {runtime.error ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 leading-relaxed"
          >
            {runtime.error}
          </div>
        ) : predictionMode && waitingPredictionReveal ? (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2.5 space-y-2">
            <p className="text-xs font-medium text-indigo-900 leading-relaxed">
              予想モード：次の1ステップを実行すると変数や出力はどう変わるでしょうか？友達と予想してから結果を表示しましょう。
            </p>
            <button
              type="button"
              onClick={onRevealPrediction}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              結果を表示して進む
            </button>
          </div>
        ) : (
          <div
            data-testid="runtime-explanation"
            className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-950 leading-relaxed"
          >
            {runtime.lastExplanation}
          </div>
        )}
      </section>

      {/* 2. Variables / History / Trace Table */}
      <section className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">変数の動き</h2>
          <div
            className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="変数表示切り替え"
          >
            {(
              [
                { id: 'variables', label: '現在値' },
                { id: 'history', label: '変化履歴' },
                { id: 'trace', label: 'トレース表' },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={historyScrollRef}
          className="max-h-52 overflow-auto border border-slate-200 rounded-lg"
        >
          {activeTab === 'variables' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2.5 text-left font-semibold text-slate-700">変数</th>
                  <th className="py-2 px-2.5 text-left font-semibold text-slate-700">現在の値</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {variableNames.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="py-4 px-3 text-center text-slate-400">
                      まだ変数は作られていません
                    </td>
                  </tr>
                ) : (
                  variableNames.map(name => (
                    <tr key={name}>
                      <td className="py-2 px-2.5 font-mono text-slate-800">{name}</td>
                      <td className="py-2 px-2.5 font-mono font-semibold text-blue-700 tabular-nums">
                        {formatValue(runtime.variables[name])}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'history' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2 text-left font-semibold text-slate-700 w-12">手順</th>
                  <th className="py-2 px-2 text-left font-semibold text-slate-700">処理</th>
                  <th className="py-2 px-2 text-left font-semibold text-slate-700">変化</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runtime.history.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-4 px-3 text-center text-slate-400">
                      まだ実行履歴はありません
                    </td>
                  </tr>
                ) : (
                  runtime.history.map(item => (
                    <tr key={item.stepNumber}>
                      <td className="py-1.5 px-2 font-mono text-slate-500 tabular-nums">
                        {item.stepNumber}
                      </td>
                      <td className="py-1.5 px-2 font-mono text-slate-800">{item.process}</td>
                      <td
                        className={`py-1.5 px-2 font-mono tabular-nums ${
                          item.kind === 'error' ? 'text-red-700 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {item.change}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'trace' && (
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2 text-left font-semibold text-slate-700 whitespace-nowrap">
                    手順
                  </th>
                  <th className="py-2 px-2 text-left font-semibold text-slate-700 whitespace-nowrap">
                    処理
                  </th>
                  {variableNames.map(name => (
                    <th
                      key={name}
                      className="py-2 px-2 text-left font-mono font-semibold text-blue-800 whitespace-nowrap"
                    >
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runtime.traceRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={2 + variableNames.length}
                      className="py-4 px-3 text-center text-slate-400"
                    >
                      実行するとトレース表がここに記録されます
                    </td>
                  </tr>
                ) : (
                  runtime.traceRows.map(row => (
                    <tr key={row.stepNumber}>
                      <td className="py-1.5 px-2 font-mono text-slate-500 tabular-nums">
                        {row.stepNumber}
                      </td>
                      <td className="py-1.5 px-2 font-mono text-slate-700 whitespace-nowrap">
                        {row.summary}
                      </td>
                      {variableNames.map(name => (
                        <td
                          key={name}
                          className="py-1.5 px-2 font-mono text-slate-900 tabular-nums whitespace-nowrap"
                        >
                          {row.variables[name] === undefined
                            ? '—'
                            : formatValue(row.variables[name])}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* 3. Output */}
      <section className="p-4 space-y-2">
        <h2 className="text-sm font-bold text-slate-900">表示結果</h2>
        <div
          ref={outputScrollRef}
          data-testid="output-box"
          className="min-h-16 max-h-32 overflow-y-auto rounded-lg bg-slate-900 text-emerald-300 px-3 py-2.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words"
        >
          {runtime.output.length === 0 ? (
            <span className="text-slate-500">（まだ何も表示されていません）</span>
          ) : (
            runtime.output.map(v => formatValue(v)).join('\n')
          )}
        </div>
      </section>

      {/* 4. Common Test Pseudocode */}
      <section className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">共通テスト用プログラム表記</h2>
          <span className="text-[11px] text-slate-500">代入 = ／ 比較 ==</span>
        </div>
        <div className="max-h-56 overflow-auto rounded-lg bg-slate-950 text-slate-200 py-2 font-mono text-xs leading-6">
          {codeLines.length === 0 ? (
            <div className="px-3 py-2 text-slate-500">
              ブロックを追加するとここにプログラム表記が表示されます
            </div>
          ) : (
            codeLines.map(line => {
              const isActive =
                runtime.currentBlockId !== null &&
                line.blockId === runtime.currentBlockId &&
                line.branchKey === (runtime.currentBranch ?? 'main');
              return (
                <div
                  key={line.lineNumber}
                  className={`flex items-baseline px-3 ${
                    isActive ? 'bg-amber-400/20 text-amber-200 font-semibold' : ''
                  }`}
                >
                  <span className="w-7 shrink-0 select-none text-slate-500 tabular-nums text-[11px]">
                    {line.lineNumber}
                  </span>
                  <span className="whitespace-pre">
                    {'    '.repeat(line.indent)}
                    {line.text}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 5. Practice Problems */}
      <section className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">共通テスト対策レベル問題</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="level-select" className="sr-only">
            問題レベルを選択
          </label>
          <select
            id="level-select"
            value={selectedProblemId}
            onChange={e => handleChangeProblem(Number(e.target.value))}
            className="flex-1 min-w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {PROBLEMS.map(p => (
              <option key={p.id} value={p.id}>
                {p.levelLabel}：{p.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setCheckFeedback(null);
              onLoadStarterForProblem(selectedProblem);
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            この問題に挑戦
          </button>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5 text-xs">
          <div className="font-bold text-slate-900">
            {selectedProblem.levelLabel}：{selectedProblem.title}
          </div>
          <p className="text-slate-700 leading-relaxed">{selectedProblem.description}</p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleCheckAnswer}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              答え合わせ
            </button>
            <button
              type="button"
              onClick={() => setShowHint(v => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              {showHint ? 'ヒントを隠す' : 'ヒント'}
            </button>
            <button
              type="button"
              onClick={() => setShowAnswer(v => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
              {showAnswer ? '解答例を隠す' : '解答例'}
            </button>
          </div>

          {checkFeedback && (
            <div
              role="status"
              data-testid="problem-check-feedback"
              className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-2 leading-relaxed ${
                checkFeedback.passed
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {checkFeedback.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{checkFeedback.message}</span>
            </div>
          )}

          {showHint && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-amber-950 leading-relaxed">
              {selectedProblem.hint}
            </div>
          )}

          {showAnswer && (
            <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 space-y-2">
              <pre className="font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                {selectedProblem.answerSummary.join('\n')}
              </pre>
              <button
                type="button"
                onClick={() => {
                  setCheckFeedback(null);
                  onLoadSolutionForProblem(
                    selectedProblem.sampleSolution(),
                    `${selectedProblem.levelLabel} の解答例`
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                解答ブロックを読み込む
              </button>
            </div>
          )}
        </div>
      </section>
    </aside>
  );
};
