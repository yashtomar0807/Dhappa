export function runJavaScript(code, question, signal) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/codeRunner.js', import.meta.url), {
      type: 'module',
    });
    const cleanup = () => {
      clearTimeout(timer);
      worker.terminate();
      signal?.removeEventListener('abort', abort);
    };
    const abort = () => {
      cleanup();
      reject(new Error('Test execution cancelled.'));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Time limit exceeded (2 seconds). Check for an infinite loop.'));
    }, 2000);
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      cleanup();
      if (data.error) reject(new Error(data.error));
      else resolve(data.results);
    };
    worker.onerror = (event) => {
      cleanup();
      reject(new Error(event.message || 'Code execution failed.'));
    };
    worker.postMessage({ code, question });
  });
}
