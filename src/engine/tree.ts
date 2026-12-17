import type { Block, BlockType, BranchTarget, ElseIfBranch } from './types';

export function createBlock(type: BlockType, id: number): Block {
  switch (type) {
    case 'assign':
      return {
        id,
        type: 'assign',
        variable: 'x',
        expression: '0',
      };
    case 'print':
      return {
        id,
        type: 'print',
        expression: 'x',
      };
    case 'for':
      return {
        id,
        type: 'for',
        variable: 'i',
        start: '1',
        end: '5',
        step: '1',
        children: [],
      };
    case 'while':
      return {
        id,
        type: 'while',
        condition: 'x < 5',
        children: [],
      };
    case 'if':
      return {
        id,
        type: 'if',
        condition: 'x == 0',
        children: [],
        elseIfBranches: [],
        elseChildren: [],
      };
    case 'array':
      return {
        id,
        type: 'array',
        operation: 'create',
        variable: '配列A',
        values: '10, 20, 30',
        index: '0',
        expression: '99',
        resultVariable: '取り出した値',
      };
  }
}

export function getMaxBlockId(blocks: Block[]): number {
  let max = 0;
  for (const b of blocks) {
    if (b.id > max) max = b.id;
    if (b.type === 'for' || b.type === 'while') {
      max = Math.max(max, getMaxBlockId(b.children));
    } else if (b.type === 'if') {
      max = Math.max(max, getMaxBlockId(b.children), getMaxBlockId(b.elseChildren));
      for (const branch of b.elseIfBranches ?? []) {
        if (branch.id > max) max = branch.id;
        max = Math.max(max, getMaxBlockId(branch.children));
      }
    }
  }
  return max;
}

export function findBlock(blocks: Block[], id: number): Block | null {
  for (const b of blocks) {
    if (b.id === id) return b;
    if (b.type === 'for' || b.type === 'while') {
      const found = findBlock(b.children, id);
      if (found) return found;
    } else if (b.type === 'if') {
      const inMain = findBlock(b.children, id);
      if (inMain) return inMain;
      for (const branch of b.elseIfBranches ?? []) {
        const inBranch = findBlock(branch.children, id);
        if (inBranch) return inBranch;
      }
      const inElse = findBlock(b.elseChildren, id);
      if (inElse) return inElse;
    }
  }
  return null;
}

export function isDescendant(blocks: Block[], ancestorId: number, targetId: number): boolean {
  if (ancestorId === targetId) return true;
  const ancestor = findBlock(blocks, ancestorId);
  if (!ancestor) return false;
  if (ancestor.type === 'for' || ancestor.type === 'while') {
    return findBlock(ancestor.children, targetId) !== null;
  }
  if (ancestor.type === 'if') {
    if (findBlock(ancestor.children, targetId) !== null) return true;
    for (const branch of ancestor.elseIfBranches ?? []) {
      if (findBlock(branch.children, targetId) !== null) return true;
    }
    return findBlock(ancestor.elseChildren, targetId) !== null;
  }
  return false;
}

export function cloneBlockWithNewIds(block: Block, allocateId: () => number): Block {
  const newId = allocateId();
  if (block.type === 'for' || block.type === 'while') {
    return {
      ...block,
      id: newId,
      children: block.children.map(c => cloneBlockWithNewIds(c, allocateId)),
    };
  }
  if (block.type === 'if') {
    return {
      ...block,
      id: newId,
      children: block.children.map(c => cloneBlockWithNewIds(c, allocateId)),
      elseIfBranches: (block.elseIfBranches ?? []).map(br => ({
        ...br,
        id: allocateId(),
        children: br.children.map(c => cloneBlockWithNewIds(c, allocateId)),
      })),
      elseChildren: block.elseChildren.map(c => cloneBlockWithNewIds(c, allocateId)),
    };
  }
  return { ...block, id: newId };
}

function removeFromTree(
  blocks: Block[],
  id: number
): { next: Block[]; removed: Block | null } {
  let removed: Block | null = null;
  const next: Block[] = [];

  for (const b of blocks) {
    if (b.id === id) {
      removed = b;
      continue;
    }
    if (b.type === 'for' || b.type === 'while') {
      const res = removeFromTree(b.children, id);
      if (res.removed) removed = res.removed;
      next.push({ ...b, children: res.next });
    } else if (b.type === 'if') {
      const resMain = removeFromTree(b.children, id);
      if (resMain.removed) removed = resMain.removed;

      const nextElseIf: ElseIfBranch[] = (b.elseIfBranches ?? []).map(br => {
        const resBr = removeFromTree(br.children, id);
        if (resBr.removed) removed = resBr.removed;
        return { ...br, children: resBr.next };
      });

      const resElse = removeFromTree(b.elseChildren, id);
      if (resElse.removed) removed = resElse.removed;

      next.push({
        ...b,
        children: resMain.next,
        elseIfBranches: nextElseIf,
        elseChildren: resElse.next,
      });
    } else {
      next.push(b);
    }
  }

  return { next, removed };
}

