import {examples} from './examples.js';
import {lessons} from './knowledge.js';

export const discount = {
  name:'Pricing rule', filename:'discount.ts',
  src:`// A rule supplied by a shop owner
function discount(total: number): number {
  return total >= 100 ? total * 0.1 : 0;
}

const basket = 150;
const saved = discount(basket);
console.log("You saved $" + saved);
console.log("Total $" + (basket - saved));`,
  expected:'You saved $15\nTotal $135',
  prompt:'Change basket from 150 to 80 and run the code again. The shop only gives a discount on orders of $100 or more.'
};
export const scores = {
  name:'Caldril levels', filename:'scores.ts', variant:'With a fallback',
  src:`function firstScore(scores: number[]): number {
  return scores[0] ?? 0;
}

const scores: number[] = [42];
console.log(firstScore(scores));`,
  expected:'42',
  prompt:'Remove ?? 0 and run the code at Caldril level 4. Then try level 3. Which level asks you to handle a missing score?'
};
const directRead = {
  ...scores, variant:'Direct read', maxLevel:3,
  src:scores.src.replace(' ?? 0',''),
  prompt:'Try Caldril level 4. Add ?? 0 after scores[0] to return zero when the first score is missing.'
};
const legacyVar = {
  ...scores, variant:'Using var', maxLevel:2,
  src:scores.src.replace('const scores:', 'var scores:'),
  prompt:'Try Caldril level 3 or 4. Change var to const and run the code again.'
};
export const scoreExamples=[scores,directRead,legacyVar];
export const compilerLevels=[4,3,2];
export function levelsFor(item) {
  return compilerLevels.filter(level=>level<=(item.maxLevel??4));
}
export function levelLabel(item) {
  const accepted=levelsFor(item);
  if(accepted.length===1)return 'Level '+accepted[0]+' only';
  return 'Levels '+accepted.slice(0,-1).join(', ')+' and '+accepted.at(-1);
}
// Existing shared links refer to these positions. Append new variants at the end.
export const playground = [discount,...examples,...scoreExamples];
export const courses = {play:playground, learn:examples, knowledge:lessons};
