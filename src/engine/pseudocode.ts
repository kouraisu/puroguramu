import type { Block, CodeLine } from './types';

/**
 * Converts blocks into official Common Test ("情報Ⅰ") pseudocode lines
 * using `=` for assignment, `==` for comparison, `//` for integer division,
 * `そうでなくもし`, `の間繰り返す`, and colon + indentation.
 */
export function generatePseudocode(blocks: Block[], indent = 0): CodeLine[] {
  const lines: CodeLine[] = [];

  const pushLines = (items: Block[], depth: number) => {
    for (const block of items) {
      if (block.type === 'assign') {
        lines.push({
          lineNumber: lines.length + 1,
          blockId: block.id,
          branchKey: 'main',
          indent: depth,
          text: `${block.variable.trim() || 'x'} = ${block.expression}`,
        });
      } else if (block.type === 'print') {
        lines.push({
          lineNumber: lines.length + 1,
          blockId: block.id,
          branchKey: 'main',
          indent: depth,
          text: `表示する(${block.expression})`,
        });
      } else if (block.type === 'for') {
        const varName = block.variable.trim() || 'i';
        const stepTrimmed = block.step.trim();
        const isNegative = stepTrimmed.startsWith('-');
        const stepAbs = isNegative ? stepTrimmed.slice(1) : stepTrimmed || '1';
        const directionText = isNegative ? 'ずつ減らしながら繰り返す:' : 'ずつ増やしながら繰り返す:';

        lines.push({
          lineNumber: lines.length + 1,
          blockId: block.id,
          branchKey: 'main',
          indent: depth,
          text: `${varName} を ${block.start} から ${block.end} まで ${stepAbs} ${directionText}`,
        });
        if (block.children.length === 0) {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'main',
            indent: depth + 1,
            text: '(処理なし)',
          });
        } else {
          pushLines(block.children, depth + 1);
        }
      } else if (block.type === 'while') {
        lines.push({
          lineNumber: lines.length + 1,
          blockId: block.id,
          branchKey: 'main',
          indent: depth,
          text: `${block.condition} の間繰り返す:`,
        });
        if (block.children.length === 0) {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'main',
            indent: depth + 1,
            text: '(処理なし)',
          });
        } else {
          pushLines(block.children, depth + 1);
        }
      } else if (block.type === 'if') {
        lines.push({
          lineNumber: lines.length + 1,
          blockId: block.id,
          branchKey: 'main',
          indent: depth,
          text: `もし ${block.condition} ならば:`,
        });
        if (block.children.length === 0) {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'main',
            indent: depth + 1,
            text: '(処理なし)',
          });
        } else {
          pushLines(block.children, depth + 1);
        }

        for (const branch of block.elseIfBranches ?? []) {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: `elseIf-${branch.id}`,
            indent: depth,
            text: `そうでなくもし ${branch.condition} ならば:`,
          });
          if (branch.children.length === 0) {
            lines.push({
              lineNumber: lines.length + 1,
              blockId: block.id,
              branchKey: `elseIf-${branch.id}`,
              indent: depth + 1,
              text: '(処理なし)',
            });
          } else {
            pushLines(branch.children, depth + 1);
          }
        }

        if (block.elseChildren.length > 0) {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'else',
            indent: depth,
            text: 'そうでなければ:',
          });
          pushLines(block.elseChildren, depth + 1);
        }
      } else if (block.type === 'array') {
        const name = block.variable.trim() || '配列A';
        if (block.operation === 'create') {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'main',
            indent: depth,
            text: `${name} = [${block.values}]`,
          });
        } else if (block.operation === 'set') {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'main',
            indent: depth,
            text: `${name}[${block.index}] = ${block.expression}`,
          });
        } else if (block.operation === 'get') {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'main',
            indent: depth,
            text: `${block.resultVariable.trim() || '取り出した値'} = ${name}[${block.index}]`,
          });
        } else {
          lines.push({
            lineNumber: lines.length + 1,
            blockId: block.id,
            branchKey: 'main',
            indent: depth,
            text: `表示する(${name}[${block.index}])`,
          });
        }
      }
    }
  };

  pushLines(blocks, indent);
  return lines;
}
