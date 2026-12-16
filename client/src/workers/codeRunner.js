import { evaluateCode } from '../services/evaluateCode.js';

self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ results: await evaluateCode(data) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
