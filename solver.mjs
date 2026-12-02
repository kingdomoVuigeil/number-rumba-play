// Each state is the stack heights, the positions of five of the blocks in
// left-to-right reading order, and the two groups' internal permutations.
// The resulting index covers the 20 * 9! legal boards without collisions.
const FIVE_ORDERS = 120;
const FOUR_ORDERS = 24;
const ORDERS = FIVE_ORDERS * FOUR_ORDERS;
const UNKNOWN = 0xffffffff;

function checkBoard(board) {
  if (!Array.isArray(board) || board.length !== 4) {
    throw new Error("A board needs four rods.");
  }
  const seen = new Set();
  for (const rod of board) {
    if (!Array.isArray(rod) || rod.length > 3) {
      throw new Error("Each rod can hold up to three blocks.");
    }
    for (const block of rod) {
      if (!Number.isInteger(block) || block < 0 || block > 8 || seen.has(block)) {
        throw new Error("Use each of the nine numbered color blocks exactly once.");
      }
      seen.add(block);
    }
  }
  if (seen.size !== 9) throw new Error("The board needs all nine blocks.");
}

function hundredths(weights) {
  if (!Array.isArray(weights) || weights.length !== 3) {
    throw new Error("Enter a weight for each of the three distances.");
  }
  return Array.from(weights, weight => {
    const scaled = Math.round(weight * 100);
    if (!Number.isFinite(weight) || weight <= 0 || weight > 100 || weight !== scaled / 100) {
      throw new Error("Weights must be between 0.01 and 100 with at most two decimal places.");
    }
    return scaled;
  });
}

function transfer(array, source, destination) {
  const result = array.slice();
  const [item] = result.splice(source, 1);
  result.splice(destination, 0, item);
  return result;
}

function permutationTable(size) {
  const orders = [];
  function visit(prefix, remaining) {
    if (!remaining.length) orders.push(prefix);
    for (let i = 0; i < remaining.length; ++i) {
      visit([...prefix, remaining[i]], remaining.filter((_, j) => i !== j));
    }
  }
  visit([], Array.from({length: size}, (_, i) => i));
  const ranks = new Map(orders.map((order, i) => [order.join(""), i]));
  const moves = new Uint8Array(size * size * orders.length);
  for (let from = 0; from < size; ++from) {
    for (let to = 0; to < size; ++to) {
      const offset = (from * size + to) * orders.length;
      for (let i = 0; i < orders.length; ++i) {
        moves[offset + i] = ranks.get(transfer(orders[i], from, to).join(""));
      }
    }
  }
  return {ranks, moves};
}

function makeGraph() {
  const five = permutationTable(5);
  const four = permutationTable(4);
  const shapes = [];
  for (let a = 0; a <= 3; ++a) {
    for (let b = 0; b <= 3; ++b) {
      for (let c = 0; c <= 3; ++c) {
        const d = 9 - a - b - c;
        if (d >= 0 && d <= 3) shapes.push([a, b, c, d]);
      }
    }
  }
  const shapeRanks = new Map(shapes.map((shape, i) => [shape.join(""), i]));
  const masks = [];
  for (let bits = 0; bits < 512; ++bits) {
    const mask = bits.toString(2).padStart(9, "0");
    if (mask.split("1").length === 6) masks.push(mask);
  }
  const maskRanks = new Map(masks.map((mask, i) => [mask, i]));
  const offsets = [], targets = [], fiveOps = [], fourOps = [];
  const group = [], span = [], sources = [], destinations = [];
  for (const heights of shapes) {
    const ends = heights.map((_, i) => heights.slice(0, i + 1).reduce((a, b) => a + b, 0));
    for (const mask of masks) {
      offsets.push(targets.length);
      for (let from = 0; from < 4; ++from) {
        if (heights[from] === 0) continue;
        for (let to = 0; to < 4; ++to) {
          if (to === from || heights[to] === 3) continue;
          const cut = ends[from] - 1;
          const insert = ends[to] - Number(from < to);
          const after = transfer(mask.split(""), cut, insert).join("");
          const bit = mask[cut];
          const oldPos = mask.slice(0, cut).split(bit).length - 1;
          const newPos = after.slice(0, insert).split(bit).length - 1;
          const newShape = heights.slice();
          --newShape[from];
          ++newShape[to];
          targets.push(shapeRanks.get(newShape.join("")) * masks.length + maskRanks.get(after));
          fiveOps.push(bit === "1" ? (oldPos * 5 + newPos) * FIVE_ORDERS : 0);
          fourOps.push(bit === "0" ? (oldPos * 4 + newPos) * FOUR_ORDERS : 0);
          group.push(Number(bit));
          span.push(Math.abs(from - to) - 1);
          sources.push(from);
          destinations.push(to);
        }
      }
    }
  }
  offsets.push(targets.length);
  return {
    five, four, shapeRanks, maskRanks, offsets: Uint16Array.from(offsets),
    targets: Uint16Array.from(targets), fiveOps: Uint16Array.from(fiveOps),
    fourOps: Uint16Array.from(fourOps), group: Uint8Array.from(group),
    span: Uint8Array.from(span), sources: Uint8Array.from(sources),
    destinations: Uint8Array.from(destinations), layouts: shapes.length * masks.length,
  };
}