export function deleteBlock(blocks: Block[], id: number): Block[] {
  return removeFromTree(blocks, id).next;
}

export function updateBlock(
  blocks: Block[],
  id: number,
  updater: (block: Block) => Block
): Block[] {
  return blocks.map(b => {
    if (b.id === id) {
      return updater(b);
    }
    if (b.type === 'for' || b.type === 'while') {
      return { ...b, children: updateBlock(b.children, id, updater) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: updateBlock(b.children, id, updater),
        elseIfBranches: (b.elseIfBranches ?? []).map(br => ({
          ...br,
          children: updateBlock(br.children, id, updater),
        })),
        elseChildren: updateBlock(b.elseChildren, id, updater),
      };
    }
    return b;
  });
}

export function insertBlock(
  blocks: Block[],
  newBlock: Block,
  parentId: number | null,
  target: BranchTarget = { kind: 'children' },
  index?: number
): Block[] {
  if (parentId === null) {
    const copy = [...blocks];
    const insertAt = index === undefined ? copy.length : Math.max(0, Math.min(index, copy.length));
    copy.splice(insertAt, 0, newBlock);
    return copy;
  }

  return blocks.map(b => {
    if (b.id === parentId) {
      if (b.type === 'for' || b.type === 'while') {
        const copy = [...b.children];
        const insertAt = index === undefined ? copy.length : Math.max(0, Math.min(index, copy.length));
        copy.splice(insertAt, 0, newBlock);
        return { ...b, children: copy };
      }
      if (b.type === 'if') {
        if (target.kind === 'elseChildren') {
          const list = [...b.elseChildren];
          const insertAt = index === undefined ? list.length : Math.max(0, Math.min(index, list.length));
          list.splice(insertAt, 0, newBlock);
          return { ...b, elseChildren: list };
        }
        if (target.kind === 'elseIf') {
          return {
            ...b,
            elseIfBranches: (b.elseIfBranches ?? []).map(br => {
              if (br.id !== target.branchId) return br;
              const list = [...br.children];
              const insertAt =
                index === undefined ? list.length : Math.max(0, Math.min(index, list.length));
              list.splice(insertAt, 0, newBlock);
              return { ...br, children: list };
            }),
          };
        }
        const list = [...b.children];
        const insertAt = index === undefined ? list.length : Math.max(0, Math.min(index, list.length));
        list.splice(insertAt, 0, newBlock);
        return { ...b, children: list };
      }
    }
    if (b.type === 'for' || b.type === 'while') {
      return { ...b, children: insertBlock(b.children, newBlock, parentId, target, index) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: insertBlock(b.children, newBlock, parentId, target, index),
        elseIfBranches: (b.elseIfBranches ?? []).map(br => ({
          ...br,
          children: insertBlock(br.children, newBlock, parentId, target, index),
        })),
        elseChildren: insertBlock(b.elseChildren, newBlock, parentId, target, index),
      };
    }
    return b;
  });
}

export function moveBlockToContainer(
  blocks: Block[],
  draggedId: number,
  targetParentId: number | null,
  target: BranchTarget = { kind: 'children' },
  targetIndex?: number
): Block[] {
  if (targetParentId !== null && isDescendant(blocks, draggedId, targetParentId)) {
    return blocks;
  }

  const { next, removed } = removeFromTree(blocks, draggedId);
  if (!removed) return blocks;
  return insertBlock(next, removed, targetParentId, target, targetIndex);
}

export function moveBlockRelative(
  blocks: Block[],
  id: number,
  direction: -1 | 1
): Block[] {
  const idx = blocks.findIndex(b => b.id === id);
  if (idx !== -1) {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= blocks.length) return blocks;
    const copy = [...blocks];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    return copy;
  }

  return blocks.map(b => {
    if (b.type === 'for' || b.type === 'while') {
      return { ...b, children: moveBlockRelative(b.children, id, direction) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: moveBlockRelative(b.children, id, direction),
        elseIfBranches: (b.elseIfBranches ?? []).map(br => ({
          ...br,
          children: moveBlockRelative(br.children, id, direction),
        })),
        elseChildren: moveBlockRelative(b.elseChildren, id, direction),
      };
    }
    return b;
  });
}

