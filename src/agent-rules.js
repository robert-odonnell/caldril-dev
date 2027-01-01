// The guide offers a short set of instructions for each Caldril compiler level.
const common = [
  'Write strict TypeScript in .ts files. Use ES modules.',
  'Use specific types. If the type of an input is unknown, declare it as unknown. Check its type before you use it.',
  'Compare values with === or !==. To list the keys of an object, use for...of with Object.keys().',
  'Use only the libraries and services this project provides. Check which permissions the host gives the program.',
];

export function agentRules(level) {
  const rules = [...common];
  if (level >= 3) rules.push('Declare variables with const or let. Avoid var, labelled statements and debugger statements.');
  if (level >= 4) {
    rules.push(
      'Use scores[0] ?? 0 if zero makes sense for a missing score. Otherwise, check whether scores.at(0) returns undefined.',
      'Check for null and undefined before using a value. Avoid the non-null assertion operator (!).',
      'Use await to get the result of a promise. Check a value’s type before you use it as a more specific type.'
    );
  } else {
    rules.push('Check that an array item exists before reading it. A missing item can stop the program while it runs.');
  }
  return [
    `Target Caldril level ${level}. Keep this compiler setting when you fix errors.`,
    ...rules.map(rule => '- ' + rule),
    `Run caldril-compile main.ts --level ${level}. Replace main.ts with the path to the program’s entry file. Report any errors.`
  ].join('\n');
}
