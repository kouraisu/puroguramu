import { evaluateCondition, evaluateExpression, formatValue } from './evaluator';
import type { Block, ExecutionFrame, HistoryEntry, RuntimeState, Value } from './types';

const MAX_FOR_ITERATIONS = 10000;

function cloneValue(val: Value): Value {
  return Array.isArray(val) ? [...val] : val;
}

function cloneVariables(vars: Record<string, Value>): Record<string, Value> {
  const out: Record<string, Value> = {};
  for (const key of Object.keys(vars)) {
    out[key] = cloneValue(vars[key]);
  }
  return out;
}

function recordVariable(
  vars: Record<string, Value>,
  order: string[],
  name: string,
  val: Value
): { variables: Record<string, Value>; variableOrder: string[] } {
  const nextVars = cloneVariables(vars);
  nextVars[name] = cloneValue(val);
  const nextOrder = order.includes(name) ? order : [...order, name];
  return { variables: nextVars, variableOrder: nextOrder };
}

export function createInitialRuntime(program: Block[]): RuntimeState {
  return {
    variables: {},
    variableOrder: [],
    output: [],
    history: [],
    traceRows: [],
    frames: program.length > 0 ? [{ kind: 'seq', blocks: program, index: 0 }] : [],
    stepCount: 0,
    finished: program.length === 0,
    error: null,
    currentBlockId: null,
    currentBranch: null,
    lastExplanation:
      program.length === 0
        ? 'ブロックを追加してから実行してください。'
        : '準備完了。「実行」または「1ステップ」で動作を確認できます。',
  };
}

function failRuntime(
  state: RuntimeState,
  blockId: number,
  process: string,
  message: string
): RuntimeState {
  const nextStep = state.stepCount + 1;
  const entry: HistoryEntry = {
    stepNumber: nextStep,
    blockId,
    process,
    change: 'エラー',
    kind: 'error',
  };
  return {
    ...state,
    stepCount: nextStep,
    finished: true,
    error: message,
    currentBlockId: blockId,
    currentBranch: 'main',
    lastExplanation: message,
    history: [...state.history, entry],
  };
}

/**
 * Executes exactly ONE dynamic step using live variable values.
 * Evaluates `if` conditions and `for` bounds at runtime, fixing static pre-expansion bugs.
 */
