import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Link2,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { BlockCard } from './components/BlockCard';
import { FillBlankQuiz } from './components/FillBlankQuiz';
import { HeaderBar, type AppView } from './components/HeaderBar';
import { NotationGuide } from './components/NotationGuide';
import { RightDeck } from './components/RightDeck';
import { createInitialRuntime, stepRuntime } from './engine/interpreter';
import { createSampleProgram } from './engine/problems';
import { generatePseudocode } from './engine/pseudocode';
import { buildShareUrl, decodeProgramFromParam } from './engine/share';
import {
  createBlock,
  deleteBlock,
  duplicateBlockInPlace,
  getMaxBlockId,
  indentBlockIntoPrevious,
  insertBlock,
  moveBlockRelative,
  moveBlockToContainer,
  normalizeBlocks,
  outdentBlock,
  updateBlock,
} from './engine/tree';
import type { Block, BlockType, BranchTarget, Problem, RuntimeState } from './engine/types';

const DRAFT_STORAGE_KEY = 'joho1_trace_program_v1';

const PALETTE_ITEMS: Array<{
  type: BlockType;
  title: string;
  example: string;
  accentDot: string;
}> = [
  { type: 'assign', title: '変数に代入', example: 'x = 5', accentDot: 'text-blue-700' },
  { type: 'print', title: '表示する', example: '表示する(x)', accentDot: 'text-emerald-700' },
  { type: 'for', title: '繰り返し for', example: 'i を 1 から 5 まで', accentDot: 'text-amber-700' },
  { type: 'while', title: '条件繰り返し while', example: 'x < 5 の間繰り返す', accentDot: 'text-violet-800' },
  { type: 'if', title: '条件分岐 if', example: 'もし x == 5 ならば', accentDot: 'text-indigo-700' },
  { type: 'array', title: '配列', example: '配列A = [10, 20, 30]', accentDot: 'text-teal-700' },
];

function loadInitialProgram(): { blocks: Block[]; notice?: string } {
  try {
    const param = new URLSearchParams(window.location.search).get('p');
    if (param) {
      const decoded = decodeProgramFromParam(param);
      if (decoded) {
        return {
          blocks: decoded,
          notice: '共有URLからプログラムを読み込みました。「1ステップ」で動きを確認できます。',
        };
      }
    }
  } catch {
    // Ignore malformed query params
  }

  try {
    const saved = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (saved) {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return {
          blocks: normalizeBlocks(parsed as Block[]),
          notice: '前回保存されたプログラムを復元しました。',
        };
      }
    }
  } catch {
    // Ignore storage access or parse errors
  }

  return { blocks: createSampleProgram() };
}

