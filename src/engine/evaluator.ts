import type { ConditionValidation, Value } from './types';

export type EvalResult =
  | { ok: true; value: Value }
  | { ok: false; error: string };

const IDENT_CHAR_RE = /[\w一-龯ぁ-んァ-ヶ々ー]/;

function isStringLiteral(expr: string): boolean {
  return (
    (expr.startsWith('"') && expr.endsWith('"') && expr.length >= 2) ||
    (expr.startsWith("'") && expr.endsWith("'") && expr.length >= 2) ||
    (expr.startsWith('「') && expr.endsWith('」') && expr.length >= 2)
  );
}

function unwrapStringLiteral(expr: string): string {
  return expr.slice(1, -1);
}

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

  // Strip string literals before scanning for standalone `=`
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

  // Detect standalone `=` (not `==`, `!=`, `<=`, `>=`, `===`, `!==`)
  for (let i = 0; i < withoutStrings.length; i++) {
    if (withoutStrings[i] === '=') {
      const prev = i > 0 ? withoutStrings[i - 1] : '';
      const next = i + 1 < withoutStrings.length ? withoutStrings[i + 1] : '';
      if (next === '=') {
        // Skip `==` or `===`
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

function protectStringsAndReplace(
  input: string,
  transformer: (codeSegment: string) => string
): string {
  let result = '';
  let segment = '';
  let inQuote: string | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuote) {
      segment += ch;
      if (
        (inQuote === '「' && ch === '」') ||
        (inQuote !== '「' && ch === inQuote && input[i - 1] !== '\\')
      ) {
        if (inQuote === '「') {
          result += JSON.stringify(segment.slice(1, -1));
        } else {
          result += segment;
        }
        segment = '';
        inQuote = null;
      }
    } else if (ch === '"' || ch === "'" || ch === '「') {
      if (segment) {
        result += transformer(segment);
        segment = '';
      }
      inQuote = ch;
      segment = ch;
    } else {
      segment += ch;
    }
  }

  if (segment) {
    result += inQuote ? segment : transformer(segment);
  }

  return result;
}

function toJsLiteral(value: Value): string {
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  return '0';
}

export function evaluateExpression(
  expression: string,
  variables: Record<string, Value>
): EvalResult {
  const expr = String(expression ?? '').trim();
  if (expr === '') {
    return { ok: false, error: '式が空です。' };
  }

  if (isStringLiteral(expr)) {
    return { ok: true, value: unwrapStringLiteral(expr) };
  }

  // Exact variable match (supports numbers, booleans, strings, or arrays)
  if (Object.prototype.hasOwnProperty.call(variables, expr)) {
    return { ok: true, value: variables[expr] };
  }

  let transformed = expr;

  // Replace 要素数(配列名) or len(配列名)
  transformed = protectStringsAndReplace(transformed, seg =>
    seg.replace(
      /(?:要素数|len)\(\s*([A-Za-z_一-龯ぁ-んァ-ヶ々ー][\w一-龯ぁ-んァ-ヶ々ー]*)\s*\)/g,
      (_m, arrName: string) => {
        const val = variables[arrName];
        if (Array.isArray(val)) return String(val.length);
        return '0';
      }
    )
  );

  // Replace array element lookups like 配列A[i] or 配列A[i + 1]
  // Iteratively resolve innermost bracket expressions to support nested indices.
  let safety = 0;
  while (safety < 10) {
    safety++;
    let replacedAny = false;
    transformed = protectStringsAndReplace(transformed, seg =>
      seg.replace(
        /([A-Za-z_一-龯ぁ-んァ-ヶ々ー][\w一-龯ぁ-んァ-ヶ々ー]*)\s*\[([^\[\]]+)\]/g,
        (_m, arrName: string, idxExpr: string) => {
          replacedAny = true;
          const arr = variables[arrName];
          if (!Array.isArray(arr)) {
            return '__ERR_NO_ARRAY__';
          }
          const idxRes = evaluateExpression(idxExpr, variables);
          if (!idxRes.ok) return '__ERR_BAD_INDEX__';
          const idx = Math.trunc(Number(idxRes.value));
          if (!Number.isFinite(idx) || idx < 0 || idx >= arr.length) {
            return '__ERR_OUT_OF_RANGE__';
          }
          return toJsLiteral(arr[idx]);
        }
      )
    );
    if (!replacedAny) break;
  }

  if (transformed.includes('__ERR_NO_ARRAY__')) {
    return { ok: false, error: '指定された配列が見つかりません。先に配列を作成してください。' };
  }
  if (transformed.includes('__ERR_OUT_OF_RANGE__')) {
    return { ok: false, error: '配列の要素番号が範囲外です。' };
  }
  if (transformed.includes('__ERR_BAD_INDEX__')) {
    return { ok: false, error: '配列の要素番号を正しく計算できませんでした。' };
  }

  // Normalize Common Test operators inside non-string segments:
  // `and` / `かつ` -> `&&`, `or` / `または` -> `||`, `not` / `でない` -> `!`, `≠` -> `!=`, `≦` -> `<=`, `≧` -> `>=`
  transformed = protectStringsAndReplace(transformed, seg => {
    let s = seg
      .replace(/≠/g, '!=')
      .replace(/≦/g, '<=')
      .replace(/≧/g, '>=')
      .replace(/\b(?:and)\b|かつ/g, '&&')
      .replace(/\b(?:or)\b|または/g, '||')
      .replace(/\b(?:not)\b|でない/g, '!')
      .replace(/÷/g, '/');

    // Replace variable names (longest first)
    const varNames = Object.keys(variables)
      .filter(name => !Array.isArray(variables[name]))
      .sort((a, b) => b.length - a.length);

    for (const name of varNames) {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(
        `(?<![\\w一-龯ぁ-んァ-ヶ々ー])${escaped}(?![\\w一-龯ぁ-んァ-ヶ々ー])`,
        'g'
      );
      s = s.replace(regex, toJsLiteral(variables[name]));
    }
    return s;
  });

  // Check for standalone `=` in expressions (not allowed)
  const eqCheck = validateConditionExpression(transformed);
  if (eqCheck.isAssignmentMistake) {
    return {
      ok: false,
      error: eqCheck.errorMessage ?? '式の中に単独の「=」が含まれています。比較には「==」を使用してください。',
    };
  }

  // Reject any leftover unresolved identifiers outside string literals
  let hasLeftoverIdentifier = false;
  protectStringsAndReplace(transformed, seg => {
    if (/[A-Za-z_一-龯ぁ-んァ-ヶ々ー]/.test(seg)) {
      hasLeftoverIdentifier = true;
    }
    return seg;
  });

  if (hasLeftoverIdentifier) {
    return {
      ok: false,
      error: `未定義の変数または解釈できない文字が式「${expr}」に含まれています。`,
    };
  }

  // Strict character allowlist outside strings
  let hasInvalidChars = false;
  protectStringsAndReplace(transformed, seg => {
    if (!/^[0-9+\-*/%().<>=!&| \t]*$/.test(seg)) {
      hasInvalidChars = true;
    }
    return seg;
  });

  if (hasInvalidChars) {
    return {
      ok: false,
      error: `式「${expr}」に使用できない記号が含まれています。`,
    };
  }

  try {
    const result = Function(`"use strict"; return (${transformed});`)();
    if (
      typeof result === 'number' ||
      typeof result === 'boolean' ||
      typeof result === 'string'
    ) {
      if (typeof result === 'number' && !Number.isFinite(result)) {
        return { ok: false, error: '0で割るなど、計算結果が無限大または不正な数値になりました。' };
      }
      return { ok: true, value: result };
    }
    return { ok: false, error: `式「${expr}」の計算結果が不正です。` };
  } catch {
    return { ok: false, error: `式「${expr}」の構文が正しくありません。` };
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

export function isValidIdentifierStart(name: string): boolean {
  return name.length > 0 && IDENT_CHAR_RE.test(name[0]);
}