export function stepRuntime(state: RuntimeState): RuntimeState {
  if (state.finished || state.error) {
    return state;
  }

  const frames: ExecutionFrame[] = state.frames.map(f => ({ ...f }));

  while (frames.length > 0) {
    const top = frames[frames.length - 1];

    if (top.kind === 'seq') {
      if (top.index >= top.blocks.length) {
        frames.pop();
        continue;
      }

      const block = top.blocks[top.index];
      top.index += 1;

      const nextStep = state.stepCount + 1;

      if (block.type === 'assign') {
        const varName = block.variable.trim() || 'x';
        const before = state.variables[varName];
        const res = evaluateExpression(block.expression, state.variables);
        if (!res.ok) {
          return failRuntime(state, block.id, `${varName} = ${block.expression}`, res.error);
        }

        const { variables, variableOrder } = recordVariable(
          state.variables,
          state.variableOrder,
          varName,
          res.value
        );

        const process = `${varName} = ${block.expression}`;
        const change = `${formatValue(before)} → ${formatValue(res.value)}`;
        const explanation = `右辺「${block.expression}」を計算し、変数「${varName}」に ${formatValue(res.value)} を代入しました。`;

        return {
          ...state,
          variables,
          variableOrder,
          frames,
          stepCount: nextStep,
          finished: frames.length === 0,
          currentBlockId: block.id,
          currentBranch: 'main',
          lastExplanation: explanation,
          history: [
            ...state.history,
            { stepNumber: nextStep, blockId: block.id, process, change, kind: 'assign' },
          ],
          traceRows: [
            ...state.traceRows,
            { stepNumber: nextStep, blockId: block.id, summary: process, variables },
          ],
        };
      }

      if (block.type === 'print') {
        const res = evaluateExpression(block.expression, state.variables);
        if (!res.ok) {
          return failRuntime(state, block.id, `表示する(${block.expression})`, res.error);
        }

        const nextOutput = [...state.output, cloneValue(res.value)];
        const process = `表示する(${block.expression})`;
        const change = `出力: ${formatValue(res.value)}`;
        const explanation = `「${block.expression}」を評価し、${formatValue(res.value)} を表示しました。`;

        return {
          ...state,
          output: nextOutput,
          frames,
          stepCount: nextStep,
          finished: frames.length === 0,
          currentBlockId: block.id,
          currentBranch: 'main',
          lastExplanation: explanation,
          history: [
            ...state.history,
            { stepNumber: nextStep, blockId: block.id, process, change, kind: 'print' },
          ],
          traceRows: [
            ...state.traceRows,
            {
              stepNumber: nextStep,
              blockId: block.id,
              summary: process,
              variables: cloneVariables(state.variables),
            },
          ],
        };
      }

      if (block.type === 'array') {
        const arrayName = block.variable.trim() || '配列A';

        if (block.operation === 'create') {
          const rawItems = block.values
            .split(',')
            .map(s => s.trim())
            .filter(s => s.length > 0);
          const parsedValues: Array<number | string | boolean> = [];

          for (const item of rawItems) {
            const res = evaluateExpression(item, state.variables);
            if (!res.ok) {
              return failRuntime(state, block.id, `${arrayName} = [${block.values}]`, res.error);
            }
            if (Array.isArray(res.value)) {
              return failRuntime(
                state,
                block.id,
                `${arrayName} = [${block.values}]`,
                '配列の中に直接配列を入れることはできません。'
              );
            }
            parsedValues.push(res.value);
          }

          const { variables, variableOrder } = recordVariable(
            state.variables,
            state.variableOrder,
            arrayName,
            parsedValues
          );
          const formatted = formatValue(parsedValues);

          return {
            ...state,
            variables,
            variableOrder,
            frames,
            stepCount: nextStep,
            finished: frames.length === 0,
            currentBlockId: block.id,
            currentBranch: 'main',
            lastExplanation: `配列「${arrayName}」を ${formatted} で作成しました。`,
            history: [
              ...state.history,
              {
                stepNumber: nextStep,
                blockId: block.id,
                process: `${arrayName} = ${formatted}`,
                change: formatted,
                kind: 'array',
              },
            ],
            traceRows: [
              ...state.traceRows,
              { stepNumber: nextStep, blockId: block.id, summary: `${arrayName} 作成`, variables },
            ],
          };
        }

        const existing = state.variables[arrayName];
        if (!Array.isArray(existing)) {
          return failRuntime(
            state,
            block.id,
            `${arrayName}[${block.index}]`,
            `配列「${arrayName}」がまだ作成されていません。先に配列作成ブロックを実行してください。`
          );
        }

        const idxRes = evaluateExpression(block.index, state.variables);
        if (!idxRes.ok) {
          return failRuntime(state, block.id, `${arrayName}[${block.index}]`, idxRes.error);
        }
        const idx = Math.trunc(Number(idxRes.value));
        if (!Number.isFinite(idx) || idx < 0 || idx >= existing.length) {
          return failRuntime(
            state,
            block.id,
            `${arrayName}[${block.index}]`,
            `要素番号 ${idx} は配列「${arrayName}」（0〜${existing.length - 1}）の範囲外です。`
          );
        }

        if (block.operation === 'set') {
          const valRes = evaluateExpression(block.expression, state.variables);
          if (!valRes.ok) {
            return failRuntime(
              state,
              block.id,
              `${arrayName}[${idx}] = ${block.expression}`,
              valRes.error
            );
          }
          if (Array.isArray(valRes.value)) {
            return failRuntime(
              state,
              block.id,
              `${arrayName}[${idx}] = ${block.expression}`,
              '配列の要素に配列そのものを代入することはできません。'
            );
          }
          const beforeVal = existing[idx];
          const updatedArray = [...existing];
          updatedArray[idx] = valRes.value;
          const { variables, variableOrder } = recordVariable(
            state.variables,
            state.variableOrder,
            arrayName,
            updatedArray
          );

          return {
            ...state,
            variables,
            variableOrder,
            frames,
            stepCount: nextStep,
            finished: frames.length === 0,
            currentBlockId: block.id,
            currentBranch: 'main',
            lastExplanation: `配列「${arrayName}」の要素番号 ${idx} を ${formatValue(beforeVal)} から ${formatValue(valRes.value)} に変更しました。`,
            history: [
              ...state.history,
              {
                stepNumber: nextStep,
                blockId: block.id,
                process: `${arrayName}[${idx}] = ${block.expression}`,
                change: `${formatValue(beforeVal)} → ${formatValue(valRes.value)}`,
                kind: 'array',
              },
            ],
            traceRows: [
              ...state.traceRows,
              {
                stepNumber: nextStep,
                blockId: block.id,
                summary: `${arrayName}[${idx}] = ${formatValue(valRes.value)}`,
                variables,
              },
            ],
          };
        }

        if (block.operation === 'get') {
          const val = existing[idx];
          const targetVar = block.resultVariable.trim() || '取り出した値';
          const before = state.variables[targetVar];
          const { variables, variableOrder } = recordVariable(
            state.variables,
            state.variableOrder,
            targetVar,
            val
          );

          return {
            ...state,
            variables,
            variableOrder,
            frames,
            stepCount: nextStep,
            finished: frames.length === 0,
            currentBlockId: block.id,
            currentBranch: 'main',
            lastExplanation: `配列「${arrayName}」の要素番号 ${idx} の値 ${formatValue(val)} を変数「${targetVar}」に入れました。`,
            history: [
              ...state.history,
              {
                stepNumber: nextStep,
                blockId: block.id,
                process: `${targetVar} = ${arrayName}[${idx}]`,
                change: `${formatValue(before)} → ${formatValue(val)}`,
                kind: 'array',
              },
            ],
            traceRows: [
              ...state.traceRows,
              {
                stepNumber: nextStep,
                blockId: block.id,
                summary: `${targetVar} = ${arrayName}[${idx}]`,
                variables,
              },
            ],
          };
        }

        // display
        const val = existing[idx];
        return {
          ...state,
          output: [...state.output, val],
          frames,
          stepCount: nextStep,
          finished: frames.length === 0,
          currentBlockId: block.id,
          currentBranch: 'main',
          lastExplanation: `配列「${arrayName}」の要素番号 ${idx} の値（${formatValue(val)}）を表示しました。`,
          history: [
            ...state.history,
            {
              stepNumber: nextStep,
              blockId: block.id,
              process: `表示する(${arrayName}[${idx}])`,
              change: `出力: ${formatValue(val)}`,
              kind: 'array',
            },
          ],
          traceRows: [
            ...state.traceRows,
            {
              stepNumber: nextStep,
              blockId: block.id,
              summary: `表示する(${arrayName}[${idx}])`,
              variables: cloneVariables(state.variables),
            },
          ],
        };
      }

      if (block.type === 'if') {
        const condRes = evaluateCondition(block.condition, state.variables);
        if (!condRes.ok) {
          return failRuntime(state, block.id, `もし ${block.condition} ならば`, condRes.error);
        }

        const isTrue = condRes.value;
        let explanation = `条件「${block.condition}」を判定 → ${isTrue ? '真（True）' : '偽（False）'}。`;

        if (isTrue) {
          if (block.children.length > 0) {
            frames.push({ kind: 'seq', blocks: block.children, index: 0 });
            explanation += ' 「ならば」の中の処理へ進みます。';
          } else {
            explanation += ' 中身が空のため次へ進みます。';
          }
        } else if (block.elseChildren.length > 0) {
          frames.push({ kind: 'seq', blocks: block.elseChildren, index: 0 });
          explanation += ' 「そうでなければ」の中の処理へ進みます。';
        } else {
          explanation += ' 条件を満たさないため中をスキップします。';
        }

        return {
          ...state,
          frames,
          stepCount: nextStep,
          finished: frames.length === 0,
          currentBlockId: block.id,
          currentBranch: 'main',
          lastExplanation: explanation,
          history: [
            ...state.history,
            {
              stepNumber: nextStep,
              blockId: block.id,
              process: `もし ${block.condition} ならば`,
              change: isTrue ? '真 → 実行' : block.elseChildren.length > 0 ? '偽 → そうでなければ' : '偽 → スキップ',
              kind: 'if',
            },
          ],
          traceRows: [
            ...state.traceRows,
            {
              stepNumber: nextStep,
              blockId: block.id,
              summary: `判定: ${block.condition} (${isTrue ? '真' : '偽'})`,
              variables: cloneVariables(state.variables),
            },
          ],
        };
      }

      if (block.type === 'for') {
        const startRes = evaluateExpression(block.start, state.variables);
        if (!startRes.ok) {
          return failRuntime(state, block.id, `for 開始値 (${block.start})`, startRes.error);
        }
        const endRes = evaluateExpression(block.end, state.variables);
        if (!endRes.ok) {
          return failRuntime(state, block.id, `for 終了値 (${block.end})`, endRes.error);
        }
        const stepRes = evaluateExpression(block.step, state.variables);
        if (!stepRes.ok) {
          return failRuntime(state, block.id, `for 増加値 (${block.step})`, stepRes.error);
        }

        const startVal = Number(startRes.value);
        const endVal = Number(endRes.value);
        const stepVal = Number(stepRes.value);

        if (!Number.isFinite(startVal) || !Number.isFinite(endVal) || !Number.isFinite(stepVal)) {
          return failRuntime(state, block.id, 'for 範囲エラー', 'for文の開始・終了・増加値は数値にしてください。');
        }
        if (stepVal === 0) {
          return failRuntime(
            state,
            block.id,
            'for 増加値エラー',
            '増加値が 0 のため無限ループになります。0 以外の数値を指定してください。'
          );
        }

        const varName = block.variable.trim() || 'i';
        const shouldRun = stepVal > 0 ? startVal <= endVal : startVal >= endVal;

        if (!shouldRun) {
          return {
            ...state,
            frames,
            stepCount: nextStep,
            finished: frames.length === 0,
            currentBlockId: block.id,
            currentBranch: 'main',
            lastExplanation: `for文（${varName} を ${startVal} から ${endVal} まで）は最初から条件を満たさないため終了します。`,
            history: [
              ...state.history,
              {
                stepNumber: nextStep,
                blockId: block.id,
                process: `${varName}: ${startVal}〜${endVal}`,
                change: '0回で終了',
                kind: 'for',
              },
            ],
            traceRows: [
              ...state.traceRows,
              {
                stepNumber: nextStep,
                blockId: block.id,
                summary: `${varName} 繰り返し0回`,
                variables: cloneVariables(state.variables),
              },
            ],
          };
        }

        const before = state.variables[varName];
        const { variables, variableOrder } = recordVariable(
          state.variables,
          state.variableOrder,
          varName,
          startVal
        );

        frames.push({
          kind: 'for',
          block,
          initialized: true,
          currentValue: startVal,
          endValue: endVal,
          stepValue: stepVal,
          waitingBody: true,
        });
        if (block.children.length > 0) {
          frames.push({ kind: 'seq', blocks: block.children, index: 0 });
        }

        return {
          ...state,
          variables,
          variableOrder,
          frames,
          stepCount: nextStep,
          finished: false,
          currentBlockId: block.id,
          currentBranch: 'main',
          lastExplanation: `繰り返しを開始：変数「${varName}」を ${startVal} に設定しました（終了値: ${endVal}, 増加: ${stepVal}）。`,
          history: [
            ...state.history,
            {
              stepNumber: nextStep,
              blockId: block.id,
              process: `${varName} = ${startVal} (繰り返し)`,
              change: `${formatValue(before)} → ${startVal}`,
              kind: 'for',
            },
          ],
          traceRows: [
            ...state.traceRows,
            {
              stepNumber: nextStep,
              blockId: block.id,
              summary: `${varName} = ${startVal}`,
              variables,
            },
          ],
        };
      }
    }

    if (top.kind === 'for') {
      const nextStep = state.stepCount + 1;
      const varName = top.block.variable.trim() || 'i';
      const nextVal = top.currentValue + top.stepValue;
      const shouldContinue =
        top.stepValue > 0 ? nextVal <= top.endValue : nextVal >= top.endValue;

      if (nextStep > MAX_FOR_ITERATIONS) {
        return failRuntime(
          state,
          top.block.id,
          '繰り返し上限',
          `実行ステップ数が ${MAX_FOR_ITERATIONS} 回を超えたため、安全のため停止しました。`
        );
      }

      if (!shouldContinue) {
        frames.pop();
        return {
          ...state,
          frames,
          stepCount: nextStep,
          finished: frames.length === 0,
          currentBlockId: top.block.id,
          currentBranch: 'main',
          lastExplanation: `次の値（${nextVal}）が終了値（${top.endValue}）を超えるため、変数「${varName}」の繰り返しを終了します。`,
          history: [
            ...state.history,
            {
              stepNumber: nextStep,
              blockId: top.block.id,
              process: `繰り返し終了 (${varName})`,
              change: 'ループ完了',
              kind: 'for',
            },
          ],
          traceRows: [
            ...state.traceRows,
            {
              stepNumber: nextStep,
              blockId: top.block.id,
              summary: `${varName} ループ終了`,
              variables: cloneVariables(state.variables),
            },
          ],
        };
      }

      const before = state.variables[varName];
      top.currentValue = nextVal;
      const { variables, variableOrder } = recordVariable(
        state.variables,
        state.variableOrder,
        varName,
        nextVal
      );

      if (top.block.children.length > 0) {
        frames.push({ kind: 'seq', blocks: top.block.children, index: 0 });
      }

      return {
        ...state,
        variables,
        variableOrder,
        frames,
        stepCount: nextStep,
        finished: false,
        currentBlockId: top.block.id,
        currentBranch: 'main',
        lastExplanation: `繰り返しを更新：変数「${varName}」を ${nextVal} にして中を実行します。`,
        history: [
          ...state.history,
          {
            stepNumber: nextStep,
            blockId: top.block.id,
            process: `${varName} = ${nextVal} (繰り返し)`,
            change: `${formatValue(before)} → ${nextVal}`,
            kind: 'for',
          },
        ],
        traceRows: [
          ...state.traceRows,
          {
            stepNumber: nextStep,
            blockId: top.block.id,
            summary: `${varName} = ${nextVal}`,
            variables,
          },
        ],
      };
    }
  }

  return {
    ...state,
    frames: [],
    finished: true,
    currentBlockId: null,
    currentBranch: null,
    lastExplanation: 'すべての処理が完了しました。',
  };
}
