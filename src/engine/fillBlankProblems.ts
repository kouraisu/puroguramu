import type { FillBlankProblem } from './types';

export const FILL_BLANK_PROBLEMS: FillBlankProblem[] = [
  {
    id: 1,
    levelTag: '第1問 · 基礎・変数の入れ替え',
    title: '2つの変数の値（a と b）を入れ替える',
    statement:
      '変数 a と b の値を入れ替えて表示するプログラムです。一時退避用の変数 temp を使うとき、空欄【ア】【イ】に入る正しい式を選んでください。',
    codeTemplateLines: [
      'a = 10',
      'b = 25',
      'temp = 【ア】',
      'a = b',
      'b = 【イ】',
      '表示する(a)',
      '表示する(b)',
    ],
    blanks: [
      {
        key: 'ア',
        label: '空欄【ア】',
        choices: ['a', 'b', 'a + b', '0'],
        correctChoiceIndex: 0,
        explanation:
          '次に a = b で a が上書きされて消えてしまうため、先に元の a の値を temp に退避（temp = a）します。',
      },
      {
        key: 'イ',
        label: '空欄【イ】',
        choices: ['a', 'b', 'temp', 'a - b'],
        correctChoiceIndex: 2,
        explanation:
          'a にはすでに b の値が入っているため、b = a とすると両方同じ値になってしまいます。退避しておいた temp を b に代入します。',
      },
    ],
    buildBlocksWithChoices: selected => [
      { id: 1, type: 'assign', variable: 'a', expression: '10' },
      { id: 2, type: 'assign', variable: 'b', expression: '25' },
      { id: 3, type: 'assign', variable: 'temp', expression: selected['ア'] || 'a' },
      { id: 4, type: 'assign', variable: 'a', expression: 'b' },
      { id: 5, type: 'assign', variable: 'b', expression: selected['イ'] || 'temp' },
      { id: 6, type: 'print', expression: 'a' },
      { id: 7, type: 'print', expression: 'b' },
    ],
  },
  {
    id: 2,
    levelTag: '第2問 · 条件分岐（== と そうでなくもし）',
    title: '年齢に応じた入場料金の判定',
    statement:
      '年齢 age に応じて入場料金 fee を決めるプログラムです。18歳以上は1000円、6歳以上18歳未満は500円、6歳未満は0円（無料）、ただし特別会員（member == 1）なら年齢に関わらず0円にします。',
    codeTemplateLines: [
      'age = 15',
      'member = 1',
      'もし 【ア】 ならば:',
      '    fee = 0',
      'そうでなくもし 【イ】 ならば:',
      '    fee = 1000',
      'そうでなくもし age >= 6 ならば:',
      '    fee = 500',
      'そうでなければ:',
      '    fee = 0',
      '表示する(fee)',
    ],
    blanks: [
      {
        key: 'ア',
        label: '空欄【ア】',
        choices: ['member = 1', 'member == 1', 'member != 1', 'age == 1'],
        correctChoiceIndex: 1,
        explanation:
          '条件式で等しいかどうかを比較するときは「=」ではなく「==」を使います。特別会員を最初に判定することで、年齢に関係なく無料にできます。',
      },
      {
        key: 'イ',
        label: '空欄【イ】',
        choices: ['age > 18', 'age >= 18', 'age <= 18', 'age == 18'],
        correctChoiceIndex: 1,
        explanation:
          '「18歳以上」は 18 を含むため「>= 18」を使います。その次の行が「6歳以上」なので、18歳以上を先に判定して振り分けます。',
      },
    ],
    buildBlocksWithChoices: selected => [
      { id: 1, type: 'assign', variable: 'age', expression: '15' },
      { id: 2, type: 'assign', variable: 'member', expression: '1' },
      {
        id: 3,
        type: 'if',
        condition: selected['ア'] || 'member == 1',
        children: [{ id: 4, type: 'assign', variable: 'fee', expression: '0' }],
        elseIfBranches: [
          {
            id: 5,
            condition: selected['イ'] || 'age >= 18',
            children: [{ id: 6, type: 'assign', variable: 'fee', expression: '1000' }],
          },
          {
            id: 7,
            condition: 'age >= 6',
            children: [{ id: 8, type: 'assign', variable: 'fee', expression: '500' }],
          },
        ],
        elseChildren: [{ id: 9, type: 'assign', variable: 'fee', expression: '0' }],
      },
      { id: 10, type: 'print', expression: 'fee' },
    ],
  },
  {
    id: 3,
    levelTag: '第3問 · while と 整数の商 //',
    title: '硬貨の枚数を求める（貪欲法・おつり計算）',
    statement:
      '金額 yen = 370 円を、100円玉と10円玉の合計何枚で支払えるかを計算するプログラムです（硬貨の枚数が最小になるようにします）。空欄【ア】【イ】を埋めてください。',
    codeTemplateLines: [
      'yen = 370',
      'coins = 0',
      'coins = coins + (【ア】)',
      'yen = yen % 100',
      '【イ】 の間繰り返す:',
      '    coins = coins + 1',
      '    yen = yen - 10',
      '表示する(coins)',
    ],
    blanks: [
      {
        key: 'ア',
        label: '空欄【ア】',
        choices: ['yen / 100', 'yen // 100', 'yen % 100', 'yen - 100'],
        correctChoiceIndex: 1,
        explanation:
          '370円に含まれる100円玉の枚数（整数）を求めるには、切り捨ての商「yen // 100」（結果は 3）を使います。',
      },
      {
        key: 'イ',
        label: '空欄【イ】',
        choices: ['yen == 0', 'yen > 0', 'yen < 10', 'coins > 0'],
        correctChoiceIndex: 1,
        explanation:
          '残りの金額 yen が 0 より大きい間（yen > 0）だけ 10円ずつ引きながら枚数を1枚増やします。',
      },
    ],
    buildBlocksWithChoices: selected => [
      { id: 1, type: 'assign', variable: 'yen', expression: '370' },
      { id: 2, type: 'assign', variable: 'coins', expression: '0' },
      {
        id: 3,
        type: 'assign',
        variable: 'coins',
        expression: `coins + (${selected['ア'] || 'yen // 100'})`,
      },
      { id: 4, type: 'assign', variable: 'yen', expression: 'yen % 100' },
      {
        id: 5,
        type: 'while',
        condition: selected['イ'] || 'yen > 0',
        children: [
          { id: 6, type: 'assign', variable: 'coins', expression: 'coins + 1' },
          { id: 7, type: 'assign', variable: 'yen', expression: 'yen - 10' },
        ],
      },
      { id: 8, type: 'print', expression: 'coins' },
    ],
  },
  {
    id: 4,
    levelTag: '第4問 · 配列と条件カウント',
    title: '合格点（60点以上）の人数を数える',
    statement:
      '配列 Tensuu に入った5人の点数のうち、60点以上の人数を数えて表示するプログラムです。要素番号は 0 から始まります。',
    codeTemplateLines: [
      'Tensuu = [45, 72, 60, 58, 90]',
      'count = 0',
      'i を 0 から 【ア】 まで 1 ずつ増やしながら繰り返す:',
      '    もし 【イ】 ならば:',
      '        count = count + 1',
      '表示する(count)',
    ],
    blanks: [
      {
        key: 'ア',
        label: '空欄【ア】',
        choices: ['4', '5', '要素数(Tensuu)', '6'],
        correctChoiceIndex: 0,
        explanation:
          '要素数が 5 個で番号が 0 から始まるため、最後の要素番号は「要素数 - 1」すなわち 4 になります。',
      },
      {
        key: 'イ',
        label: '空欄【イ】',
        choices: [
          'Tensuu[i] > 60',
          'Tensuu[i] >= 60',
          'i >= 60',
          'Tensuu[i] == 60',
        ],
        correctChoiceIndex: 1,
        explanation:
          '「60点以上」は 60 点を含むため Tensuu[i] >= 60 です。i は要素番号（0〜4）なので、点数を見るには Tensuu[i] と書きます。',
      },
    ],
    buildBlocksWithChoices: selected => [
      {
        id: 1,
        type: 'array',
        operation: 'create',
        variable: 'Tensuu',
        values: '45, 72, 60, 58, 90',
        index: '0',
        expression: '',
        resultVariable: '',
      },
      { id: 2, type: 'assign', variable: 'count', expression: '0' },
      {
        id: 3,
        type: 'for',
        variable: 'i',
        start: '0',
        end: selected['ア'] || '4',
        step: '1',
        children: [
          {
            id: 4,
            type: 'if',
            condition: selected['イ'] || 'Tensuu[i] >= 60',
            children: [{ id: 5, type: 'assign', variable: 'count', expression: 'count + 1' }],
            elseIfBranches: [],
            elseChildren: [],
          },
        ],
      },
      { id: 6, type: 'print', expression: 'count' },
    ],
  },
];
