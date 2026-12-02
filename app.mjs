import { blockInfo, renderBoard, setupBoardEditor } from './board.mjs';
import { icon, mountIcons } from './icons.mjs';

const byId = id => document.getElementById(id);
const pegs = ['A', 'B', 'C', 'D'];
const boards = {
  start: [[0, 4, 8], [3, 7, 2], [6, 1, 5], []],
  goal: [[0, 1, 2], [3, 4, 5], [6, 7, 8], []],
};
const form = byId('settings-form');
const content = byId('solution-content');
const badge = byId('result-badge');
const solveButton = byId('solve');
const announcement = byId('announcement');
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const stepLabel = n => `${n} ${n === 1 ? 'move' : 'moves'}`;
let worker = null;
let result = null;
let timer = null;
let position = 0;

function showStart() {
  const move = result?.moves[position - 1];
  const board = result?.frames[position] ?? boards.start;
  renderBoard(byId('start-stage'), board, { highlight: move?.block });
  byId('start-title').textContent = position ? `Board after move ${position}` : 'Starting board';
}

function showMessage(symbol, title, description) {
  badge.hidden = true;
  content.innerHTML = `<div class="empty-result">${icon(symbol)}<h3></h3><p></p></div>`;
  content.querySelector('h3').textContent = title;
  content.querySelector('p').textContent = description;
  announcement.textContent = title + '. ' + description;
}

function stopPlayback() {
  clearInterval(timer);
  timer = null;
  const play = byId('play-moves');
  if (play) {
    const label = position === result?.moves.length ? 'Replay' : 'Play';
    play.innerHTML = icon('play') + `<span>${label}</span>`;
    play.setAttribute('aria-label', label + ' solution');
  }
}

function stopSearch() {
  worker?.terminate();
  worker = null;
  solveButton.innerHTML = icon('route') + '<span>Find solution</span>';
}

function clearResult() {
  stopPlayback();
  stopSearch();
  result = null;
  position = 0;
  showStart();
  showMessage('route', 'Ready to solve', 'Choose Find solution to calculate a path for these boards.');
}

function selectedWeights() {
  if (form.elements.mode.value === 'steps') return [1, 1, 1];
  return ['w1', 'w2', 'w3'].map(id => byId(id).valueAsNumber);
}

function updateMode() {
  const weighted = form.elements.mode.value === 'weighted';
  byId('weights').hidden = !weighted;
  byId('weights').disabled = !weighted;
}

function jumpTo(nextPosition) {
  const { moves } = result;
  position = nextPosition;
  showStart();
  const slider = byId('move-progress');
  if (!slider) return;
  const label = `Move ${position} of ${moves.length}`;
  slider.value = position;
  slider.setAttribute('aria-valuetext', label);
  byId('progress-label').textContent = label;
  byId('previous-move').disabled = position === 0;
  byId('next-move').disabled = position === moves.length;
  for (const row of content.querySelectorAll('.move-row')) {
    const current = Number(row.dataset.step) === position;
    row.classList.toggle('active', current);
    if (current) {
      row.setAttribute('aria-current', 'step');
      const list = row.closest('.moves-list');
      if (list.scrollHeight > list.clientHeight) {
        const bounds = list.getBoundingClientRect();
        const item = row.getBoundingClientRect();
        if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
        if (item.top < bounds.top) list.scrollTop += item.top - bounds.top;
      }
    } else {
      row.removeAttribute('aria-current');
    }
  }
  if (position === moves.length || !timer) stopPlayback();
  const move = moves[position - 1];
  announcement.textContent = move
    ? `${label}. ${blockInfo(move.block).name} from peg ${pegs[move.from]} to peg ${pegs[move.to]}.`
    : 'Showing the starting board.';
}

function play() {
  if (timer) {
    stopPlayback();
    return;
  }
  if (position === result.moves.length) jumpTo(0);
  const button = byId('play-moves');
  button.innerHTML = icon('pause') + '<span>Pause</span>';
  button.setAttribute('aria-label', 'Pause solution');
  timer = setInterval(() => jumpTo(position + 1), 1100);
  jumpTo(position + 1);
}

