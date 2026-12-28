// Mesure le niveau de chaque robot et vérifie qu'il termine tous les jeux.
const E=require('../../app/engine.js'),V=require('../../app/vision.js'),B=require('../../app/robot.js'),A=require('assert');let sd=11;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
const sides=n=>Array.from({length:n},(_,i)=>({name:'B'+i,players:['B'+i]}));
function play(cfg,lv,max=4000){const ev=[];let S=E.replay(cfg,ev);while(!S.over&&ev.length<max){if(S.turn.over||S.legWin!==null)ev.push({t:'n'});else ev.push({t:'d',...B.lance(S,E,V,lv[S.cur],rnd)});S=E.replay(cfg,ev)}return S}
const m=[];for(let l=1;l<=5;l++){let p=0,d=0,t=0;const N=l<3?60:150;for(let i=0;i<N;i++){const S=play({mode:'x01',start:501,in:'single',out:'double',sides:sides(1)},[l],900);p+=S.sides[0].st[0].pts;d+=S.sides[0].st[0].darts;t+=S.sides[0].st[0].turns}m.push([B.LEVELS[l].t,(p/d*3).toFixed(0),(t/N).toFixed(1)+' tours'])}
console.log(m.map(x=>x.join(' ')).join(' | '));
for(const c of [{mode:'x01',start:301,in:'double',out:'master'},{mode:'cricket',variant:'standard'},{mode:'cricket',variant:'cut'},{mode:'cricket',variant:'noscore'},{mode:'killer',lives:3,zone:'double',self:true,numbers:[5,7]},{mode:'killer',lives:3,zone:'any',self:false,numbers:[5,7]},{mode:'clock',zone:'any',jump:true,bull:true},{mode:'clock',zone:'double'},{mode:'shanghai',rounds:20},{mode:'countup',rounds:8}]){const S=play({...c,sides:sides(2)},[3,3]);A(S.over,JSON.stringify(c))}
let w=0;for(let i=0;i<60;i++)if(play({mode:'x01',start:301,in:'single',out:'double',sides:sides(2)},[2,4]).winners[0]===1)w++;A(w>45,'le plus fort gagne : '+w);
console.log('robot OK, Expert bat Amateur',w,'fois sur 60');
