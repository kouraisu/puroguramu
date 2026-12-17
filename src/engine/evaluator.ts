import type { ConditionValidation, Value } from './types';

export type EvalResult =
  | { ok: true; value: Value }
  | { ok: false; error: string };

const IDENT_START_RE = /[A-Za-z_一-龯ぁ-んァ-ヶ々ー]/;
const IDENT_CONT_RE = /[\w一-龯ぁ-んァ-ヶ々ー]/;

/**
 * Checks whether a condition expression mistakenly uses `=` (assignment)
 * instead of `==` (equality comparison), which is explicitly distinguished
 * in the Common Test ("情報Ⅰ") notation.
 */
export function validateConditionExpression(condition: string): ConditionValidation {
  const trimmed = condition.trim();
  if (!trimmed) {
    return {
      valid: false,
      errorMessage: '条件式が空です。比較式（例: x > 0 や i % 2 == 0）を入力してください。',
      isAssignmentMistake: false,
    };
  }

  let withoutStrings = '';
  let inQuote: string | null = null;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (inQuote) {
      if (
        (inQuote === '「' && ch === '」') ||
        (inQuote !== '「' && ch === inQuote && trimmed[i - 1] !== '\\')
      ) {
        inQuote = null;
      }
      withoutStrings += ' ';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '「') {
      inQuote = ch;
      withoutStrings += ' ';
      continue;
    }
    withoutStrings += ch;
  }

  if (inQuote) {
    return {
      valid: false,
      errorMessage: '文字列の閉じ括弧・引用符が足りません。',
      isAssignmentMistake: false,
    };
  }

  for (let i = 0; i < withoutStrings.length; i++) {
    if (withoutStrings[i] === '=') {
      const prev = i > 0 ? withoutStrings[i - 1] : '';
      const next = i + 1 < withoutStrings.length ? withoutStrings[i + 1] : '';
      if (next === '=') {
        while (i + 1 < withoutStrings.length && withoutStrings[i + 1] === '=') {
          i++;
        }
        continue;
      }
      if (prev === '!' || prev === '<' || prev === '>') {
        continue;
      }
      return {
        valid: false,
        errorMessage:
          '「=」は代入の記号です。等しいか比較するときは「==」を使います（例: x == 5）。',
        isAssignmentMistake: true,
      };
    }
  }

  return {
    valid: true,
    errorMessage: null,
    isAssignmentMistake: false,
  };
}

type Token =
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'ident'; value: string }
  | { kind: 'op'; value: string }
  | { kind: 'punct'; value: '(' | ')' | '[' | ']' };

class ParseError extends Error {}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literals: "...", '...', 「...」
    if (ch === '"' || ch === "'" || ch === '「') {
      const closing = ch === '「' ? '」' : ch;
      let str = '';
      i++;
      let closed = false;
      while (i < input.length) {
        if (input[i] === '\\' && ch !== '「' && i + 1 < input.length) {
          str += input[i + 1];
          i += 2;
          continue;
        }
        if (input[i] === closing) {
          closed = true;
          i++;
          break;
        }
        str += input[i];
        i++;
      }
      if (!closed) {
        throw new ParseError('文字列の閉じ引用符が足りません。');
      }
      tokens.push({ kind: 'string', value: str });
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] ?? ''))) {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && (/[0-9]/.test(input[i]) || input[i] === '.')) {
        if (input[i] === '.') {
          dotCount++;
          if (dotCount > 1) break;
        }
        numStr += input[i];
        i++;
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) {
        throw new ParseError(`数値「${numStr}」を正しく読み取れません。`);
      }
      tokens.push({ kind: 'number', value: parsed });
      continue;
    }

    // Multi-char operators
    const two = input.slice(i, i + 2);
    const three = input.slice(i, i + 3);
    if (three === '===' || three === '!==') {
      tokens.push({ kind: 'op', value: three.slice(0, 2) });
      i += 3;
      continue;
    }
    if (
      two === '==' ||
      two === '!=' ||
      two === '<=' ||
      two === '>=' ||
      two === '&&' ||
      two === '||' ||
      two === '//'
    ) {
      tokens.push({ kind: 'op', value: two });
      i += 2;
      continue;
    }

    // Single-char operators & Japanese math symbols
    if (ch === '=') {
      throw new ParseError(
        '「=」は代入の記号です。等しいか比較するときは「==」を使います（例: x == 5）。'
      );
    }
    if (ch === '≠') {
      tokens.push({ kind: 'op', value: '!=' });
      i++;
      continue;
    }
    if (ch === '≦') {
      tokens.push({ kind: 'op', value: '<=' });
      i++;
      continue;
    }
    if (ch === '≧') {
      tokens.push({ kind: 'op', value: '>=' });
      i++;
      continue;
    }
    if (ch === '÷') {
      tokens.push({ kind: 'op', value: '/' });
      i++;
      continue;
    }
    if ('+-*/%<>!'.includes(ch)) {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')' || ch === '[' || ch === ']') {
      tokens.push({ kind: 'punct', value: ch });
      i++;
      continue;
    }

    // Identifiers & keywords
    if (IDENT_START_RE.test(ch)) {
      let ident = '';
      while (i < input.length && IDENT_CONT_RE.test(input[i])) {
        ident += input[i];
        i++;
      }

      if (ident === 'and' || ident === 'かつ') {
        tokens.push({ kind: 'op', value: '&&' });
      } else if (ident === 'or' || ident === 'または') {
        tokens.push({ kind: 'op', value: '||' });
      } else if (ident === 'not' || ident === 'でない') {
        tokens.push({ kind: 'op', value: '!' });
      } else if (ident === 'true' || ident === 'True' || ident === '真') {
        tokens.push({ kind: 'bool', value: true });
      } else if (ident === 'false' || ident === 'False' || ident === '偽') {
        tokens.push({ kind: 'bool', value: false });
      } else {
        tokens.push({ kind: 'ident', value: ident });
      }
      continue;
    }

    throw new ParseError(`解釈できない文字「${ch}」が含まれています。`);
  }

  return tokens;
}

