import { solve } from './solver.mjs';

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: solve(data.start, data.goal, data.weights) });
  } catch (error) {
    self.postMessage({ error: error.message || 'The solver could not finish this board.' });
  }
};