function showPath(solution, weights, weighted) {
  const frames = [boards.start];
  for (const move of solution.moves) {
    const next = frames.at(-1).map(rod => rod.slice());
    next[move.to].push(next[move.from].pop());
    frames.push(next);
  }
  result = { ...solution, frames };
  position = 0;
  badge.innerHTML = icon('check') + '<span>Optimal</span>';
  badge.hidden = false;
  const n = result.moves.length;
  const total = weighted ? `<small>Total cost ${numberFormat.format(result.cost)}</small>` : '';
  const summary = `<div class="summary-line"><strong>${n}</strong> ${n === 1 ? 'move' : 'moves'} ${total}</div>`;
  if (!n) {
    content.innerHTML = `<div class="solution-controls">${summary}</div>
      <div class="empty-result">${icon('check')}<h3>Boards already match</h3><p>The starting board is the target arrangement.</p></div>`;
  } else {
    const rows = result.moves.map((move, i) => {
      const { color, name, number } = blockInfo(move.block);
      const cost = numberFormat.format(weights[Math.abs(move.from - move.to) - 1]);
      const costMarkup = weighted ? `<span class="move-cost">Cost ${cost}</span>` : '';
      return `<li><button type="button" class="move-row" data-step="${i + 1}"
        aria-label="Move ${i + 1}, ${name} from peg ${pegs[move.from]} to peg ${pegs[move.to]}${weighted ? ', cost ' + cost : ''}">
        <span class="move-index">${String(i + 1).padStart(2, '0')}</span>
        <span class="mini-block ${color}">${number}</span><span class="move-name">${name}</span>
        <span class="move-direction">${pegs[move.from]} → ${pegs[move.to]}</span>${costMarkup}
      </button></li>`;
    }).join('');
    content.innerHTML = `<div class="solution-controls">${summary}
      <div class="playback">
        <button type="button" class="icon-button" id="previous-move" aria-label="Previous move" title="Previous move">${icon('previous')}</button>
        <button type="button" class="play-button" id="play-moves">${icon('play')}<span>Play</span></button>
        <button type="button" class="icon-button" id="next-move" aria-label="Next move" title="Next move">${icon('next')}</button>
      </div></div>
      <div class="progress-line"><label id="progress-label" for="move-progress"></label>
      <input id="move-progress" aria-label="Solution move" type="range" min="0" max="${n}" value="0" step="1"></div>
      <ol class="moves-list" aria-label="Solution moves">${rows}</ol>`;
    byId('previous-move').onclick = () => { stopPlayback(); jumpTo(position - 1); };
    byId('next-move').onclick = () => { stopPlayback(); jumpTo(position + 1); };
    byId('play-moves').onclick = play;
    byId('move-progress').oninput = event => {
      stopPlayback();
      jumpTo(Number(event.target.value));
    };
    content.querySelector('.moves-list').onclick = event => {
      const row = event.target.closest('.move-row');
      if (row) {
        stopPlayback();
        jumpTo(Number(row.dataset.step));
      }
    };
  }
  jumpTo(0);
  announcement.textContent = `Optimal solution found in ${stepLabel(n)}.`
    + (weighted ? ` Total cost ${numberFormat.format(result.cost)}.` : '');
}

function findSolution() {
  if (worker) {
    clearResult();
    announcement.textContent = 'Search canceled.';
    return;
  }
  if (!form.reportValidity()) return;
  stopPlayback();
  result = null;
  position = 0;
  showStart();
  const weights = selectedWeights();
  const weighted = form.elements.mode.value === 'weighted';
  showMessage('clock', 'Finding the optimal path', 'Searching legal moves between your boards…');
  solveButton.innerHTML = icon('reset') + '<span>Cancel search</span>';
  function failed(message) {
    stopSearch();
    showMessage('route', 'Search interrupted', message);
  }
  try {
    const job = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker = job;
    job.onmessage = ({ data }) => {
      if (worker !== job) return;
      if (data.error) { failed(data.error); return; }
      stopSearch();
      showPath(data.result, weights, weighted);
    };
    job.onerror = () => {
      if (worker === job) failed('Reload the app or choose Find solution to try again.');
    };
    job.postMessage({ ...boards, weights });
  } catch {
    failed('Open the app through its web server, then choose Find solution to try again.');
  }
}

function shuffleStart() {
  const blocks = Array.from({ length: 9 }, (_, i) => i);
  for (let i = blocks.length - 1; i > 0; --i) {
    const j = Math.floor(Math.random() * (i + 1));
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
  }
  const next = [[], [], [], []];
  for (const block of blocks) {
    const withRoom = next.filter(rod => rod.length < 3);
    withRoom[Math.floor(Math.random() * withRoom.length)].push(block);
  }
  boards.start = next;
  clearResult();
  announcement.textContent = 'Starting board shuffled. Choose Find solution to solve it.';
}

mountIcons();
const openEditor = setupBoardEditor({
  dialog: byId('editor'),
  onSave(kind, board) {
    boards[kind] = board;
    clearResult();
    renderBoard(byId('goal-stage'), boards.goal);
  },
});
for (const kind of ['start', 'goal']) {
  byId('edit-' + kind).onclick = () => {
    if (worker) clearResult();
    stopPlayback();
    if (result && position) jumpTo(0);
    openEditor(kind, boards[kind]);
  };
}
byId('manual-open').onclick = () => { stopPlayback(); byId('manual').showModal(); };
byId('manual-close').onclick = () => byId('manual').close();
byId('shuffle').onclick = shuffleStart;
form.oninput = () => { updateMode(); clearResult(); };
form.onsubmit = event => { event.preventDefault(); findSolution(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
updateMode();
renderBoard(byId('goal-stage'), boards.goal);
findSolution();