class Parser {
  private pos = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly variables: Record<string, Value>
  ) {}

  parse(): Value {
    if (this.tokens.length === 0) {
      throw new ParseError('式が空です。');
    }
    const val = this.parseOr();
    if (this.pos < this.tokens.length) {
      throw new ParseError('式の構文が正しくありません。不要な文字や括弧を確認してください。');
    }
    return val;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  private matchOp(...ops: string[]): string | null {
    const tok = this.peek();
    if (tok && tok.kind === 'op' && ops.includes(tok.value)) {
      this.pos++;
      return tok.value;
    }
    return null;
  }

  private parseOr(): Value {
    let left = this.parseAnd();
    while (this.matchOp('||')) {
      const right = this.parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  }

  private parseAnd(): Value {
    let left = this.parseNot();
    while (this.matchOp('&&')) {
      const right = this.parseNot();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  }

  private parseNot(): Value {
    if (this.matchOp('!')) {
      return !Boolean(this.parseNot());
    }
    return this.parseComparison();
  }

  private parseComparison(): Value {
    let left = this.parseAdditive();
    const op = this.matchOp('==', '!=', '<', '<=', '>', '>=');
    if (!op) return left;

    // Support chained comparison like 0 <= x < 10
    let result = true;
    let currentLeft = left;
    let currentOp: string | null = op;

    while (currentOp) {
      const right = this.parseAdditive();
      if (Array.isArray(currentLeft) || Array.isArray(right)) {
        throw new ParseError('配列そのものを直接比較することはできません。要素番号（例: 配列A[0]）を指定してください。');
      }

      let cmp = false;
      switch (currentOp) {
        case '==':
          cmp = currentLeft === right;
          break;
        case '!=':
          cmp = currentLeft !== right;
          break;
        case '<':
          cmp = Number(currentLeft) < Number(right);
          break;
        case '<=':
          cmp = Number(currentLeft) <= Number(right);
          break;
        case '>':
          cmp = Number(currentLeft) > Number(right);
          break;
        case '>=':
          cmp = Number(currentLeft) >= Number(right);
          break;
      }
      result = result && cmp;
      currentLeft = right;
      currentOp = this.matchOp('==', '!=', '<', '<=', '>', '>=');
    }

    return result;
  }

  private parseAdditive(): Value {
    let left = this.parseMultiplicative();
    let op = this.matchOp('+', '-');
    while (op) {
      const right = this.parseMultiplicative();
      if (op === '+') {
        if (typeof left === 'string' || typeof right === 'string') {
          left = `${formatValue(left)}${formatValue(right)}`;
        } else {
          left = this.toNumber(left) + this.toNumber(right);
        }
      } else {
        left = this.toNumber(left) - this.toNumber(right);
      }
      op = this.matchOp('+', '-');
    }
    return left;
  }

  private parseMultiplicative(): Value {
    let left = this.parseUnary();
    let op = this.matchOp('*', '/', '//', '%');
    while (op) {
      const right = this.parseUnary();
      const lNum = this.toNumber(left);
      const rNum = this.toNumber(right);
      if (op === '*') {
        left = lNum * rNum;
      } else if (op === '/') {
        if (rNum === 0) throw new ParseError('0で割ることはできません。');
        left = lNum / rNum;
      } else if (op === '//') {
        if (rNum === 0) throw new ParseError('0で割ることはできません。');
        left = Math.floor(lNum / rNum);
      } else {
        if (rNum === 0) throw new ParseError('0で割った余りを求めることはできません。');
        left = lNum % rNum;
      }
      op = this.matchOp('*', '/', '//', '%');
    }
    return left;
  }

  private parseUnary(): Value {
    const op = this.matchOp('+', '-');
    if (op === '+') return this.toNumber(this.parseUnary());
    if (op === '-') return -this.toNumber(this.parseUnary());
    return this.parsePrimary();
  }

  private parsePrimary(): Value {
    const tok = this.peek();
    if (!tok) {
      throw new ParseError('式の途中で入力が終わっています。');
    }

    if (tok.kind === 'number' || tok.kind === 'string' || tok.kind === 'bool') {
      this.consume();
      return tok.value;
    }

    if (tok.kind === 'punct' && tok.value === '(') {
      this.consume();
      const val = this.parseOr();
      const closing = this.peek();
      if (!closing || closing.kind !== 'punct' || closing.value !== ')') {
        throw new ParseError('閉じ括弧「)」が足りません。');
      }
      this.consume();
      return val;
    }

    if (tok.kind === 'ident') {
      this.consume();
      const next = this.peek();

      // Function calls: 要素数(配列名) / len(配列名)
      if (
        (tok.value === '要素数' || tok.value === 'len') &&
        next &&
        next.kind === 'punct' &&
        next.value === '('
      ) {
        this.consume(); // '('
        const argTok = this.peek();
        if (!argTok || argTok.kind !== 'ident') {
          throw new ParseError(`${tok.value}(...) の中には配列名を入れてください。`);
        }
        this.consume();
        const closeParen = this.peek();
        if (!closeParen || closeParen.kind !== 'punct' || closeParen.value !== ')') {
          throw new ParseError(`${tok.value}(...) の閉じ括弧「)」が足りません。`);
        }
        this.consume();
        const arrVal = this.variables[argTok.value];
        if (!Array.isArray(arrVal)) {
          throw new ParseError(`配列「${argTok.value}」が見つかりません。先に配列を作成してください。`);
        }
        return arrVal.length;
      }

      // Array indexing: name[indexExpr]
      if (next && next.kind === 'punct' && next.value === '[') {
        this.consume(); // '['
        const idxVal = this.parseOr();
        const closeBracket = this.peek();
        if (!closeBracket || closeBracket.kind !== 'punct' || closeBracket.value !== ']') {
          throw new ParseError('配列の添字の閉じ括弧「]」が足りません。');
        }
        this.consume();

        const arr = this.variables[tok.value];
        if (!Array.isArray(arr)) {
          throw new ParseError(`配列「${tok.value}」が見つかりません。先に配列を作成してください。`);
        }
        const idx = Math.trunc(this.toNumber(idxVal));
        if (!Number.isFinite(idx) || idx < 0 || idx >= arr.length) {
          throw new ParseError(
            `要素番号 ${idx} は配列「${tok.value}」（0〜${arr.length - 1}）の範囲外です。`
          );
        }
        return arr[idx];
      }

      if (!Object.prototype.hasOwnProperty.call(this.variables, tok.value)) {
        throw new ParseError(`変数「${tok.value}」はまだ値が代入されていません。`);
      }
      return this.variables[tok.value];
    }

    throw new ParseError('式を正しく解釈できませんでした。');
  }

  private toNumber(val: Value): number {
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) throw new ParseError('数値が無限大または不正です。');
      return val;
    }
    if (typeof val === 'boolean') return val ? 1 : 0;
    if (typeof val === 'string') {
      const n = Number(val);
      if (val.trim() !== '' && Number.isFinite(n)) return n;
      throw new ParseError(`文字列「${val}」を数値として計算することはできません。`);
    }
    throw new ParseError('配列そのものを数値として計算することはできません。');
  }
}

