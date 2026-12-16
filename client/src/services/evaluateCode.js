// Called only in a short-lived browser Worker, never in the Node API process.
export async function evaluateCode({ code, question }) {
  const resolve = new Function(
    `${code}\n;return typeof ${question.functionName} === 'function' ? ${question.functionName} : null;`,
  );
  const solution = resolve();
  if (!solution) throw new Error(`Define a function named ${question.functionName}.`);
  const results = [];
  for (const [index, test] of question.tests.entries()) {
    try {
      const actual = await solution(...structuredClone(question.arguments[index]));
      const expected = JSON.parse(test.expected);
      const canonical = (value) =>
        question.id === 'two-sum' && Array.isArray(value)
          ? [...value].sort((a, b) => a - b)
          : value;
      const passed = JSON.stringify(canonical(actual)) === JSON.stringify(canonical(expected));
      results.push({
        ...test,
        actual: String(JSON.stringify(actual) ?? actual).slice(0, 500),
        passed,
      });
    } catch (error) {
      results.push({ ...test, actual: error.message, passed: false });
    }
  }
  return results;
}