function boardParts(board, labels, graph) {
  const order = board.flat().map(block => labels[block]);
  const mask = order.map(label => Number(label < 5)).join("");
  const layout = graph.shapeRanks.get(board.map(rod => rod.length).join("")) * graph.maskRanks.size
    + graph.maskRanks.get(mask);
  const five = graph.five.ranks.get(order.filter(n => n < 5).join(""));
  const four = graph.four.ranks.get(order.filter(n => n >= 5).map(n => n - 5).join(""));
  return {layout, five, four, id: layout * ORDERS + five * FOUR_ORDERS + four};
}

// Dijkstra on a projection that tracks every occupied slot but makes one
// group's pieces interchangeable and free to move. Each real edge pays in
// exactly one projection, so the sum of the two distances is a consistent
// lower bound for A*. Edges of a fixed cost enter their FIFO in cost order.
function patternDistances(goal, weights, graph, isFive) {
  const count = isFive ? FIVE_ORDERS : FOUR_ORDERS;
  const ops = isFive ? graph.fiveOps : graph.fourOps;
  const moves = isFive ? graph.five.moves : graph.four.moves;
  const root = goal.layout * count + (isFive ? goal.five : goal.four);
  const distances = new Uint32Array(graph.layouts * count).fill(UNKNOWN);
  const prices = [...new Set([0, ...weights])];
  const queues = prices.map(() => ({ids: [], costs: [], head: 0}));
  const queueBySpan = weights.map(weight => prices.indexOf(weight));
  distances[root] = 0;
  queues[0].ids.push(root);
  queues[0].costs.push(0);
  for (;;) {
    let active;
    let best = Infinity;
    for (const queue of queues) {
      const cost = queue.costs[queue.head];
      if (cost < best) {
        active = queue;
        best = cost;
      }
    }
    if (!active) return distances;
    const id = active.ids[active.head++];
    if (active.head >= 8192 && active.head * 2 >= active.ids.length) {
      active.ids = active.ids.slice(active.head);
      active.costs = active.costs.slice(active.head);
      active.head = 0;
    }
    if (best !== distances[id]) continue;
    const layout = Math.floor(id / count);
    const order = id % count;
    for (let e = graph.offsets[layout]; e < graph.offsets[layout + 1]; ++e) {
      const next = graph.targets[e] * count + moves[ops[e] + order];
      const queueIndex = graph.group[e] === Number(isFive) ? queueBySpan[graph.span[e]] : 0;
      const cost = best + prices[queueIndex];
      if (cost >= distances[next]) continue;
      distances[next] = cost;
      queues[queueIndex].ids.push(next);
      queues[queueIndex].costs.push(cost);
    }
  }
}

// Min-heap by estimated total cost. On ties, expand the deeper path first.
class Frontier {
  ids = [];
  priorities = [];

  push(id, priority) {
    let i = this.ids.length;
    while (i > 0) {
      const parent = (i - 1) >>> 1;
      if (this.priorities[parent] <= priority) break;
      this.ids[i] = this.ids[parent];
      this.priorities[i] = this.priorities[parent];
      i = parent;
    }
    this.ids[i] = id;
    this.priorities[i] = priority;
  }

  pop() {
    const root = this.ids[0];
    const last = this.ids.pop();
    const priority = this.priorities.pop();
    const length = this.ids.length;
    if (!length) return root;
    let i = 0;
    while (2 * i + 1 < length) {
      let child = 2 * i + 1;
      if (child + 1 < length && this.priorities[child + 1] < this.priorities[child]) ++child;
      if (this.priorities[child] >= priority) break;
      this.ids[i] = this.ids[child];
      this.priorities[i] = this.priorities[child];
      i = child;
    }
    this.ids[i] = last;
    this.priorities[i] = priority;
    return root;
  }
}

