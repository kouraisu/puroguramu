import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCondition,
  evaluateExpression,
  validateConditionExpression,
} from './evaluator';
import { FILL_BLANK_PROBLEMS } from './fillBlankProblems';
import { createInitialRuntime, stepRuntime } from './interpreter';
import { PROBLEMS, checkProblemOutput, createSampleProgram } from './problems';
import { generatePseudocode } from './pseudocode';
import { decodeProgramFromParam, encodeProgramToParam } from './share';
import {
  indentBlockIntoPrevious,
  moveBlockToContainer,
  outdentBlock,
} from './tree';
import type { Block, RuntimeState } from './types';

function runToCompletion(program: Block[], maxSteps = 500): RuntimeState {
  let state = createInitialRuntime(program);
  let count = 0;
  while (!state.finished && !state.error && count < maxSteps) {
    state = stepRuntime(state);
    count++;
  }
  return state;
}

test('distinguishes = (assignment) and == (comparison) in conditions', () => {
  const mistake = validateConditionExpression('x = 5');
  assert.equal(mistake.valid, false);
  assert.equal(mistake.isAssignmentMistake, true);

  const validEq = validateConditionExpression('x == 5');
  assert.equal(validEq.valid, true);
  assert.equal(validEq.isAssignmentMistake, false);

  const validLeq = validateConditionExpression('x <= 5');
  assert.equal(validLeq.valid, true);

  const validNeq = validateConditionExpression('x != 5');
  assert.equal(validNeq.valid, true);

  const quotedEq = validateConditionExpression('msg == "a = b"');
  assert.equal(quotedEq.valid, true);

  const condErr = evaluateCondition('x = 5', { x: 5 });
  assert.equal(condErr.ok, false);
});

test('supports integer floor division (//) with correct precedence and zero check', () => {
  assert.deepEqual(evaluateExpression('7 // 2', {}), { ok: true, value: 3 });
  assert.deepEqual(evaluateExpression('10 + 7 // 2', {}), { ok: true, value: 13 });
  assert.deepEqual(evaluateExpression('(10 + 7) // 2', {}), { ok: true, value: 8 });
  const divZero = evaluateExpression('7 // 0', {});
  assert.equal(divZero.ok, false);
});

test('evaluates if / else if (そうでなくもし) / else branches accurately', () => {
  const buildScoreProg = (score: number): Block[] => [
    { id: 1, type: 'assign', variable: 'score', expression: String(score) },
    {
      id: 2,
      type: 'if',
      condition: 'score >= 80',
      children: [{ id: 3, type: 'print', expression: '"A"' }],
      elseIfBranches: [
        {
          id: 4,
          condition: 'score >= 60',
          children: [{ id: 5, type: 'print', expression: '"B"' }],
        },
      ],
      elseChildren: [{ id: 6, type: 'print', expression: '"C"' }],
    },
  ];

  assert.deepEqual(runToCompletion(buildScoreProg(90)).output, ['A']);
  assert.deepEqual(runToCompletion(buildScoreProg(70)).output, ['B']);
  assert.deepEqual(runToCompletion(buildScoreProg(40)).output, ['C']);
});

test('executes while loops dynamically and prevents infinite loops', () => {
  const prog: Block[] = [
    { id: 1, type: 'assign', variable: 'n', expression: '253' },
    { id: 2, type: 'assign', variable: 'sum', expression: '0' },
    {
      id: 3,
      type: 'while',
      condition: 'n > 0',
      children: [
        { id: 4, type: 'assign', variable: 'sum', expression: 'sum + (n % 10)' },
        { id: 5, type: 'assign', variable: 'n', expression: 'n // 10' },
      ],
    },
    { id: 6, type: 'print', expression: 'sum' },
  ];
  const state = runToCompletion(prog);
  assert.equal(state.error, null);
  assert.deepEqual(state.output, [10]);

  const infiniteProg: Block[] = [
    { id: 1, type: 'assign', variable: 'x', expression: '1' },
    {
      id: 2,
      type: 'while',
      condition: 'x > 0',
      children: [{ id: 3, type: 'assign', variable: 'x', expression: 'x + 1' }],
    },
  ];
  const infState = runToCompletion(infiniteProg, 10500);
  assert.ok(infState.error && infState.error.includes('無限ループ'));
});

