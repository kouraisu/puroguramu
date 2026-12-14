import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCondition,
  evaluateExpression,
  validateConditionExpression,
} from './evaluator';
import { createInitialRuntime, stepRuntime } from './interpreter';
import { PROBLEMS, checkProblemOutput, createSampleProgram } from './problems';
import { generatePseudocode } from './pseudocode';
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

test('evaluates if branch dynamically after variable assignment', () => {
  const program: Block[] = [
    { id: 1, type: 'assign', variable: 'x', expression: '10' },
    {
      id: 2,
      type: 'if',
      condition: 'x > 5',
      children: [{ id: 3, type: 'print', expression: 'x' }],
      elseChildren: [{ id: 4, type: 'print', expression: '"small"' }],
    },
  ];
  const state = runToCompletion(program);
  assert.equal(state.error, null);
  assert.deepEqual(state.output, [10]);
});

test('executes else branch when if condition is false', () => {
  const program: Block[] = [
    { id: 1, type: 'assign', variable: 'x', expression: '3' },
    {
      id: 2,
      type: 'if',
      condition: 'x == 10',
      children: [{ id: 3, type: 'print', expression: '"ten"' }],
      elseChildren: [{ id: 4, type: 'print', expression: '"other"' }],
    },
  ];
  const state = runToCompletion(program);
  assert.equal(state.error, null);
  assert.deepEqual(state.output, ['other']);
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

test('nested for generates pseudocode with inner loop variable name', () => {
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
  ];
  const lines = generatePseudocode(program);
  assert.equal(lines[1].indent, 1);
  assert.match(lines[1].text, /^j を 1 から 3 まで/);
});

test('tree helpers guard against descendant drop and support indent/outdent', () => {
  const sample = createSampleProgram();
  // Attempt to move parent `for` (id=2) inside its own child or itself -> unchanged
  const guarded = moveBlockToContainer(sample, 2, 2, 'children');
  assert.equal(guarded.length, 3);

  // Indent print (id=4) into preceding for (id=2)
  const indented = indentBlockIntoPrevious(sample, 4);
  assert.equal(indented.length, 2);
  assert.equal((indented[1] as Extract<Block, { type: 'for' }>).children.length, 2);

  // Outdent print (id=4) back out
  const outdented = outdentBlock(indented, 4);
  assert.equal(outdented.length, 3);
  assert.equal(outdented[2].id, 4);
});

test('all level sample solutions produce expected outputs', () => {
  for (const problem of PROBLEMS) {
    const state = runToCompletion(problem.sampleSolution());
    assert.equal(state.error, null, `Problem ${problem.id} failed: ${state.error}`);
    assert.equal(
      checkProblemOutput(problem, state.output),
      true,
      `Problem ${problem.id} output mismatch: ${JSON.stringify(state.output)}`
    );
  }
});
