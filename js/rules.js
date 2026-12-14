/* Pure board    operations; mirrored in PHP, which owns saved plays. */
(function(root){
 'use strict';
 const solved=n=>Array.from({length:n*n},(_,i)=>(i+1)%(n*n));
 const options=(b,n)=>{const z=b.indexOf(0);return b.flatMap((v,i)=>v&&(Math.floor(i/n)===Math.floor(z/n)||i%n===z%n)?[i]:[]);};
 const slide=(b,n,i)=>{if(!options(b,n).includes(i))return null;const a=b.slice();let z=a.indexOf(0);const step=Math.floor(z/n)===Math.floor(i/n)?(i>z?1:-1):(i>z?n:-n);while(z!==i){a[z]=a[z+step];z+=step;a[z]=0;}return a;};
 const isSolved=(b,n)=>b.length===n*n&&b.every((v,i)=>v===(i+1)%(n*n));
 const valid=(b,n)=>b.length===n*n&&b.slice().sort((a,c)=>a-c).every((v,i)=>v===i);
 const manhattan=(b,n)=>b.reduce((s,v,i)=>v?s+Math.abs(Math.floor(i/n)-Math.floor((v-1)/n))+Math.abs(i%n-(v-1)%n):s,0);
 const generate=(n,d,random=Math.random)=>{let b=solved(n),previous=-1;const path=[];let k=[3,6,10][d-1]+Math.max(0,n-4);while(k--){const z=b.indexOf(0);const list=options(b,n).filter(i=>i!==previous);b=slide(b,n,list[Math.floor(random()*list.length)]);path.push(z);previous=z;}if(isSolved(b,n)){path.push(b.indexOf(0));b=slide(b,n,options(b,n)[0]);}return {board:b,path:path.reverse(),steps:path.length};};
 const performance=(moves,elapsed,steps)=>Math.round(Math.min(10,.65*moves/Math.max(1,steps)+.35*elapsed/Math.max(1,steps*12))*10000)/10000;
 const prediction=history=>{const h=history.slice(-3);const p=h.length?h.reduce((a,b)=>a+b,0)/h.length:1;return {estimate:Math.round(p*10000)/10000,difficulty:p<=.85?3:p<=1.45?2:1,sample:h.length};};
 const hint=(b,n)=>options(b,n).reduce((best,i)=>best===-1||manhattan(slide(b,n,i),n)<manhattan(slide(b,n,best),n)?i:best,-1);
 const limit=(d,kind)=>kind==='hint'?[3,2,1][d-1]:[2,1,1][d-1];
 const api={solved,options,slide,isSolved,valid,manhattan,generate,performance,prediction,hint,limit};
 if(typeof module!=='undefined')module.exports=api;else root.PuzzleRules=api;
})(typeof window!=='undefined'?window:globalThis);
