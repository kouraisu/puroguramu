import type { Block, BlockType, BranchKind } from './types';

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
    case 'if':
      return {
        id,
        type: 'if',
        condition: 'x == 0',
        children: [],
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
    if (b.type === 'for') {
      max = Math.max(max, getMaxBlockId(b.children));
    } else if (b.type === 'if') {
      max = Math.max(max, getMaxBlockId(b.children), getMaxBlockId(b.elseChildren));
    }
  }
  return max;
}

export function findBlock(blocks: Block[], id: number): Block | null {
  for (const b of blocks) {
    if (b.id === id) return b;
    if (b.type === 'for') {
      const found = findBlock(b.children, id);
      if (found) return found;
    } else if (b.type === 'if') {
      const found = findBlock(b.children, id) ?? findBlock(b.elseChildren, id);
      if (found) return found;
    }
  }
  return null;
}

export function isDescendant(blocks: Block[], ancestorId: number, targetId: number): boolean {
  if (ancestorId === targetId) return true;
  const ancestor = findBlock(blocks, ancestorId);
  if (!ancestor) return false;
  if (ancestor.type === 'for') {
    return findBlock(ancestor.children, targetId) !== null;
  }
  if (ancestor.type === 'if') {
    return (
      findBlock(ancestor.children, targetId) !== null ||
      findBlock(ancestor.elseChildren, targetId) !== null
    );
  }
  return false;
}

export function cloneBlockWithNewIds(block: Block, allocateId: () => number): Block {
  const newId = allocateId();
  if (block.type === 'for') {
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
    if (b.type === 'for') {
      const res = removeFromTree(b.children, id);
      if (res.removed) removed = res.removed;
      next.push({ ...b, children: res.next });
    } else if (b.type === 'if') {
      const resMain = removeFromTree(b.children, id);
      const resElse = removeFromTree(b.elseChildren, id);
      if (resMain.removed) removed = resMain.removed;
      if (resElse.removed) removed = resElse.removed;
      next.push({
        ...b,
        children: resMain.next,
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
    if (b.type === 'for') {
      return { ...b, children: updateBlock(b.children, id, updater) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: updateBlock(b.children, id, updater),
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
  branch: BranchKind = 'children',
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
      if (b.type === 'for') {
        const copy = [...b.children];
        const insertAt = index === undefined ? copy.length : Math.max(0, Math.min(index, copy.length));
        copy.splice(insertAt, 0, newBlock);
        return { ...b, children: copy };
      }
      if (b.type === 'if') {
        const list = branch === 'elseChildren' ? [...b.elseChildren] : [...b.children];
        const insertAt = index === undefined ? list.length : Math.max(0, Math.min(index, list.length));
        list.splice(insertAt, 0, newBlock);
        return branch === 'elseChildren'
          ? { ...b, elseChildren: list }
          : { ...b, children: list };
      }
    }
    if (b.type === 'for') {
      return { ...b, children: insertBlock(b.children, newBlock, parentId, branch, index) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: insertBlock(b.children, newBlock, parentId, branch, index),
        elseChildren: insertBlock(b.elseChildren, newBlock, parentId, branch, index),
      };
    }
    return b;
  });
}

export function moveBlockToContainer(
  blocks: Block[],
  draggedId: number,
  targetParentId: number | null,
  targetBranch: BranchKind = 'children',
  targetIndex?: number
): Block[] {
  if (targetParentId !== null && isDescendant(blocks, draggedId, targetParentId)) {
    return blocks;
  }

  const { next, removed } = removeFromTree(blocks, draggedId);
  if (!removed) return blocks;
  return insertBlock(next, removed, targetParentId, targetBranch, targetIndex);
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
    if (b.type === 'for') {
      return { ...b, children: moveBlockRelative(b.children, id, direction) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: moveBlockRelative(b.children, id, direction),
        elseChildren: moveBlockRelative(b.elseChildren, id, direction),
      };
    }
    return b;
  });
}

/**
 * Moves a block inside the immediately preceding `for` or `if` sibling
 * so mobile/keyboard users don't have to rely on drag-and-drop.
 */
export function indentBlockIntoPrevious(blocks: Block[], id: number): Block[] {
  const idx = blocks.findIndex(b => b.id === id);
  if (idx > 0) {
    const prev = blocks[idx - 1];
    if (prev.type === 'for' || prev.type === 'if') {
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
    if (b.type === 'for') {
      return { ...b, children: indentBlockIntoPrevious(b.children, id) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: indentBlockIntoPrevious(b.children, id),
        elseChildren: indentBlockIntoPrevious(b.elseChildren, id),
      };
    }
    return b;
  });
}

/**
 * Moves a nested block out to its parent's list immediately after the parent.
 */
export function outdentBlock(blocks: Block[], id: number): Block[] {
  const result: Block[] = [];
  let changed = false;

  for (const b of blocks) {
    if (b.type === 'for') {
      const idx = b.children.findIndex(c => c.id === id);
      if (idx !== -1) {
        const target = b.children[idx];
        const nextChildren = [...b.children];
        nextChildren.splice(idx, 1);
        result.push({ ...b, children: nextChildren }, target);
        changed = true;
        continue;
      }
      const nested = outdentBlock(b.children, id);
      result.push({ ...b, children: nested });
    } else if (b.type === 'if') {
      const idxMain = b.children.findIndex(c => c.id === id);
      if (idxMain !== -1) {
        const target = b.children[idxMain];
        const nextChildren = [...b.children];
        nextChildren.splice(idxMain, 1);
        result.push({ ...b, children: nextChildren }, target);
        changed = true;
        continue;
      }
      const idxElse = b.elseChildren.findIndex(c => c.id === id);
      if (idxElse !== -1) {
        const target = b.elseChildren[idxElse];
        const nextElse = [...b.elseChildren];
        nextElse.splice(idxElse, 1);
        result.push({ ...b, elseChildren: nextElse }, target);
        changed = true;
        continue;
      }
      result.push({
        ...b,
        children: outdentBlock(b.children, id),
        elseChildren: outdentBlock(b.elseChildren, id),
      });
    } else {
      result.push(b);
    }
  }

  return changed ? result : result;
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
    if (b.type === 'for') {
      return { ...b, children: duplicateBlockInPlace(b.children, id, allocateId) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        children: duplicateBlockInPlace(b.children, id, allocateId),
        elseChildren: duplicateBlockInPlace(b.elseChildren, id, allocateId),
      };
    }
    return b;
  });
}

export function canIndentBlock(blocks: Block[], id: number): boolean {
  const idx = blocks.findIndex(b => b.id === id);
  if (idx > 0) {
    const prev = blocks[idx - 1];
    return prev.type === 'for' || prev.type === 'if';
  }
  for (const b of blocks) {
    if (b.type === 'for' && canIndentBlock(b.children, id)) return true;
    if (
      b.type === 'if' &&
      (canIndentBlock(b.children, id) || canIndentBlock(b.elseChildren, id))
    ) {
      return true;
    }
  }
  return false;
}