test('evaluates for bounds dynamically from prior variables', () => {
  const program: Block[] = [
    { id: 1, type: 'assign', variable: 'n', expression: '4' },
    { id: 2, type: 'assign', variable: 's', expression: '0' },
    {
      id: 3,
      type: 'for',
      variable: 'i',
      start: '1',
      end: 'n',
      step: '1',
      children: [{ id: 4, type: 'assign', variable: 's', expression: 's + i' }],
    },
    { id: 5, type: 'print', expression: 's' },
  ];
  const state = runToCompletion(program);
  assert.equal(state.error, null);
  assert.deepEqual(state.output, [10]);
});

test('preserves string variables across assign and print', () => {
  const program: Block[] = [
    { id: 1, type: 'assign', variable: '結果', expression: '"合格"' },
    { id: 2, type: 'print', expression: '結果' },
  ];
  const state = runToCompletion(program);
  assert.equal(state.error, null);
  assert.deepEqual(state.output, ['合格']);

  const eqCheck = evaluateExpression('結果 == "合格"', state.variables);
  assert.deepEqual(eqCheck, { ok: true, value: true });
});

test('nested for and while generate accurate pseudocode', () => {
  const program: Block[] = [
    {
      id: 1,
      type: 'for',
      variable: 'i',
      start: '1',
      end: '2',
      step: '1',
      children: [
        {
          id: 2,
          type: 'for',
          variable: 'j',
          start: '1',
          end: '3',
          step: '1',
          children: [{ id: 3, type: 'print', expression: 'i * j' }],
        },
      ],
    },
    {
      id: 4,
      type: 'while',
      condition: 'x > 0',
      children: [],
    },
  ];
  const lines = generatePseudocode(program);
  assert.equal(lines[1].indent, 1);
  assert.match(lines[1].text, /^j を 1 から 3 まで/);
  assert.equal(lines[3].text, 'x > 0 の間繰り返す:');
});

test('tree helpers guard against descendant drop and support indent/outdent', () => {
  const sample = createSampleProgram();
  const guarded = moveBlockToContainer(sample, 2, 2, { kind: 'children' });
  assert.equal(guarded.length, 3);

  const indented = indentBlockIntoPrevious(sample, 4);
  assert.equal(indented.length, 2);
  assert.equal((indented[1] as Extract<Block, { type: 'for' }>).children.length, 2);

  const outdented = outdentBlock(indented, 4);
  assert.equal(outdented.length, 3);
  assert.equal(outdented[2].id, 4);
});

test('URL encoding and decoding preserves Japanese programs with while and else-if', () => {
  const problem3 = PROBLEMS[2].sampleSolution();
  const encoded = encodeProgramToParam(problem3);
  const decoded = decodeProgramFromParam(encoded);
  assert.deepEqual(decoded, problem3);
});

test('all level sample solutions and fill-blank solutions run cleanly', () => {
  for (const problem of PROBLEMS) {
    const state = runToCompletion(problem.sampleSolution());
    assert.equal(state.error, null, `Problem ${problem.id} failed: ${state.error}`);
    assert.equal(
      checkProblemOutput(problem, state.output),
      true,
      `Problem ${problem.id} output mismatch: ${JSON.stringify(state.output)}`
    );
  }

  for (const fb of FILL_BLANK_PROBLEMS) {
    const selected: Record<string, string> = {};
    for (const blank of fb.blanks) {
      selected[blank.key] = blank.choices[blank.correctChoiceIndex];
    }
    const blocks = fb.buildBlocksWithChoices(selected);
    const state = runToCompletion(blocks);
    assert.equal(state.error, null, `Fill-blank ${fb.id} failed: ${state.error}`);
    assert.ok(state.output.length > 0, `Fill-blank ${fb.id} produced no output`);
  }
});
