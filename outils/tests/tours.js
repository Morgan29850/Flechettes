// Limite de tours : fin de manche et départage dans chaque jeu.
const E=require('../../app/engine.js'),A=require('assert');const p=s=>s.split(' ').map(q=>q==='/'?{t:'n'}:q==='0'?{t:'d',n:0,m:0}:{t:'d',n:q.slice(1)==='B'?25:+q.slice(1),m:{S:1,D:2,T:3}[q[0]]});
const sd=n=>Array.from({length:n},(_,i)=>({name:'P'+i,players:['P'+i]})),r=(c,s)=>E.replay({legs:1,sets:1,sides:sd(2),...c},p(s));
const x={mode:'x01',start:301,in:'single',out:'double',rounds:2};
let s=r(x,'S20 / S5 / S20 / 0 0 0');A(s.over&&s.limit);A.deepEqual(s.winners,[0]);
s=r(x,'S20 / S5 / S20 / 0 0');A(!s.over);
s=r(x,'S20 / S20 / 0 0 0 / 0 0 0');A(s.over);A.deepEqual(s.winners,[0,1]);
s=r({...x,rounds:0},'S20 / '.repeat(60).trim());A(!s.over);
s=r({...x,rounds:undefined},'S20 / S5 / S20 / 0 0 0');A(!s.over);
s=r({...x,legs:2},'S20 / S5 / S20 / 0 0 0 /');A(!s.over&&s.sides[0].legs===1&&s.legNo===2&&!s.limit&&s.cur===1);
s=r({...x,legs:2},'S20 / S20 / 0 / 0 0 0');A(!s.over&&s.legWin.length===2);s=r({...x,legs:2},'S20 / S20 / 0 / 0 0 0 /');A(s.legNo===2&&s.sides.every(q=>q.legs===0));
s=r({...x,start:301,rounds:4},'T20 T20 T20 / 0 / T20 S1 S20 / 0 / D20');A(s.over&&!s.limit); // gagner avant la limite
const c={mode:'cricket',variant:'standard',rounds:1};
s=r(c,'T20 S20 0 / T19 T18 T17');A.deepEqual(s.winners,[0]);s=r(c,'T20 0 0 / T19 T18 0');A.deepEqual(s.winners,[1]);
s=r({...c,variant:'cut'},'T20 S20 0 / T19 0 0');A.deepEqual(s.winners,[0]);s=r({...c,variant:'noscore'},'S20 0 0 / S20 S19 0');A.deepEqual(s.winners,[1]);
const k={mode:'killer',lives:2,zone:'double',self:true,numbers:[5,7,9],sides:sd(3),rounds:2};
s=r(k,'D5 D7 D7 / 0 0 0 / 0 0 0 / 0 0 0');A(s.over);A.deepEqual(s.winners,[0,2]);
s=r(k,'D5 D7 0 / 0 0 0 / 0 0 0 / D9 0 0 / 0 0 0 / 0 0 0');A(s.over);A.deepEqual(s.winners,[0]);
s=r({mode:'clock',zone:'any',rounds:1},'S1 S2 0 / S1 0 0');A.deepEqual(s.winners,[0]);
s=r({mode:'shanghai',rounds:2},'S1 0 0 / 0 0 0 / 0 0 0 / S2 0 0');A(s.over&&!s.limit);A.deepEqual(s.winners,[1]);
s=r({mode:'countup',rounds:1,sides:sd(1)},'S1 0 0');A(s.over);
// corriger la dernière fléchette d'une partie finie à la limite
const g={...x,legs:1,sets:1,sides:sd(2)},ev=p('S20 / S5 / S20 / 0 0 0'),f=E.amend(g,ev,ev.length-1,{n:20,m:3});s=E.replay(g,f.ev);A(f.lost===0&&s.over);A.deepEqual(s.winners,[1]);
console.log('tours OK');
{const s=r({mode:'x01',start:301,in:'single',out:'double',rounds:1,ko:true},'S20 0 0 / S20 0 0 /');A(!s.over&&s.legNo===2);console.log('ko OK')}