export function evaluateExpression(
  expression: string,
  variables: Record<string, Value>
): EvalResult {
  const expr = String(expression ?? '').trim();
  if (expr === '') {
    return { ok: false, error: '式が空です。' };
  }

  try {
    const tokens = tokenize(expr);
    const parser = new Parser(tokens, variables);
    const value = parser.parse();
    return { ok: true, value };
  } catch (err) {
    if (err instanceof ParseError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: `式「${expr}」の計算中にエラーが発生しました。` };
  }
}

export function evaluateCondition(
  condition: string,
  variables: Record<string, Value>
): { ok: true; value: boolean } | { ok: false; error: string } {
  const validation = validateConditionExpression(condition);
  if (!validation.valid) {
    return { ok: false, error: validation.errorMessage ?? '条件式が不正です。' };
  }
  const res = evaluateExpression(condition, variables);
  if (!res.ok) return res;
  return { ok: true, value: Boolean(res.value) };
}

export function formatValue(value: Value | undefined): string {
  if (value === undefined) return '未定義';
  if (Array.isArray(value)) {
    return '[' + value.map(item => formatValue(item)).join(', ') + ']';
  }
  if (typeof value === 'boolean') {
    return value ? '真' : '偽';
  }
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return String(value);
    return String(Number(value.toFixed(5)));
  }
  return String(value);
}
