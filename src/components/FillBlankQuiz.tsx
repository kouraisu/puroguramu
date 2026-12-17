import React, { useState } from 'react';
import { CheckCircle2, Play, RotateCcw, XCircle } from 'lucide-react';
import { FILL_BLANK_PROBLEMS } from '../engine/fillBlankProblems';
import type { Block } from '../engine/types';

interface FillBlankQuizProps {
  onOpenInWorkspace: (blocks: Block[], notice: string) => void;
}

export const FillBlankQuiz: React.FC<FillBlankQuizProps> = ({ onOpenInWorkspace }) => {
  const [selectedProblemId, setSelectedProblemId] = useState(FILL_BLANK_PROBLEMS[0].id);
  const [answersByProblem, setAnswersByProblem] = useState<
    Record<number, Record<string, number>>
  >({});
  const [gradedByProblem, setGradedByProblem] = useState<Record<number, boolean>>({});

  const problem =
    FILL_BLANK_PROBLEMS.find(p => p.id === selectedProblemId) ?? FILL_BLANK_PROBLEMS[0];
  const currentAnswers = answersByProblem[problem.id] ?? {};
  const isGraded = Boolean(gradedByProblem[problem.id]);

  const handleSelectChoice = (blankKey: string, choiceIdx: number) => {
    setAnswersByProblem(prev => ({
      ...prev,
      [problem.id]: {
        ...(prev[problem.id] ?? {}),
        [blankKey]: choiceIdx,
      },
    }));
  };

  const allAnswered = problem.blanks.every(b => currentAnswers[b.key] !== undefined);
  const correctCount = problem.blanks.filter(
    b => currentAnswers[b.key] === b.correctChoiceIndex
  ).length;

  const renderCodeLine = (line: string) => {
    const parts = line.split(/(【[ア-ン]】)/g);
    return parts.map((part, i) => {
      const match = part.match(/^【([ア-ン])】$/);
      if (!match) return <span key={i}>{part}</span>;
      const blankKey = match[1];
      const blank = problem.blanks.find(b => b.key === blankKey);
      const chosenIdx = currentAnswers[blankKey];
      const chosenText =
        blank && chosenIdx !== undefined ? blank.choices[chosenIdx] : null;
      const isCorrect =
        isGraded && blank && chosenIdx === blank.correctChoiceIndex;
      const isWrong =
        isGraded && blank && chosenIdx !== blank.correctChoiceIndex;

      return (
        <span
          key={i}
          className={`inline-block px-1.5 py-0.5 mx-0.5 rounded font-semibold ${
            isCorrect
              ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
              : isWrong
                ? 'bg-red-500/25 text-red-200 border border-red-400/50'
                : chosenText
                  ? 'bg-blue-500/25 text-blue-200 border border-blue-400/50'
                  : 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
          }`}
        >
          {chosenText ? `${blankKey}: ${chosenText}` : part}
        </span>
      );
    });
  };

  const handleLoadIntoBlocks = () => {
    const selectedTexts: Record<string, string> = {};
    for (const blank of problem.blanks) {
      const idx = currentAnswers[blank.key] ?? blank.correctChoiceIndex;
      selectedTexts[blank.key] = blank.choices[idx];
    }
    const blocks = problem.buildBlocksWithChoices(selectedTexts);
    onOpenInWorkspace(
      blocks,
      `穴埋め問題「${problem.title}」のプログラムを読み込みました。「1ステップ」で動きを確認できます。`
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      {/* Problem Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            共通テスト形式・穴埋め問題
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            空欄に入る式を選んで採点し、そのままブロック学習へ読み込んでステップ実行できます。
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {FILL_BLANK_PROBLEMS.map(p => {
          const active = p.id === problem.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProblemId(p.id)}
              className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                active
                  ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                  : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
              }`}
            >
              <div className="text-[11px] font-semibold text-blue-700">{p.levelTag}</div>
              <div className="mt-1 text-xs sm:text-sm font-bold leading-snug">{p.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Problem Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-1">
          <div className="text-xs font-semibold text-blue-700">{problem.levelTag}</div>
          <h2 className="text-lg font-bold text-slate-900">{problem.title}</h2>
          <p className="text-sm text-slate-700 leading-relaxed pt-1">{problem.statement}</p>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 items-start">
          {/* Code Template */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-700">プログラム</div>
            <div className="rounded-xl bg-slate-950 text-slate-200 py-3 font-mono text-xs sm:text-sm leading-7 overflow-x-auto">
              {problem.codeTemplateLines.map((line, idx) => (
                <div key={idx} className="flex items-baseline px-4">
                  <span className="w-7 shrink-0 select-none text-slate-500 tabular-nums text-xs">
                    {idx + 1}
                  </span>
                  <span className="whitespace-pre">{renderCodeLine(line)}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={!allAnswered}
                onClick={() =>
                  setGradedByProblem(prev => ({ ...prev, [problem.id]: true }))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                採点する
              </button>

              <button
                type="button"
                onClick={() => {
                  setAnswersByProblem(prev => ({ ...prev, [problem.id]: {} }));
                  setGradedByProblem(prev => ({ ...prev, [problem.id]: false }));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                やり直す
              </button>

              <button
                type="button"
                onClick={handleLoadIntoBlocks}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-700 cursor-pointer whitespace-nowrap ml-auto"
              >
                <Play className="w-3.5 h-3.5" />
                ブロック学習で動かしてみる
              </button>
            </div>

            {isGraded && (
              <div
                data-testid="quiz-grade-banner"
                role="status"
                className={`rounded-lg border px-3.5 py-2.5 text-sm font-semibold flex items-center gap-2 ${
                  correctCount === problem.blanks.length
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {correctCount === problem.blanks.length ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-amber-600 shrink-0" />
                )}
                <span>
                  結果：{problem.blanks.length} 問中 {correctCount} 問正解
                  {correctCount === problem.blanks.length
                    ? ' — 「ブロック学習で動かしてみる」で動作も確認してみましょう！'
                    : ' — 下の解説を確認して、ブロック学習でも動きを確かめてみましょう。'}
                </span>
              </div>
            )}
          </div>

          {/* Choices */}
          <div className="space-y-4">
            {problem.blanks.map(blank => {
              const selectedIdx = currentAnswers[blank.key];
              const isBlankCorrect = selectedIdx === blank.correctChoiceIndex;
              return (
                <div
                  key={blank.key}
                  role="group"
                  aria-label={blank.label}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{blank.label}</span>
                    {isGraded && (
                      <span
                        className={`text-xs font-bold ${
                          isBlankCorrect ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {isBlankCorrect ? '正解' : '不正解'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {blank.choices.map((choice, cIdx) => {
                      const isSelected = selectedIdx === cIdx;
                      const showAsRight = isGraded && cIdx === blank.correctChoiceIndex;
                      const showAsWrong = isGraded && isSelected && !showAsRight;

                      return (
                        <button
                          key={cIdx}
                          type="button"
                          onClick={() => handleSelectChoice(blank.key, cIdx)}
                          className={`text-left px-3 py-2 rounded-lg border font-mono text-xs sm:text-sm transition-colors cursor-pointer ${
                            showAsRight
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold'
                              : showAsWrong
                                ? 'border-red-400 bg-red-50 text-red-900'
                                : isSelected
                                  ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                          }`}
                        >
                          {choice}
                        </button>
                      );
                    })}
                  </div>

                  {isGraded && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950 leading-relaxed">
                      <strong>解説（正解：{blank.choices[blank.correctChoiceIndex]}）：</strong>
                      {blank.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
