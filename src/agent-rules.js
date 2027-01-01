// The guide offers a short set of instructions for each Caldril compiler level.
const common = [
  'Write strict TypeScript in .ts files. Use ES modules.',
  'Give values specific types. For input with an unknown type, declare it as unknown and check its type before using it.',
  'Compare values with === or !==. To list the keys of an object, use for...of with Object.keys().',
  'Use only the libraries and services available in this Caldril project. Check which permissions the host grants.',
];

export function agentRules(level) {
  const rules = [...common];
  if (level >= 3) rules.push('Declare variables with const or let. Avoid var, labelled statements and debugger statements.');
  if (level >= 4) {
    rules.push(
      'Handle missing values before you use them. For example, use scores[0] ?? 0 if zero is the right default. Otherwise check scores.at(0) for undefined.',
      'Check for null and undefined before using a value. Avoid the non-null assertion operator (!).',
      'Await promises and check a value’s type before treating it as a narrower type.'
    );
  } else {
    rules.push('Check that an array item exists before reading it. A missing item can stop the program while it runs.');
  }
  return [
    `Target Caldril level ${level}. Keep this compiler setting when you fix errors.`,
    ...rules.map(rule => '- ' + rule),
    `Run caldril-compile main.ts --level ${level} with the path to the entry file in place of main.ts. Report any errors.`
  ].join('\n');
}
