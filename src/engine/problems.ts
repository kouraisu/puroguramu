import { formatValue } from './evaluator';
import type { Block, Problem, Value } from './types';

export function createSampleProgram(): Block[] {
  return [
    {
      id: 1,
      type: 'assign',
      variable: '合計',
      expression: '0',
    },
    {
      id: 2,
      type: 'for',
      variable: 'i',
      start: '1',
      end: '5',
      step: '1',
      children: [
        {
          id: 3,
          type: 'assign',
          variable: '合計',
          expression: '合計 + i',
        },
      ],
    },
    {
      id: 4,
      type: 'print',
      expression: '合計',
    },
  ];
}

export const PROBLEMS: Problem[] = [
  {
    id: 1,
    levelLabel: 'LEVEL 1',
    title: '変数と代入（= の意味）',
    description:
      '変数 x に 5 を代入し、その後 x に 3 を加えて、最後に x を表示してください。',
    hint: '「x = x + 3」は「今の x に 3 を足した値を、新しい x に代入する」という意味です。',
    answerSummary: ['x = 5', 'x = x + 3', '表示する(x)'],
    expectedOutput: ['8'],
    sampleSolution: () => [
      { id: 1, type: 'assign', variable: 'x', expression: '5' },
      { id: 2, type: 'assign', variable: 'x', expression: 'x + 3' },
      { id: 3, type: 'print', expression: 'x' },
    ],
  },
  {
    id: 2,
    levelLabel: 'LEVEL 2',
    title: '繰り返しと合計',
    description:
      '変数 sum を 0 にし、1 から 5 までの整数を順番に sum に加えて、最後に sum を表示してください。',
    hint: 'for の前に「sum = 0」を置き、for の中に「sum = sum + i」を入れます。',
    answerSummary: [
      'sum = 0',
      'i を 1 から 5 まで 1 ずつ増やしながら繰り返す:',
      '    sum = sum + i',
      '表示する(sum)',
    ],
    expectedOutput: ['15'],
    sampleSolution: () => [
      { id: 1, type: 'assign', variable: 'sum', expression: '0' },
      {
        id: 2,
        type: 'for',
        variable: 'i',
        start: '1',
        end: '5',
        step: '1',
        children: [{ id: 3, type: 'assign', variable: 'sum', expression: 'sum + i' }],
      },
      { id: 4, type: 'print', expression: 'sum' },
    ],
  },
  {
    id: 3,
    levelLabel: 'LEVEL 3',
    title: '条件分岐（== と そうでなければ）',
    description:
      '変数 x に 6 を代入し、x を 2 で割った余りが 0 と等しい（x % 2 == 0）なら「偶数」、そうでなければ「奇数」と表示してください。',
    hint: '等しいかの比較には「=」ではなく「==」を使います。if の「そうでなければ」欄に「奇数」を表示するブロックを入れます。',
    answerSummary: [
      'x = 6',
      'もし x % 2 == 0 ならば:',
      '    表示する("偶数")',
      'そうでなければ:',
      '    表示する("奇数")',
    ],
    expectedOutput: ['偶数'],
    sampleSolution: () => [
      { id: 1, type: 'assign', variable: 'x', expression: '6' },
      {
        id: 2,
        type: 'if',
        condition: 'x % 2 == 0',
        children: [{ id: 3, type: 'print', expression: '"偶数"' }],
        elseChildren: [{ id: 4, type: 'print', expression: '"奇数"' }],
      },
    ],
  },
  {
    id: 4,
    levelLabel: 'LEVEL 4',
    title: '繰り返し + 条件分岐（偶数の抽出）',
    description:
      '1 から 10 までの整数について、偶数だけを表示してください。',
    hint: 'for の中に if を入れ、条件に「i % 2 == 0」を指定します。',
    answerSummary: [
      'i を 1 から 10 まで 1 ずつ増やしながら繰り返す:',
      '    もし i % 2 == 0 ならば:',
      '        表示する(i)',
    ],
    expectedOutput: ['2', '4', '6', '8', '10'],
    sampleSolution: () => [
      {
        id: 1,
        type: 'for',
        variable: 'i',
        start: '1',
        end: '10',
        step: '1',
        children: [
          {
            id: 2,
            type: 'if',
            condition: 'i % 2 == 0',
            children: [{ id: 3, type: 'print', expression: 'i' }],
            elseChildren: [],
          },
        ],
      },
    ],
  },
  {
    id: 5,
    levelLabel: 'LEVEL 5',
    title: '配列の書き換えと参照',
    description:
      '配列A を [10, 20, 30] で作成し、要素番号 1 の値を 99 に変更してから、要素番号 1 の値を表示してください（要素番号は 0 から始まります）。',
    hint: '配列作成 → 配列の要素に代入（番号 1 に 99）→ 配列の要素を表示（番号 1）の順に並べます。',
    answerSummary: ['配列A = [10, 20, 30]', '配列A[1] = 99', '表示する(配列A[1])'],
    expectedOutput: ['99'],
    sampleSolution: () => [
      {
        id: 1,
        type: 'array',
        operation: 'create',
        variable: '配列A',
        values: '10, 20, 30',
        index: '0',
        expression: '99',
        resultVariable: '取り出した値',
      },
      {
        id: 2,
        type: 'array',
        operation: 'set',
        variable: '配列A',
        values: '',
        index: '1',
        expression: '99',
        resultVariable: '取り出した値',
      },
      {
        id: 3,
        type: 'array',
        operation: 'display',
        variable: '配列A',
        values: '',
        index: '1',
        expression: '',
        resultVariable: '取り出した値',
      },
    ],
  },
  {
    id: 6,
    levelLabel: 'LEVEL 6',
    title: '最大値探索（共通テスト頻出）',
    description:
      '配列A = [12, 45, 28, 63, 19] の中から最も大きい値（最大値）を探して表示してください。',
    hint: '最初に max = 配列A[0] と仮置きし、i を 1 から 4 まで繰り返しながら「もし 配列A[i] > max ならば max = 配列A[i]」とします。',
    answerSummary: [
      '配列A = [12, 45, 28, 63, 19]',
      'max = 配列A[0]',
      'i を 1 から 4 まで 1 ずつ増やしながら繰り返す:',
      '    もし 配列A[i] > max ならば:',
      '        max = 配列A[i]',
      '表示する(max)',
    ],
    expectedOutput: ['63'],
    starterProgram: () => [
      {
        id: 1,
        type: 'array',
        operation: 'create',
        variable: '配列A',
        values: '12, 45, 28, 63, 19',
        index: '0',
        expression: '',
        resultVariable: '取り出した値',
      },
      {
        id: 2,
        type: 'assign',
        variable: 'max',
        expression: '配列A[0]',
      },
    ],
    sampleSolution: () => [
      {
        id: 1,
        type: 'array',
        operation: 'create',
        variable: '配列A',
        values: '12, 45, 28, 63, 19',
        index: '0',
        expression: '',
        resultVariable: '取り出した値',
      },
      { id: 2, type: 'assign', variable: 'max', expression: '配列A[0]' },
      {
        id: 3,
        type: 'for',
        variable: 'i',
        start: '1',
        end: '4',
        step: '1',
        children: [
          {
            id: 4,
            type: 'if',
            condition: '配列A[i] > max',
            children: [{ id: 5, type: 'assign', variable: 'max', expression: '配列A[i]' }],
            elseChildren: [],
          },
        ],
      },
      { id: 6, type: 'print', expression: 'max' },
    ],
  },
];

export function checkProblemOutput(problem: Problem, output: Value[]): boolean {
  const formatted = output.map(v => formatValue(v));
  if (formatted.length !== problem.expectedOutput.length) return false;
  return formatted.every((val, idx) => val === problem.expectedOutput[idx]);
}
