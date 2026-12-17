import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  CornerDownRight,
  CornerUpLeft,
  Plus,
  Trash2,
} from 'lucide-react';
import { validateConditionExpression } from '../engine/evaluator';
import type { ArrayOperation, Block, BlockType, BranchTarget } from '../engine/types';

interface BlockCardProps {
  block: Block;
  executingBlockId: number | null;
  isNested: boolean;
  canIndent: boolean;
  index: number;
  siblingCount: number;
  draggedBlockId: number | null;
  allocateId: () => number;
  onDragStartBlock: (id: number) => void;
  onDragEnd: () => void;
  onDropIntoContainer: (parentId: number | null, target: BranchTarget) => void;
  onUpdate: (id: number, updater: (b: Block) => Block) => void;
  onMoveRelative: (id: number, direction: -1 | 1) => void;
  onIndent: (id: number) => void;
  onOutdent: (id: number) => void;
  onDuplicate: (id: number) => void;
  onDelete: (id: number) => void;
  onAddInside: (parentId: number, target: BranchTarget, type: BlockType) => void;
}

const BLOCK_LABELS: Record<
  BlockType,
  { name: string; headerBg: string; typeText: string }
> = {
  assign: {
    name: '代入 (=)',
    headerBg: 'bg-blue-50/70',
    typeText: 'text-blue-700',
  },
  print: {
    name: '表示する',
    headerBg: 'bg-emerald-50/70',
    typeText: 'text-emerald-700',
  },
  for: {
    name: '繰り返し (for)',
    headerBg: 'bg-amber-50/80',
    typeText: 'text-amber-800',
  },
  while: {
    name: '条件繰り返し (while)',
    headerBg: 'bg-violet-50/70',
    typeText: 'text-violet-800',
  },
  if: {
    name: '条件分岐 (if)',
    headerBg: 'bg-indigo-50/70',
    typeText: 'text-indigo-700',
  },
  array: {
    name: '配列',
    headerBg: 'bg-teal-50/70',
    typeText: 'text-teal-700',
  },
};

const QUICK_ADD_TYPES: Array<{ type: BlockType; label: string }> = [
  { type: 'assign', label: '代入' },
  { type: 'print', label: '表示' },
  { type: 'for', label: 'for' },
  { type: 'while', label: 'while' },
  { type: 'if', label: 'if' },
  { type: 'array', label: '配列' },
];

function getBranchDragKey(target: BranchTarget): string {
  return target.kind === 'elseIf' ? `elseIf-${target.branchId}` : target.kind;
}