function trace(start, goalId, scores, graph, weights) {
  const moves = [];
  let id = goalId;
  while (scores[id] > 0) {
    const layout = Math.floor(id / ORDERS);
    const five = Math.floor(id / FOUR_ORDERS) % FIVE_ORDERS;
    const four = id % FOUR_ORDERS;
    let found = false;
    for (let e = graph.offsets[layout]; e < graph.offsets[layout + 1]; ++e) {
      const next = graph.targets[e] * ORDERS
        + graph.five.moves[graph.fiveOps[e] + five] * FOUR_ORDERS
        + graph.four.moves[graph.fourOps[e] + four];
      if (scores[next] + weights[graph.span[e]] === scores[id]) {
        moves.push({from: graph.destinations[e], to: graph.sources[e]});
        id = next;
        found = true;
        break;
      }
    }
    if (!found) throw new Error("Could not reconstruct the solution.");
  }
  moves.reverse();
  const board = start.map(rod => [...rod]);
  for (const move of moves) {
    move.block = board[move.from].pop();
    board[move.to].push(move.block);
  }
  return moves;
}

let graph;
let lastPatterns;

/**
 * Find a minimum-cost legal route between two four-rod boards. A board lists
 * block IDs (0..8) on each rod from bottom to top. One positive weight is
 * supplied per horizontal span (1, 2, 3 rods); equal weights minimize steps.
 * The inputs are left intact. Moves use zero-based rod and block indices.
 */
export function solve(start, goal, weights = [1, 1, 1]) {
  checkBoard(start);
  checkBoard(goal);
  const prices = hundredths(weights);
  if (start.every((rod, i) => rod.join("") === goal[i].join(""))) {
    return {moves: [], cost: 0};
  }
  graph ??= makeGraph();
  const labels = [];
  goal.flat().forEach((block, i) => { labels[block] = i; });
  const source = boardParts(start, labels, graph);
  const target = boardParts(goal, labels, graph);
  const cacheKey = [target.id, ...prices].join(",");
  if (lastPatterns?.key !== cacheKey) {
    lastPatterns = {
      key: cacheKey,
      five: patternDistances(target, prices, graph, true),
      four: patternDistances(target, prices, graph, false),
    };
  }
  const {five: h5, four: h4} = lastPatterns;
  const scores = new Uint32Array(graph.layouts * ORDERS).fill(UNKNOWN);
  const frontier = new Frontier();
  // The projections have 362,880 states in total and each edge costs at
  // most 10,000 hundredths. Thus this tie-break is strictly less than one.
  const priority = (g, h) => g + h + h / (UNKNOWN + 1);
  scores[source.id] = 0;
  const firstH = h5[source.layout * FIVE_ORDERS + source.five]
    + h4[source.layout * FOUR_ORDERS + source.four];
  frontier.push(source.id, priority(0, firstH));
  while (frontier.ids.length) {
    const queued = frontier.priorities[0];
    const id = frontier.pop();
    const cost = scores[id];
    const layout = Math.floor(id / ORDERS);
    const five = Math.floor(id / FOUR_ORDERS) % FIVE_ORDERS;
    const four = id % FOUR_ORDERS;
    const remaining = h5[layout * FIVE_ORDERS + five] + h4[layout * FOUR_ORDERS + four];
    if (queued !== priority(cost, remaining)) continue;
    if (id === target.id) {
      return {moves: trace(start, id, scores, graph, prices), cost: cost / 100};
    }
    for (let e = graph.offsets[layout]; e < graph.offsets[layout + 1]; ++e) {
      const nextLayout = graph.targets[e];
      const nextFive = nextLayout * FIVE_ORDERS + graph.five.moves[graph.fiveOps[e] + five];
      const nextFour = graph.four.moves[graph.fourOps[e] + four];
      const next = nextFive * FOUR_ORDERS + nextFour;
      const candidate = cost + prices[graph.span[e]];
      if (candidate >= scores[next]) continue;
      scores[next] = candidate;
      const estimate = h5[nextFive] + h4[nextLayout * FOUR_ORDERS + nextFour];
      frontier.push(next, priority(candidate, estimate));
    }
  }
  throw new Error("Could not find a legal route between the boards.");
}
