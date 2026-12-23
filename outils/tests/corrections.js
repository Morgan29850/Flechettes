const E=require('../../app/engine.js'),A=require('assert');const p=s=>s.split(' ').map(q=>q==='/'?{t:'n'}:q==='0'?{t:'d',n:0,m:0}:{t:'d',n:+q.slice(1),m:{S:1,D:2,T:3}[q[0]]});const sd=n=>Array.from({length:n},(_,i)=>({name:'P'+i,players:['P'+i]}));
const x={mode:'x01',start:301,in:'single',out:'double',legs:2,sets:1,sides:sd(2)};
let ev=p('S20 S20 S20 / S5 S5 S5 / S1'),r=E.amend(x,ev,0,{n:20,m:3}),s=E.replay(x,r.ev);A(r.lost===0&&s.sides[0].score===200&&s.sides[1].score===286);
ev=p('S20 / S5');s=E.replay(x,ev);r=E.amend(x,ev,s.log[0].at,{n:19,m:3},1);s=E.replay(x,r.ev);A.equal(s.sides[0].score,224);A.equal(r.lost,0);A.equal(s.log[0].darts.length,3);
ev=p('T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / S20 0 0 / S5 S5');r=E.amend(x,ev,12+4,{n:20,m:2});s=E.replay(x,r.ev);console.log(r.lost,s.sides.map(q=>q.legs),s.cur,s.legNo,r.ev.length);A(r.lost===2&&s.sides[0].legs===1&&s.legNo===2);
const y={...x,legs:1};r=E.amend(y,ev,16,{n:20,m:2});s=E.replay(y,r.ev);console.log(r.lost,s.over,r.ev.length);A(s.over&&r.lost===4);
const k={mode:'killer',lives:1,zone:'double',self:true,numbers:[5,7,9],sides:sd(3)};ev=p('D5 0 0 / D7 0 0 / D9');r=E.amend(k,ev,1,{n:7,m:2});s=E.replay(k,r.ev);A(s.cur===2&&r.lost===4);console.log('correction OK')
{let ev=p('T20 T20 T20 / 0 0 0 / T20 S1 S20 / 0 0 0 / D20');let r=E.amend({...x,legs:1},ev,16,{n:20,m:1}),s=E.replay({...x,legs:1},r.ev);A(!s.over&&r.lost===0&&r.ev.length===17&&s.sides[0].score===20);
const c={mode:'cricket',variant:'standard',legs:1,sets:1,sides:sd(2)};s=E.replay(c,p('T20 S5 S19 / 0 0 0 / S20'));A(s.sides[0].st[0].hits===2&&s.turn.hits===1);
const u={mode:'countup',rounds:1,sides:sd(1)};ev=p('S20 /');s=E.replay(u,ev);A(s.over&&s.turn.darts[1].i===-1);r=E.amend(u,ev,ev.length-1,{n:19,m:1},0);s=E.replay(u,r.ev);A(s.over&&s.sides[0].score===39);console.log('fin de partie OK')}
