const E=require('../../app/engine.js'),A=require('assert');
const sd=n=>Array.from({length:n},(_,i)=>({name:'P'+i,players:['P'+i]}));
const p=s=>s.split(' ').map(q=>q==='/'?{t:'n'}:q==='0'?{t:'d',n:0,m:0}:{t:'d',n:q.slice(1)==='B'?25:+q.slice(1),m:{S:1,D:2,T:3}[q[0]]});
const r=(c,s)=>E.replay(c,p(s));
const x={mode:'x01',start:301,in:'single',out:'double',legs:1,sets:1,sides:sd(2)};
let s=r(x,'T20 T20 T20 / 0 0 0 / T20 S1 S20');A.equal(s.sides[0].score,40);
s=r(x,'T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / S20 S20');A(s.turn.bust&&s.sides[0].score===40);
s=r(x,'T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / S20 S19');A(s.turn.bust);
s=r(x,'T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / D20');A(s.over&&s.winners[0]===0);
s=r({...x,out:'single'},'T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / S20 S20');A(s.over);
s=r({...x,out:'master'},'T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / S20 S5 T5');A(s.over);
s=r({...x,in:'double'},'T20 D20 S20');A.equal(s.sides[0].score,241);
s=r({...x,legs:2},'T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / D20 /');A(s.cur===1&&s.sides[0].legs===1&&s.sides[0].score===301);
s=r({...x,sets:2,legs:1},'T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / D20 /');A(!s.over&&s.sides[0].sets===1&&s.sides[0].legs===0);
s=r(x,'S5 /');A(s.cur===1&&s.sides[0].score===296&&s.sides[0].st[0].darts===3);
const c={mode:'cricket',variant:'standard',legs:1,sets:1,sides:sd(3)};
s=r(c,'T20 T20 S20');A.equal(s.sides[0].score,80);
s=r({...c,variant:'cut'},'T20 T20 S20 / T20 0 0 / 0 0 0 / S20');A.deepEqual(s.sides.map(q=>q.score),[0,80,100]);
s=r({...c,variant:'noscore'},'T20 T20');A.equal(s.sides[0].score,0);
s=r(c,'T20 T19 T18 / / / T17 T16 T15 / / / DB SB');A(s.over&&s.winners[0]===0);
s=r(c,'T20 T19 T18 / T20 T19 T17 / / T17 T16 T15 / T17 / / DB SB');A(!s.over); // devant aux points nécessaire
s=r({...c,variant:'cut'},'DB SB T20 / T19 T19 0');A.deepEqual(s.sides.map(q=>q.score),[57,0,57]);
const k={mode:'killer',lives:3,zone:'double',self:true,numbers:[5,7,9],sides:sd(3)};
s=r(k,'D7 D5 D7');A(s.sides[0].killer&&s.sides[1].lives===2);
s=r(k,'D5 D7 D7 / / / D7');A(s.sides[1].lives===0);s=r(k,'D5 D7 D7 / / / D7 0 0 /');A.equal(s.cur,2);
s=r(k,'D5 D7 D7 / / / D7 D9 D9 / / D9');A(s.over&&s.winners[0]===0);
s=r(k,'D5 D5');A.equal(s.sides[0].lives,2);
const h={mode:'clock',zone:'any',jump:false,bull:false,sides:sd(1)};
s=r(h,'S1 D2 S4');A.equal(s.sides[0].pos,2);
s=r({...h,jump:true},'T1 S4');A.equal(s.sides[0].pos,4);
s=r({...h,jump:true},'T1 T4 T7 / T10 T13 T16 / T19');A(!s.over&&s.sides[0].pos===19);s=r({...h,jump:true},'T1 T4 T7 / T10 T13 T16 / T19 S20');A(s.over);
const g={mode:'shanghai',rounds:7,sides:sd(2)};
s=r(g,'S1 D1 T1');A(s.over&&s.shanghai);
s=r(g,'S1 0 0'+' / 0 0 0 /'.repeat(1)+' 0 0 0 /'.repeat(12).slice(0,-2));A(s.over&&s.winners[0]===0,'fin 7 manches');
s=r({mode:'countup',rounds:1,sides:sd(2)},'T20 0 0 / T20 0 0');A(s.over&&s.winners.length===2);
// équipes : alternance
s=r({...x,sides:[{name:'A',players:['a','b']},{name:'B',players:['c']}]},'0 0 0 / 0 0 0 /');A.equal(s.player,'b');
const f=(n,o='double',d=3)=>{const q=E.checkout(n,d,o);return q&&q.map(z=>'SDT'[z.m-1]+z.n).join(' ')};
for(const n of [169,168,166,165,163,162,159])A.equal(f(n),null);
for(let n=2;n<=170;n++){const q=E.checkout(n,3,'double');if(q){A.equal(q.reduce((a,z)=>a+z.v,0),n);A.equal(q.at(-1).m,2)}else A([169,168,166,165,163,162,159].includes(n))}
console.log([170,167,161,141,121,100,81,61,60,41,40,32,3].map(n=>n+': '+f(n)).join('\n'),'\nOK');

// finish proposés : total exact, fin valable, au moins un quand c'est possible
for(let n=2;n<=170;n++)for(const d of[1,2,3])for(const o of['double','single','master']){const c=E.checkouts(n,d,o);A.equal(!!E.checkout(n,d,o),c.length>0);for(const q of c){A.equal(q.reduce((a,z)=>a+z.v,0),n);A(q.length<=d);if(o==='double')A.equal(q[q.length-1].m,2)}}
console.log('finish OK');
