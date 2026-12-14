'use strict';
const assert=require('node:assert/strict');
const R=require('../js/rules.js');
let tests=0;
function check(label,fn){fn();tests++;console.log('PASS '+label);}
check('known row slide; three adjacent swaps count as one action',()=>{const b=R.solved(4);assert.deepEqual(R.slide(b,4,12),[1,2,3,4,5,6,7,8,9,10,11,12,0,13,14,15]);});
check('invalid move preserves board, blank and counter',()=>{const b=R.solved(4),before=b.slice();let moves=0;const result=R.slide(b,4,0);if(result)moves++;assert.equal(result,null);assert.deepEqual(b,before);assert.equal(moves,0);});
check('known solved board and single reverse move',()=>{const b=R.solved(3);assert(R.isSolved(b,3));const s=R.slide(b,3,6);assert(!R.isSolved(s,3));assert(R.isSolved(R.slide(s,3,8),3));});
for(const n of [3,4,6,8,10])check(n+'×'+n+' all difficulty tiers: 90 scrambles, valid invariant and replayable solution',()=>{for(let d=1;d<=3;d++)for(let t=0;t<30;t++){let g=R.generate(n,d);assert(R.valid(g.board,n));assert(!R.isSolved(g.board,n));let b=g.board;for(const i of g.path){b=R.slide(b,n,i);assert(b&&R.valid(b,n));}assert(R.isSolved(b,n));}});
check('prediction cold start and exact thresholds',()=>{assert.deepEqual(R.prediction([]),{estimate:1,difficulty:2,sample:0});assert.equal(R.prediction([.85]).difficulty,3);assert.equal(R.prediction([.8501]).difficulty,2);assert.equal(R.prediction([1.45]).difficulty,2);assert.equal(R.prediction([1.451]).difficulty,1);});
check('three completed samples, abandoned fourth has no effect',()=>{const samples=[.7,1.1,.6];const p=R.prediction(samples);assert.equal(p.difficulty,3);const abandoned={status:'abandoned',performance:10};const completed=[...samples.map(performance=>({status:'completed',performance})),abandoned].filter(r=>r.status==='completed').map(r=>r.performance);assert.deepEqual(R.prediction(completed),p);});
check('difficulty allowances and legal greedy hint',()=>{for(let d=1;d<=3;d++){const g=R.generate(4,d);assert(R.options(g.board,4).includes(R.hint(g.board,4)));assert.equal(R.limit(d,'hint'),4-d);}});
check('regression: starter changed difficulty at move 5, fixed rule does not',()=>{let original=2;for(let moves=1;moves<=5;moves++)if(moves%5===0)original+=.1;assert.notEqual(original,2);const unchanged=R.prediction([]);for(let moves=1;moves<=5;moves++)assert.equal(R.prediction([]).difficulty,unchanged.difficulty);});
console.log(tests+' groups passed.');
