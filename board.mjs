const pegNames = ['A', 'B', 'C', 'D'];
const colors = ['Red', 'Yellow', 'Blue'];

export function blockInfo(id) {
  const colorName = colors[Math.floor(id / 3)];
  const number = id % 3 + 1;
  return { color: colorName.toLowerCase(), name: `${colorName} ${number}`, number };
}

function element(tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

export function renderBoard(container, board, opts = {}) {
  const stand = element('div', 'stand');
  const row = element('div', 'peg-row');
  const labels = element('div', 'peg-labels');
  labels.setAttribute('aria-hidden', 'true');

  function makeEditable(button, peg, level) {
    button.type = 'button';
    button.dataset.peg = peg;
    button.dataset.level = level;
    button.addEventListener('click', () => opts.onPick(peg, level));
  }

  board.forEach((blocks, peg) => {
    const lane = element('div', 'peg-lane');
    lane.setAttribute('role', 'group');
    lane.setAttribute('aria-label', `Peg ${pegNames[peg]}, ${blocks.length} ${blocks.length === 1 ? 'block' : 'blocks'}`);
    const rod = element('div', 'rod');
    rod.setAttribute('aria-hidden', 'true');
    const stack = element('div', 'block-stack');

    blocks.forEach((id, level) => {
      const { color, name, number } = blockInfo(id);
      const tile = element(opts.onPick ? 'button' : 'div', `block ${color}`);
      tile.setAttribute('aria-label', `${name}, peg ${pegNames[peg]}, level ${level + 1} from the bottom`);
      tile.classList.toggle('highlighted', opts.highlight === id);
      if (opts.onPick) {
        makeEditable(tile, peg, level);
        const selected = opts.selected?.peg === peg && opts.selected.level === level;
        tile.classList.toggle('selected', selected);
        tile.setAttribute('aria-pressed', String(selected));
      } else {
        tile.setAttribute('role', 'img');
      }
      const numeral = document.createElement('b');
      numeral.textContent = number;
      const shape = element('span', 'shape');
      shape.setAttribute('aria-hidden', 'true');
      tile.append(numeral, shape);
      stack.append(tile);
    });

    if (opts.onPick && blocks.length < 3) {
      const empty = element('button', 'empty-slot');
      empty.textContent = '+';
      empty.setAttribute('aria-label', `Move the selected block to the top of peg ${pegNames[peg]}`);
      makeEditable(empty, peg, blocks.length);
      stack.append(empty);
    }
    lane.append(rod, stack);
    row.append(lane);
    const label = document.createElement('span');
    label.textContent = pegNames[peg];
    labels.append(label);
  });

  const base = element('div', 'stand-base');
  base.setAttribute('aria-hidden', 'true');
  stand.append(row, base, labels);
  container.replaceChildren(stand);
}

export function setupBoardEditor({ dialog, onSave }) {
  const title = dialog.querySelector('#editor-title');
  const description = dialog.querySelector('#editor-description');
  const stage = dialog.querySelector('#editor-stage');
  const feedback = dialog.querySelector('#editor-feedback');
  feedback.setAttribute('role', 'status');
  let kind, draft, selected;

  function paint(focus) {
    renderBoard(stage, draft, { onPick: pick, selected });
    if (focus) {
      stage.querySelector(`[data-peg="${focus.peg}"][data-level="${focus.level}"]`)?.focus();
    }
  }

  function pick(peg, level) {
    const destination = draft[peg];
    const empty = level === destination.length;
    if (!selected) {
      if (empty) {
        feedback.textContent = 'Select the block you want to move first.';
        return;
      }
      selected = { peg, level };
      feedback.textContent = `${blockInfo(destination[level]).name} selected. Choose another block to swap or a + to move it.`;
      paint(selected);
      return;
    }

    let focus = { peg, level };
    if (peg === selected.peg && level === selected.level) {
      feedback.textContent = 'Selection cleared.';
    } else {
      const source = draft[selected.peg];
      const id = source[selected.level];
      const name = blockInfo(id).name;
      if (empty) {
        source.splice(selected.level, 1);
        destination.push(id);
        focus.level = destination.length - 1;
        feedback.textContent = `${name} moved to the top of peg ${pegNames[peg]}.`;
      } else {
        const other = destination[level];
        source[selected.level] = other;
        destination[level] = id;
        feedback.textContent = `Swapped ${name} and ${blockInfo(other).name}.`;
      }
    }
    selected = null;
    paint(focus);
  }

  function close(event) {
    event.preventDefault();
    dialog.close();
  }
  dialog.querySelector('#editor-cancel').addEventListener('click', close);
  dialog.querySelector('#editor-close').addEventListener('click', close);
  dialog.querySelector('#editor-save').addEventListener('click', event => {
    close(event);
    onSave(kind, draft.map(peg => [...peg]));
  });

  return function openEditor(boardKind, board) {
    kind = boardKind;
    draft = board.map(peg => [...peg]);
    selected = null;
    title.textContent = kind === 'start' ? 'Edit starting board' : 'Edit target board';
    description.textContent = 'Select two blocks to swap them, or select a block and then a + to place it on top of a peg.';
    feedback.textContent = '';
    paint();
    dialog.showModal();
  };
}