export function indentBlockIntoPrevious(blocks: Block[], id: number): Block[] {
  const idx = blocks.findIndex(b => b.id === id);
  if (idx > 0) {
    const prev = blocks[idx - 1];
    if (prev.type === 'for' || prev.type === 'while' || prev.type === 'if') {
      const target = blocks[idx];
      const copy = [...blocks];
      copy.splice(idx, 1);
      copy[idx - 1] = {
        ...prev,
        children: [...prev.children, target],
      };
      return copy;
    }
    return blocks;
  }

  return blocks.map(b => {
    if (b.type === 'for' || b.type === 'while') {
      return { ...b, children: indentBlockIntoPrevious(b.children, id) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: indentBlockIntoPrevious(b.children, id),
        elseIfBranches: (b.elseIfBranches ?? []).map(br => ({
          ...br,
          children: indentBlockIntoPrevious(br.children, id),
        })),
        elseChildren: indentBlockIntoPrevious(b.elseChildren, id),
      };
    }
    return b;
  });
}

export function outdentBlock(blocks: Block[], id: number): Block[] {
  const result: Block[] = [];

  for (const b of blocks) {
    if (b.type === 'for' || b.type === 'while') {
      const idx = b.children.findIndex(c => c.id === id);
      if (idx !== -1) {
        const target = b.children[idx];
        const nextChildren = [...b.children];
        nextChildren.splice(idx, 1);
        result.push({ ...b, children: nextChildren }, target);
        continue;
      }
      result.push({ ...b, children: outdentBlock(b.children, id) });
    } else if (b.type === 'if') {
      const idxMain = b.children.findIndex(c => c.id === id);
      if (idxMain !== -1) {
        const target = b.children[idxMain];
        const nextChildren = [...b.children];
        nextChildren.splice(idxMain, 1);
        result.push({ ...b, children: nextChildren }, target);
        continue;
      }

      let foundInElseIf: Block | null = null;
      const nextElseIf = (b.elseIfBranches ?? []).map(br => {
        const idxBr = br.children.findIndex(c => c.id === id);
        if (idxBr !== -1) {
          foundInElseIf = br.children[idxBr];
          const copy = [...br.children];
          copy.splice(idxBr, 1);
          return { ...br, children: copy };
        }
        return { ...br, children: outdentBlock(br.children, id) };
      });
      if (foundInElseIf) {
        result.push({ ...b, elseIfBranches: nextElseIf }, foundInElseIf);
        continue;
      }

      const idxElse = b.elseChildren.findIndex(c => c.id === id);
      if (idxElse !== -1) {
        const target = b.elseChildren[idxElse];
        const nextElse = [...b.elseChildren];
        nextElse.splice(idxElse, 1);
        result.push({ ...b, elseChildren: nextElse }, target);
        continue;
      }
      result.push({
        ...b,
        children: outdentBlock(b.children, id),
        elseIfBranches: nextElseIf,
        elseChildren: outdentBlock(b.elseChildren, id),
      });
    } else {
      result.push(b);
    }
  }

  return result;
}

export function duplicateBlockInPlace(
  blocks: Block[],
  id: number,
  allocateId: () => number
): Block[] {
  const idx = blocks.findIndex(b => b.id === id);
  if (idx !== -1) {
    const copy = [...blocks];
    copy.splice(idx + 1, 0, cloneBlockWithNewIds(blocks[idx], allocateId));
    return copy;
  }
  return blocks.map(b => {
    if (b.type === 'for' || b.type === 'while') {
      return { ...b, children: duplicateBlockInPlace(b.children, id, allocateId) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: duplicateBlockInPlace(b.children, id, allocateId),
        elseIfBranches: (b.elseIfBranches ?? []).map(br => ({
          ...br,
          children: duplicateBlockInPlace(br.children, id, allocateId),
        })),
        elseChildren: duplicateBlockInPlace(b.elseChildren, id, allocateId),
      };
    }
    return b;
  });
}

export function normalizeBlocks(blocks: Block[]): Block[] {
  return blocks.map(b => {
    if (b.type === 'for' || b.type === 'while') {
      return { ...b, children: normalizeBlocks(b.children) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: normalizeBlocks(b.children),
        elseIfBranches: (b.elseIfBranches ?? []).map(br => ({
          ...br,
          children: normalizeBlocks(br.children),
        })),
        elseChildren: normalizeBlocks(b.elseChildren ?? []),
      };
    }
    return b;
  });
}
