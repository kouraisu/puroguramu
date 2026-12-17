export type Value = number | string | boolean | Array<number | string | boolean>;

export type BlockType = 'assign' | 'print' | 'for' | 'while' | 'if' | 'array';

export type ArrayOperation = 'create' | 'set' | 'get' | 'display';

export interface AssignBlock {
  id: number;
  type: 'assign';
  variable: string;
  expression: string;
}

export interface PrintBlock {
  id: number;
  type: 'print';
  expression: string;
}

export interface ForBlock {
  id: number;
  type: 'for';
  variable: string;
  start: string;
  end: string;
  step: string;
  children: Block[];
}

export interface WhileBlock {
  id: number;
  type: 'while';
  condition: string;
  children: Block[];
}

export interface ElseIfBranch {
  id: number;
  condition: string;
  children: Block[];
}

export interface IfBlock {
  id: number;
  type: 'if';
  condition: string;
  children: Block[];
  elseIfBranches: ElseIfBranch[];
  elseChildren: Block[];
}

export interface ArrayBlock {
  id: number;
  type: 'array';
  operation: ArrayOperation;
  variable: string;
  values: string;
  index: string;
  expression: string;
  resultVariable: string;
}

export type Block =
  | AssignBlock
  | PrintBlock
  | ForBlock
  | WhileBlock
  | IfBlock
  | ArrayBlock;

export type BranchTarget =
  | { kind: 'children' }
  | { kind: 'elseChildren' }
  | { kind: 'elseIf'; branchId: number };

export interface HistoryEntry {
  stepNumber: number;
  blockId: number;
  process: string;
  change: string;
  kind: 'assign' | 'print' | 'if' | 'for' | 'while' | 'array' | 'error';
}

export interface TraceRow {
  stepNumber: number;
  blockId: number;
  summary: string;
  variables: Record<string, Value>;
}

export type ExecutionFrame =
  | {
      kind: 'seq';
      blocks: Block[];
      index: number;
    }
  | {
      kind: 'for';
      block: ForBlock;
      initialized: boolean;
      currentValue: number;
      endValue: number;
      stepValue: number;
    }
  | {
      kind: 'while';
      block: WhileBlock;
    };

export interface RuntimeState {
  variables: Record<string, Value>;
  variableOrder: string[];
  output: Value[];
  history: HistoryEntry[];
  traceRows: TraceRow[];
  frames: ExecutionFrame[];
  stepCount: number;
  finished: boolean;
  error: string | null;
  currentBlockId: number | null;
  currentBranch: string | null;
  lastExplanation: string;
}

export interface CodeLine {
  lineNumber: number;
  blockId: number;
  branchKey: string;
  indent: number;
  text: string;
}

export interface ConditionValidation {
  valid: boolean;
  errorMessage: string | null;
  isAssignmentMistake: boolean;
}

export interface Problem {
  id: number;
  levelLabel: string;
  title: string;
  description: string;
  hint: string;
  answerSummary: string[];
  expectedOutput: string[];
  starterProgram?: () => Block[];
  sampleSolution: () => Block[];
}

export interface FillBlankSlot {
  key: string; // e.g. "ア", "イ"
  label: string;
  choices: string[];
  correctChoiceIndex: number;
  explanation: string;
}

export interface FillBlankProblem {
  id: number;
  title: string;
  levelTag: string;
  statement: string;
  codeTemplateLines: string[]; // lines containing 【ア】 etc.
  blanks: FillBlankSlot[];
  buildBlocksWithChoices: (selectedTexts: Record<string, string>) => Block[];
}
