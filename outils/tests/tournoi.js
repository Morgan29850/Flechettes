// Chaque format, de 2 à 8 équipes, joué jusqu'au bout avec des résultats au hasard.
const X=require('../../app/tournoi.js'),A=require('assert');let sd=5;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
const mk=(n,fmt,o={})=>X.clean({id:'test1',name:'T',teams:Array.from({length:n},(_,i)=>({n:'E'+(i+1),p:[]})),fmt,ar:false,third:true,best:2,legs:2,legsF:3,game:{mode:'x01',start:501,out:'double',rounds:20},ts:1,...o});
const want={direct:n=>n-1+(n>=4?1:0),ligue:n=>n===2?2:n*(n-1)/2,ligue2:n=>n*(n-1)/2+1,ligue4:n=>n*(n-1)/2+4,poules:n=>({6:6,7:9,8:12})[n]+4};let runs=0;
for(let n=2;n<=8;n++)for(const {k} of X.formats(n))for(const o of [{},{third:false},{ar:true},{best:3}])for(let rep=0;rep<25;rep++){
 const T=mk(n,k,o);A.equal(T.fmt,k);let R={},g=0,q=X.resolve(T,R);if(!Object.keys(o).length&&want[k])A.equal(q.total,want[k](n),k+n);
 const ids=new Set(q.M.map(m=>m.id));A.equal(ids.size,q.M.length);
 while(!q.over){const r=q.M.filter(m=>m.state==='ready');A(r.length,`bloqué ${k} ${n}`);const m=r[rnd()*r.length|0];A(m.a!==m.b);let la=rnd()*3|0,lb=rnd()*3|0;if(m.ko&&la===lb)la++;R[m.id]=rnd()<.5?{a:m.a,b:m.b,la,lb,ts:++g}:{a:m.b,b:m.a,la:lb,lb:la,ts:++g};q=X.resolve(T,R);A(g<99)}
 A(q.champ>=1&&q.champ<=n);const all=q.podium.flat();A.equal(new Set(all).size,all.length);A(all.every(z=>z));if(n>=3)A(all.length>=3);runs++;
 // échange entre téléphones : aller-retour exact, fusion stable dans les deux sens
 const u=X.unpack('Voici le tournoi : '+X.pack(T,R)+' ');A.deepEqual(u.T,T);A.equal(X.resolve(u.T,u.R).champ,q.champ);
 const ks=Object.keys(R),h1={},h2={};ks.forEach((z,i)=>(i%2?h1:h2)[z]=R[z]);A.deepEqual(X.resolve(T,X.merge(h1,h2).R).champ,q.champ);A.equal(X.merge(R,h1).n,0);
}
// calendrier : chaque paire une fois, une équipe une seule fois par journée
for(let n=2;n<=8;n++){const d=X.robin(Array.from({length:n},(_,i)=>i),false),s=new Set();d.forEach(j=>{const f=j.flat();A.equal(new Set(f).size,f.length);j.forEach(([a,b])=>s.add(Math.min(a,b)+'-'+Math.max(a,b)))});A.equal(s.size,n*(n-1)/2)}
// tableau de 8 : les têtes de série 1 et 2 ne peuvent se croiser qu'en finale
{const T=mk(8,'direct');let R={},q=X.resolve(T,R);while(!q.over){const m=q.M.find(m=>m.state==='ready');R[m.id]={a:m.a,b:m.b,la:m.a<m.b?1:0,lb:m.a<m.b?0:1,ts:1};q=X.resolve(T,R)}A.deepEqual(q.podium,[[1],[2],[3],[4]]);
// corriger un quart déjà joué : la demi-finale redevient à jouer
const m=q.M[0];R[m.id]={...R[m.id],la:0,lb:1,ts:9};const z=X.resolve(T,R);A(!z.over&&z.M.find(x=>x.id==='k4_1').state==='ready')}
// égalité départagée par la confrontation directe : 2 bat 1, tout le reste identique
{const T=mk(4,'ligue');const r=(a,b,la,lb)=>({a,b,la,lb,ts:1}),q0=X.resolve(T,{}),R={};const sc={'1-2':[0,1],'1-3':[1,0],'1-4':[1,0],'2-3':[0,1],'2-4':[1,0],'3-4':[0,1]};for(const m of q0.M){const [x,y]=[Math.min(m.a,m.b),Math.max(m.a,m.b)],[p,q]=sc[x+'-'+y];R[m.id]=r(x,y,p,q)}const t=X.resolve(T,R).tables.L;A.deepEqual(t.map(z=>z.pts),[4,4,2,2]);A.equal(t[0].id,2);A.equal(t[2].id,4)}
A.equal(X.unpack('FL1.xxxx'),null);A.equal(X.unpack('bonjour'),null);A.equal(X.clean({id:'ok123',teams:[1]}),null);
console.log('tournoi OK,',runs,'tournois joués');
