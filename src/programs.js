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
  prompt:'Change the basket total from 150 to 80. Run the code again. Does the discount still apply?'
};
export const scores = {
  name:'Caldril levels', filename:'scores.ts',
  src:`function firstScore(scores: number[]): number {
  return scores[0] ?? 0;
}

const scores: number[] = [42];
console.log(firstScore(scores));`,
  expected:'42',
  prompt:'Remove ?? 0 from the return line. Compile at Caldril level 4, then try level 3. Compare the results.'
};
export const playground = [discount,...examples,scores];
export const courses = {play:playground, learn:examples, knowledge:lessons};