export const BlockCard: React.FC<BlockCardProps> = ({
  block,
  executingBlockId,
  isNested,
  canIndent,
  index,
  siblingCount,
  draggedBlockId,
  allocateId,
  onDragStartBlock,
  onDragEnd,
  onDropIntoContainer,
  onUpdate,
  onMoveRelative,
  onIndent,
  onOutdent,
  onDuplicate,
  onDelete,
  onAddInside,
}) => {
  const [dragOverBranchKey, setDragOverBranchKey] = useState<string | null>(null);
  const [showElseWhenEmpty, setShowElseWhenEmpty] = useState(false);

  const isExecuting = executingBlockId === block.id;
  const meta = BLOCK_LABELS[block.type];
  const conditionValidation =
    block.type === 'if' || block.type === 'while'
      ? validateConditionExpression(block.condition)
      : null;

  const insertOperator = (op: string, elseIfBranchId?: number) => {
    if (block.type === 'while') {
      const base = block.condition.trim();
      const next = base ? `${base} ${op} ` : `${op} `;
      onUpdate(block.id, b => (b.type === 'while' ? { ...b, condition: next } : b));
      return;
    }
    if (block.type !== 'if') return;
    if (elseIfBranchId !== undefined) {
      onUpdate(block.id, b =>
        b.type === 'if'
          ? {
              ...b,
              elseIfBranches: (b.elseIfBranches ?? []).map(br => {
                if (br.id !== elseIfBranchId) return br;
                const base = br.condition.trim();
                return { ...br, condition: base ? `${base} ${op} ` : `${op} ` };
              }),
            }
          : b
      );
      return;
    }
    const base = block.condition.trim();
    const next = base ? `${base} ${op} ` : `${op} `;
    onUpdate(block.id, b => (b.type === 'if' ? { ...b, condition: next } : b));
  };

  const fixAssignmentToEquality = (elseIfBranchId?: number) => {
    if (block.type === 'while') {
      const fixed = block.condition.replace(/(?<![!<>=])=(?!=)/g, '==');
      onUpdate(block.id, b => (b.type === 'while' ? { ...b, condition: fixed } : b));
      return;
    }
    if (block.type !== 'if') return;
    if (elseIfBranchId !== undefined) {
      onUpdate(block.id, b =>
        b.type === 'if'
          ? {
              ...b,
              elseIfBranches: (b.elseIfBranches ?? []).map(br =>
                br.id === elseIfBranchId
                  ? { ...br, condition: br.condition.replace(/(?<![!<>=])=(?!=)/g, '==') }
                  : br
              ),
            }
          : b
      );
      return;
    }
    const fixed = block.condition.replace(/(?<![!<>=])=(?!=)/g, '==');
    onUpdate(block.id, b => (b.type === 'if' ? { ...b, condition: fixed } : b));
  };

  const renderChildContainer = (
    target: BranchTarget,
    title: string,
    items: Block[],
    emptyHint: string
  ) => {
    const key = getBranchDragKey(target);
    const isOver = dragOverBranchKey === key;
    return (
      <div
        onDragOver={e => {
          e.preventDefault();
          e.stopPropagation();
          setDragOverBranchKey(key);
        }}
        onDragLeave={e => {
          e.stopPropagation();
          setDragOverBranchKey(prev => (prev === key ? null : prev));
        }}
        onDrop={e => {
          e.preventDefault();
          e.stopPropagation();
          setDragOverBranchKey(null);
          onDropIntoContainer(block.id, target);
        }}
        className={`mt-2 rounded-lg border border-dashed p-3 transition-colors ${
          isOver ? 'border-blue-500 bg-blue-50/70' : 'border-slate-300 bg-slate-50/70'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-slate-600">{title}</span>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-slate-500 mr-0.5">+ 追加:</span>
            {QUICK_ADD_TYPES.map(item => (
              <button
                key={item.type}
                type="button"
                onClick={() => onAddInside(block.id, target, item.type)}
                className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                aria-label={`#${block.id} の中に ${item.label} ブロックを追加`}
              >
                <Plus className="w-2.5 h-2.5 inline mr-0.5" />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="py-3 text-center text-xs text-slate-400">{emptyHint}</div>
        ) : (
          <div className="space-y-2.5">
            {items.map((child, childIndex) => (
              <BlockCard
                key={child.id}
                block={child}
                executingBlockId={executingBlockId}
                isNested={true}
                canIndent={
                  childIndex > 0 &&
                  (items[childIndex - 1].type === 'for' ||
                    items[childIndex - 1].type === 'while' ||
                    items[childIndex - 1].type === 'if')
                }
                index={childIndex}
                siblingCount={items.length}
                draggedBlockId={draggedBlockId}
                allocateId={allocateId}
                onDragStartBlock={onDragStartBlock}
                onDragEnd={onDragEnd}
                onDropIntoContainer={onDropIntoContainer}
                onUpdate={onUpdate}
                onMoveRelative={onMoveRelative}
                onIndent={onIndent}
                onOutdent={onOutdent}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onAddInside={onAddInside}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  // Note: nested executing highlight needs activeBlockId passed down cleanly.
  // Let's keep a clean context or pass activeBlockId? Look at line 168: let's pass activeBlockId instead of boolean isExecuting!
  return (
    <div
      draggable
      onDragStart={e => {
        e.stopPropagation();
        onDragStartBlock(block.id);
      }}
      onDragEnd={e => {
        e.stopPropagation();
        onDragEnd();
      }}
      data-testid={`block-${block.id}`}
      className={`rounded-xl border transition-shadow bg-white ${
        isExecuting
          ? 'border-amber-500 ring-2 ring-amber-400 shadow-sm'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 rounded-t-xl ${
          isExecuting ? 'bg-amber-50' : meta.headerBg
        }`}
      >
        <div className="flex items-center gap-2 text-xs">
          <span className={`font-bold ${meta.typeText}`}>{meta.name}</span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-slate-500 tabular-nums">#{block.id}</span>
          {isExecuting && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-amber-800">実行中</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMoveRelative(block.id, -1)}
            className="p-1.5 rounded hover:bg-white/80 text-slate-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
            aria-label={`ブロック #${block.id} を1つ上へ移動`}
            title="上へ移動"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={index === siblingCount - 1}
            onClick={() => onMoveRelative(block.id, 1)}
            className="p-1.5 rounded hover:bg-white/80 text-slate-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
            aria-label={`ブロック #${block.id} を1つ下へ移動`}
            title="下へ移動"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          {canIndent && (
            <button
              type="button"
              onClick={() => onIndent(block.id)}
              className="p-1.5 rounded hover:bg-white/80 text-slate-600 cursor-pointer"
              aria-label={`ブロック #${block.id} を直前のブロックの中へ入れる`}
              title="上の for / if の中へ入れる"
            >
              <CornerDownRight className="w-3.5 h-3.5" />
            </button>
          )}
          {isNested && (
            <button
              type="button"
              onClick={() => onOutdent(block.id)}
              className="p-1.5 rounded hover:bg-white/80 text-slate-600 cursor-pointer"
              aria-label={`ブロック #${block.id} を外へ出す`}
              title="親ブロックの外へ出す"
            >
              <CornerUpLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDuplicate(block.id)}
            className="p-1.5 rounded hover:bg-white/80 text-slate-600 cursor-pointer"
            aria-label={`ブロック #${block.id} を複製`}
            title="複製"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(block.id)}
            className="p-1.5 rounded hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer"
            aria-label={`ブロック #${block.id} を削除`}
            title="削除"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-3 space-y-2.5">
        {block.type === 'assign' && (
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1.4fr] items-end gap-2">
            <div>
              <label
                htmlFor={`assign-var-${block.id}`}
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                変数名
              </label>
              <input
                id={`assign-var-${block.id}`}
                type="text"
                value={block.variable}
                onChange={e =>
                  onUpdate(block.id, b =>
                    b.type === 'assign' ? { ...b, variable: e.target.value } : b
                  )
                }
                placeholder="例: x"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="hidden sm:flex items-center justify-center pb-1.5 font-mono font-bold text-blue-700 text-base">
              =
            </div>
            <div>
              <label
                htmlFor={`assign-expr-${block.id}`}
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                代入する値・式
              </label>
              <input
                id={`assign-expr-${block.id}`}
                type="text"
                value={block.expression}
                onChange={e =>
                  onUpdate(block.id, b =>
                    b.type === 'assign' ? { ...b, expression: e.target.value } : b
                  )
                }
                placeholder="例: x + 1"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {block.type === 'print' && (
          <div>
            <label
              htmlFor={`print-expr-${block.id}`}
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              表示する変数・式・文字列（文字は &quot;合格&quot; のように囲む）
            </label>
            <input
              id={`print-expr-${block.id}`}
              type="text"
              value={block.expression}
              onChange={e =>
                onUpdate(block.id, b =>
                  b.type === 'print' ? { ...b, expression: e.target.value } : b
                )
              }
              placeholder='例: x または "合格"'
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        )}

        {block.type === 'for' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label
                  htmlFor={`for-var-${block.id}`}
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  変数名
                </label>
                <input
                  id={`for-var-${block.id}`}
                  type="text"
                  value={block.variable}
                  onChange={e =>
                    onUpdate(block.id, b =>
                      b.type === 'for' ? { ...b, variable: e.target.value } : b
                    )
                  }
                  placeholder="i"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label
                  htmlFor={`for-start-${block.id}`}
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  開始
                </label>
                <input
                  id={`for-start-${block.id}`}
                  type="text"
                  value={block.start}
                  onChange={e =>
                    onUpdate(block.id, b =>
                      b.type === 'for' ? { ...b, start: e.target.value } : b
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label
                  htmlFor={`for-end-${block.id}`}
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  終了
                </label>
                <input
                  id={`for-end-${block.id}`}
                  type="text"
                  value={block.end}
                  onChange={e =>
                    onUpdate(block.id, b =>
                      b.type === 'for' ? { ...b, end: e.target.value } : b
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label
                  htmlFor={`for-step-${block.id}`}
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  増加値
                </label>
                <input
                  id={`for-step-${block.id}`}
                  type="text"
                  value={block.step}
                  onChange={e =>
                    onUpdate(block.id, b =>
                      b.type === 'for' ? { ...b, step: e.target.value } : b
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
            {renderChildContainer(
              { kind: 'children' },
              '繰り返す処理（字下げブロック）',
              block.children,
              'ドラッグまたは上の「+ 追加」で処理を入れられます'
            )}
          </div>
        )}

        {block.type === 'while' && (
          <div className="space-y-2.5">
            <div>
              <label
                htmlFor={`while-cond-${block.id}`}
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                繰り返し条件（真の間繰り返す。比較は == を使います）
              </label>
              <input
                id={`while-cond-${block.id}`}
                type="text"
                value={block.condition}
                onChange={e =>
                  onUpdate(block.id, b =>
                    b.type === 'while' ? { ...b, condition: e.target.value } : b
                  )
                }
                placeholder="例: n > 0"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 ${
                  conditionValidation && !conditionValidation.valid
                    ? 'border-red-400 bg-red-50/40 focus:ring-red-500'
                    : 'border-slate-300 focus:ring-violet-500'
                }`}
              />

              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="text-[11px] text-slate-500">記号挿入:</span>
                {['<', '>', '<=', '>=', '==', '!=', 'and', 'or'].map(op => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => insertOperator(op)}
                    className="px-2 py-0.5 text-xs font-mono rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {op}
                  </button>
                ))}
              </div>

              {conditionValidation && !conditionValidation.valid && (
                <div
                  role="alert"
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  <div className="flex items-start gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{conditionValidation.errorMessage}</span>
                  </div>
                  {conditionValidation.isAssignmentMistake && (
                    <button
                      type="button"
                      onClick={() => fixAssignmentToEquality()}
                      className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                    >
                      == に直す
                    </button>
                  )}
                </div>
              )}
            </div>

            {renderChildContainer(
              { kind: 'children' },
              '条件が真の間繰り返す処理（字下げブロック）',
              block.children,
              'ドラッグまたは上の「+ 追加」で処理を入れられます'
            )}
          </div>
        )}

        {block.type === 'if' && (
          <div className="space-y-2.5">
            <div>
              <label
                htmlFor={`if-cond-${block.id}`}
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                条件式（等しいかの比較は == を使います）
              </label>
              <input
                id={`if-cond-${block.id}`}
                type="text"
                value={block.condition}
                onChange={e =>
                  onUpdate(block.id, b =>
                    b.type === 'if' ? { ...b, condition: e.target.value } : b
                  )
                }
                placeholder="例: i % 2 == 0"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 ${
                  conditionValidation && !conditionValidation.valid
                    ? 'border-red-400 bg-red-50/40 focus:ring-red-500'
                    : 'border-slate-300 focus:ring-indigo-500'
                }`}
              />

              {/* Quick operator bar */}
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="text-[11px] text-slate-500">記号挿入:</span>
                {['==', '!=', '<=', '>=', 'and', 'or'].map(op => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => insertOperator(op)}
                    className="px-2 py-0.5 text-xs font-mono rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {op}
                  </button>
                ))}
              </div>

              {conditionValidation && !conditionValidation.valid && (
                <div
                  role="alert"
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  <div className="flex items-start gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{conditionValidation.errorMessage}</span>
                  </div>
                  {conditionValidation.isAssignmentMistake && (
                    <button
                      type="button"
                      onClick={() => fixAssignmentToEquality()}
                      className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                    >
                      == に直す
                    </button>
                  )}
                </div>
              )}
            </div>

            {renderChildContainer(
              { kind: 'children' },
              '条件が真のとき（ならば）',
              block.children,
              '真のときに実行するブロックを入れます'
            )}

            {(block.elseIfBranches ?? []).map((branch, branchIdx) => {
              const brValidation = validateConditionExpression(branch.condition);
              return (
                <div
                  key={branch.id}
                  className="rounded-lg border border-indigo-200/80 bg-indigo-50/25 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`elseif-cond-${block.id}-${branch.id}`}
                      className="text-xs font-semibold text-indigo-800"
                    >
                      そうでなくもし（分岐 {branchIdx + 1}）
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate(block.id, b =>
                          b.type === 'if'
                            ? {
                                ...b,
                                elseIfBranches: (b.elseIfBranches ?? []).filter(
                                  br => br.id !== branch.id
                                ),
                              }
                            : b
                        )
                      }
                      className="px-2 py-0.5 text-[11px] font-medium rounded text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      aria-label={`ブロック #${block.id} の「そうでなくもし ${branchIdx + 1}」を削除`}
                    >
                      分岐を削除
                    </button>
                  </div>

                  <input
                    id={`elseif-cond-${block.id}-${branch.id}`}
                    type="text"
                    value={branch.condition}
                    onChange={e =>
                      onUpdate(block.id, b =>
                        b.type === 'if'
                          ? {
                              ...b,
                              elseIfBranches: (b.elseIfBranches ?? []).map(br =>
                                br.id === branch.id
                                  ? { ...br, condition: e.target.value }
                                  : br
                              ),
                            }
                          : b
                      )
                    }
                    placeholder="例: score >= 60"
                    className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 ${
                      !brValidation.valid
                        ? 'border-red-400 bg-red-50/40 focus:ring-red-500'
                        : 'border-slate-300 focus:ring-indigo-500'
                    }`}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500">記号挿入:</span>
                    {['==', '!=', '<=', '>=', 'and', 'or'].map(op => (
                      <button
                        key={op}
                        type="button"
                        onClick={() => insertOperator(op, branch.id)}
                        className="px-2 py-0.5 text-xs font-mono rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {op}
                      </button>
                    ))}
                  </div>

                  {!brValidation.valid && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                    >
                      <div className="flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <span>{brValidation.errorMessage}</span>
                      </div>
                      {brValidation.isAssignmentMistake && (
                        <button
                          type="button"
                          onClick={() => fixAssignmentToEquality(branch.id)}
                          className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap"
                        >
                          == に直す
                        </button>
                      )}
                    </div>
                  )}

                  {renderChildContainer(
                    { kind: 'elseIf', branchId: branch.id },
                    `そうでなくもし「${branch.condition || '...'}」が真のとき`,
                    branch.children,
                    'この条件が真のときに実行するブロックを入れます'
                  )}
                </div>
              );
            })}

            {(block.elseChildren.length > 0 || showElseWhenEmpty) &&
              renderChildContainer(
                { kind: 'elseChildren' },
                '上の条件がすべて偽のとき（そうでなければ）',
                block.elseChildren,
                '偽のときに実行するブロックを入れます'
              )}

            <div className="flex flex-wrap items-center gap-4 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  onUpdate(block.id, b =>
                    b.type === 'if'
                      ? {
                          ...b,
                          elseIfBranches: [
                            ...(b.elseIfBranches ?? []),
                            { id: allocateId(), condition: 'x == 1', children: [] },
                          ],
                        }
                      : b
                  )
                }
                className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
              >
                + 「そうでなくもし」を追加
              </button>

              {block.elseChildren.length === 0 && !showElseWhenEmpty && (
                <button
                  type="button"
                  onClick={() => setShowElseWhenEmpty(true)}
                  className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
                >
                  + 「そうでなければ（else）」分岐を追加
                </button>
              )}
            </div>
          </div>
        )}

        {block.type === 'array' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor={`arr-op-${block.id}`}
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  配列の操作
                </label>
                <select
                  id={`arr-op-${block.id}`}
                  value={block.operation}
                  onChange={e =>
                    onUpdate(block.id, b =>
                      b.type === 'array'
                        ? { ...b, operation: e.target.value as ArrayOperation }
                        : b
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="create">配列を作成（初期値を並べる）</option>
                  <option value="set">指定した要素に代入</option>
                  <option value="get">要素を取り出して変数に代入</option>
                  <option value="display">要素を取り出して表示</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor={`arr-name-${block.id}`}
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  配列名
                </label>
                <input
                  id={`arr-name-${block.id}`}
                  type="text"
                  value={block.variable}
                  onChange={e =>
                    onUpdate(block.id, b =>
                      b.type === 'array' ? { ...b, variable: e.target.value } : b
                    )
                  }
                  placeholder="配列A"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {block.operation === 'create' ? (
              <div>
                <label
                  htmlFor={`arr-vals-${block.id}`}
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  初期値（カンマ区切り、0番目から順に格納）
                </label>
                <input
                  id={`arr-vals-${block.id}`}
                  type="text"
                  value={block.values}
                  onChange={e =>
                    onUpdate(block.id, b =>
                      b.type === 'array' ? { ...b, values: e.target.value } : b
                    )
                  }
                  placeholder="10, 20, 30"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor={`arr-idx-${block.id}`}
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    要素番号（0から。変数 i も可）
                  </label>
                  <input
                    id={`arr-idx-${block.id}`}
                    type="text"
                    value={block.index}
                    onChange={e =>
                      onUpdate(block.id, b =>
                        b.type === 'array' ? { ...b, index: e.target.value } : b
                      )
                    }
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                {block.operation === 'set' && (
                  <div>
                    <label
                      htmlFor={`arr-expr-${block.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      代入する値
                    </label>
                    <input
                      id={`arr-expr-${block.id}`}
                      type="text"
                      value={block.expression}
                      onChange={e =>
                        onUpdate(block.id, b =>
                          b.type === 'array' ? { ...b, expression: e.target.value } : b
                        )
                      }
                      placeholder="99"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                )}
                {block.operation === 'get' && (
                  <div>
                    <label
                      htmlFor={`arr-res-${block.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      代入先の変数名
                    </label>
                    <input
                      id={`arr-res-${block.id}`}
                      type="text"
                      value={block.resultVariable}
                      onChange={e =>
                        onUpdate(block.id, b =>
                          b.type === 'array'
                            ? { ...b, resultVariable: e.target.value }
                            : b
                        )
                      }
                      placeholder="x"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