export default function App() {
  const initialLoad = useMemo(() => loadInitialProgram(), []);
  const nextIdRef = useRef<number>(getMaxBlockId(initialLoad.blocks) + 1);

  const allocateId = useCallback(() => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    return id;
  }, []);

  const [activeView, setActiveView] = useState<AppView>('workspace');
  const [program, setProgram] = useState<Block[]>(initialLoad.blocks);
  const [runtime, setRuntime] = useState<RuntimeState>(() => {
    const init = createInitialRuntime(initialLoad.blocks);
    if (initialLoad.notice) {
      init.lastExplanation = initialLoad.notice;
    }
    return init;
  });
  const [runtimeUndoStack, setRuntimeUndoStack] = useState<RuntimeState[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [stepIntervalMs, setStepIntervalMs] = useState(600);
  const [predictionMode, setPredictionMode] = useState(false);
  const [waitingPredictionReveal, setWaitingPredictionReveal] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [shareStatus, setShareStatus] = useState<'copied' | 'updated' | null>(null);

  const [draggedPaletteType, setDraggedPaletteType] = useState<BlockType | null>(null);
  const [draggedBlockId, setDraggedBlockId] = useState<number | null>(null);
  const [rootDragOver, setRootDragOver] = useState(false);

  const [selectedProblemId, setSelectedProblemId] = useState(1);

  const codeLines = useMemo(() => generatePseudocode(program), [program]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(program));
    } catch {
      // Ignore storage quota errors
    }
  }, [program]);

  useEffect(() => {
    if (!shareStatus) return;
    const timer = window.setTimeout(() => setShareStatus(null), 2500);
    return () => window.clearTimeout(timer);
  }, [shareStatus]);

  const applyProgramChange = useCallback(
    (nextProgram: Block[], customNotice?: string) => {
      setIsRunning(false);
      setWaitingPredictionReveal(false);
      setConfirmClear(false);
      setRuntimeUndoStack([]);
      setProgram(nextProgram);
      const nextRuntime = createInitialRuntime(nextProgram);
      if (customNotice) {
        nextRuntime.lastExplanation = customNotice;
      }
      setRuntime(nextRuntime);
    },
    []
  );

  // Continuous execution timer
  useEffect(() => {
    if (!isRunning) return;
    if (runtime.finished || runtime.error) {
      setIsRunning(false);
      return;
    }

    const timer = window.setTimeout(() => {
      const next = stepRuntime(runtime);
      setRuntimeUndoStack(stack => [...stack, runtime]);
      setRuntime(next);
      if (next.finished || next.error) {
        setIsRunning(false);
      }
    }, stepIntervalMs);

    return () => window.clearTimeout(timer);
  }, [isRunning, runtime, stepIntervalMs]);

  const handleToggleRun = () => {
    if (program.length === 0) return;
    if (isRunning) {
      setIsRunning(false);
      return;
    }
    setActiveView('workspace');
    setWaitingPredictionReveal(false);
    setConfirmClear(false);
    if (runtime.finished || runtime.error) {
      setRuntimeUndoStack([]);
      setRuntime(createInitialRuntime(program));
    }
    setIsRunning(true);
  };

  const handleStep = () => {
    if (isRunning || program.length === 0) return;
    setConfirmClear(false);

    if (runtime.finished || runtime.error) {
      const fresh = createInitialRuntime(program);
      if (predictionMode) {
        setRuntimeUndoStack([]);
        setRuntime(fresh);
        setWaitingPredictionReveal(true);
      } else {
        setRuntimeUndoStack([fresh]);
        setRuntime(stepRuntime(fresh));
      }
      return;
    }

    if (predictionMode && !waitingPredictionReveal) {
      setWaitingPredictionReveal(true);
      return;
    }

    setWaitingPredictionReveal(false);
    setRuntimeUndoStack(stack => [...stack, runtime]);
    setRuntime(stepRuntime(runtime));
  };

  const handleStepBack = () => {
    if (isRunning || runtimeUndoStack.length === 0) return;
    const prevState = runtimeUndoStack[runtimeUndoStack.length - 1];
    setRuntimeUndoStack(stack => stack.slice(0, -1));
    setWaitingPredictionReveal(false);
    setRuntime(prevState);
  };

  const handleRevealPrediction = () => {
    setWaitingPredictionReveal(false);
    setRuntimeUndoStack(stack => [...stack, runtime]);
    setRuntime(stepRuntime(runtime));
  };

  const handleReset = () => {
    setIsRunning(false);
    setWaitingPredictionReveal(false);
    setConfirmClear(false);
    setRuntimeUndoStack([]);
    setRuntime(createInitialRuntime(program));
  };

  const handleShareUrl = async () => {
    try {
      const url = buildShareUrl(window.location.href, program);
      window.history.replaceState(null, '', url);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        setShareStatus('copied');
      } else {
        setShareStatus('updated');
      }
    } catch {
      setShareStatus('updated');
    }
  };

  const handleLoadSample = () => {
    const sample = createSampleProgram();
    nextIdRef.current = Math.max(nextIdRef.current, getMaxBlockId(sample) + 1);
    applyProgramChange(
      sample,
      'サンプル（1から5までの合計）を読み込みました。「1ステップ」で動きを確認できます。'
    );
  };

  const handleClearAll = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    applyProgramChange([], 'すべてのブロックを削除しました。');
  };

  const handleAddBlockToRoot = (type: BlockType) => {
    const block = createBlock(type, allocateId());
    applyProgramChange(insertBlock(program, block, null, { kind: 'children' }));
  };

  const handleAddInside = (parentId: number, target: BranchTarget, type: BlockType) => {
    const block = createBlock(type, allocateId());
    applyProgramChange(insertBlock(program, block, parentId, target));
  };

  const handleDropIntoContainer = (parentId: number | null, target: BranchTarget) => {
    setRootDragOver(false);
    if (draggedPaletteType) {
      const block = createBlock(draggedPaletteType, allocateId());
      setDraggedPaletteType(null);
      applyProgramChange(insertBlock(program, block, parentId, target));
      return;
    }
    if (draggedBlockId !== null) {
      const movedId = draggedBlockId;
      setDraggedBlockId(null);
      applyProgramChange(moveBlockToContainer(program, movedId, parentId, target));
    }
  };

  const handleLoadStarterForProblem = (problem: Problem) => {
    const blocks = problem.starterProgram ? problem.starterProgram() : [];
    nextIdRef.current = Math.max(nextIdRef.current, getMaxBlockId(blocks) + 1);
    applyProgramChange(
      blocks,
      `${problem.levelLabel}「${problem.title}」をセットしました。左の一覧からブロックを組み立ててみましょう。`
    );
  };

  const handleLoadSolutionForProblem = (blocks: Block[], title: string) => {
    nextIdRef.current = Math.max(nextIdRef.current, getMaxBlockId(blocks) + 1);
    applyProgramChange(
      blocks,
      `${title}を読み込みました。「1ステップ」または「実行」で動きを確かめられます。`
    );
  };

  const handleRunCheckForProblem = (): RuntimeState => {
    setIsRunning(false);
    setWaitingPredictionReveal(false);
    setRuntimeUndoStack([]);
    let state = createInitialRuntime(program);
    let safety = 0;
    while (!state.finished && !state.error && safety < 2000) {
      state = stepRuntime(state);
      safety += 1;
    }
    setRuntime(state);
    return state;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <HeaderBar
        activeView={activeView}
        onChangeView={setActiveView}
        isRunning={isRunning}
        onToggleRun={handleToggleRun}
        canRun={program.length > 0}
      />

      {activeView === 'guide' ? (
        <main className="flex-1">
          <NotationGuide onBackToWorkspace={() => setActiveView('workspace')} />
        </main>
      ) : activeView === 'quiz' ? (
        <main className="flex-1">
          <FillBlankQuiz
            onOpenInWorkspace={(blocks, notice) => {
              nextIdRef.current = Math.max(nextIdRef.current, getMaxBlockId(blocks) + 1);
              applyProgramChange(blocks, notice);
              setActiveView('workspace');
            }}
          />
        </main>
      ) : (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4">
          <div className="grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)_420px] gap-4 items-start">
            {/* Left: Block Palette */}
            <section
              aria-label="ブロック一覧"
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200">
                <h2 className="text-sm font-bold text-slate-900">ブロック一覧</h2>
              </div>
              <div className="p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                {PALETTE_ITEMS.map(item => (
                  <button
                    key={item.type}
                    type="button"
                    draggable
                    onClick={() => handleAddBlockToRoot(item.type)}
                    onDragStart={() => {
                      setDraggedPaletteType(item.type);
                      setDraggedBlockId(null);
                    }}
                    onDragEnd={() => setDraggedPaletteType(null)}
                    className="text-left rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-blue-50/70 hover:border-blue-300 px-3 py-2.5 transition-colors cursor-pointer"
                  >
                    <div className={`text-xs sm:text-sm font-bold ${item.accentDot}`}>
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                      {item.example}
                    </div>
                  </button>
                ))}
              </div>
              <div className="px-3 pb-3 hidden lg:block">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 leading-relaxed space-y-1">
                  <div className="font-semibold text-slate-800">使い方のヒント</div>
                  <p>1. ブロックを押して追加（ドラッグも可）</p>
                  <p>2. for / while / if の中は「+ 追加」や階層ボタンでも移動可</p>
                  <p>3. 比較の「==」と代入の「=」に注意して実行</p>
                </div>
              </div>
              <details className="px-3 pb-3 lg:hidden">
                <summary className="text-xs font-semibold text-slate-700 cursor-pointer py-1">
                  使い方のヒントを見る
                </summary>
                <div className="mt-1.5 rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-600 leading-relaxed space-y-1">
                  <p>1. ブロックを押して追加（ドラッグも可）</p>
                  <p>2. for / while / if の中は「+ 追加」や階層ボタンでも移動可</p>
                  <p>3. 比較の「==」と代入の「=」に注意して実行</p>
                </div>
              </details>
            </section>

            {/* Center: Program Builder */}
            <section
              aria-label="プログラムを組み立てる"
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-sm font-bold text-slate-900">プログラムを組み立てる</h1>
                <span className="text-xs text-slate-500 tabular-nums">
                  ブロック数: {program.length}
                </span>
              </div>

              {/* Toolbar */}
              <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleStepBack}
                  disabled={isRunning || runtimeUndoStack.length === 0}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  1ステップ戻す
                </button>

                <button
                  type="button"
                  onClick={handleStep}
                  disabled={isRunning || program.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  1ステップ
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  disabled={program.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  リセット
                </button>

                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  サンプル
                </button>

                <button
                  type="button"
                  onClick={handleShareUrl}
                  disabled={program.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {shareStatus ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5 text-slate-600" />
                  )}
                  {shareStatus === 'copied'
                    ? '共有URLをコピーしました'
                    : shareStatus === 'updated'
                      ? 'URLを更新しました'
                      : '共有URL'}
                </button>

                {confirmClear ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                    >
                      本当に全削除
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 text-xs hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    disabled={program.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    全削除
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-3 ml-auto">
                  <button
                    type="button"
                    aria-pressed={predictionMode}
                    onClick={() => {
                      setPredictionMode(v => !v);
                      setWaitingPredictionReveal(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      predictionMode
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    予想モード {predictionMode ? 'ON' : 'OFF'}
                  </button>

                  <label className="flex items-center gap-2 text-xs text-slate-700 whitespace-nowrap">
                    <span className="tabular-nums">
                      間隔: {(stepIntervalMs / 1000).toFixed(1)}秒
                    </span>
                    <input
                      type="range"
                      min={100}
                      max={1500}
                      step={100}
                      value={stepIntervalMs}
                      onChange={e => setStepIntervalMs(Number(e.target.value))}
                      aria-label="1ステップごとの実行間隔（秒）"
                      className="w-20 accent-blue-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Drop Root */}
              <div
                data-testid="program-root"
                onDragOver={e => {
                  e.preventDefault();
                  setRootDragOver(true);
                }}
                onDragLeave={() => setRootDragOver(false)}
                onDrop={e => {
                  e.preventDefault();
                  handleDropIntoContainer(null, { kind: 'children' });
                }}
                className={`p-4 min-h-[460px] transition-colors ${
                  rootDragOver ? 'bg-blue-50/50' : 'bg-white'
                }`}
              >
                {program.length === 0 ? (
                  <div className="border-2 border-dashed border-slate-300 rounded-xl p-10 text-center text-sm text-slate-500 space-y-2">
                    <p className="font-medium text-slate-700">まだブロックがありません</p>
                    <p className="text-xs">
                      左の「ブロック一覧」からクリックして追加するか、上の「サンプル」または右の問題を読み込んでください。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {program.map((block, idx) => (
                      <BlockCard
                        key={block.id}
                        block={block}
                        executingBlockId={runtime.currentBlockId}
                        isNested={false}
                        canIndent={
                          idx > 0 &&
                          (program[idx - 1].type === 'for' ||
                            program[idx - 1].type === 'while' ||
                            program[idx - 1].type === 'if')
                        }
                        index={idx}
                        siblingCount={program.length}
                        draggedBlockId={draggedBlockId}
                        allocateId={allocateId}
                        onDragStartBlock={id => {
                          setDraggedBlockId(id);
                          setDraggedPaletteType(null);
                        }}
                        onDragEnd={() => setDraggedBlockId(null)}
                        onDropIntoContainer={handleDropIntoContainer}
                        onUpdate={(id, updater) =>
                          applyProgramChange(updateBlock(program, id, updater))
                        }
                        onMoveRelative={(id, dir) =>
                          applyProgramChange(moveBlockRelative(program, id, dir))
                        }
                        onIndent={id =>
                          applyProgramChange(indentBlockIntoPrevious(program, id))
                        }
                        onOutdent={id => applyProgramChange(outdentBlock(program, id))}
                        onDuplicate={id =>
                          applyProgramChange(duplicateBlockInPlace(program, id, allocateId))
                        }
                        onDelete={id => applyProgramChange(deleteBlock(program, id))}
                        onAddInside={handleAddInside}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Right: Concept & Trace Deck */}
            <RightDeck
              runtime={runtime}
              isRunning={isRunning}
              codeLines={codeLines}
              predictionMode={predictionMode}
              waitingPredictionReveal={waitingPredictionReveal}
              onRevealPrediction={handleRevealPrediction}
              selectedProblemId={selectedProblemId}
              onSelectProblemId={setSelectedProblemId}
              onLoadStarterForProblem={handleLoadStarterForProblem}
              onLoadSolutionForProblem={handleLoadSolutionForProblem}
              onRunCheckForProblem={handleRunCheckForProblem}
            />
          </div>
        </main>
      )}
    </div>
  );
}
