// La cible, vue de face : positions vérifiées contre une liste écrite à part, dans le sens des aiguilles d'une montre.
const A=require('assert'),V=require('../../app/vision.js'),E=require('../../app/engine.js');
const OFF='20 1 18 4 13 6 10 15 2 17 3 19 7 16 8 11 14 9 12 5'.split(' ').map(Number);A.deepEqual(E.ORDER,OFF);
const p=V.PROFILES.steel,at=(deg,r)=>V.scoreAt(r*Math.sin(deg*Math.PI/180),-r*Math.cos(deg*Math.PI/180),p);let n=0;
OFF.forEach((v,i)=>{for(const o of [-8.5,0,8.5])for(const [r,m] of [[50,1],[100,3],[103,3],[107,3],[135,1],[163,2],[169.5,2]]){A.deepEqual(at(i*18+o,r),{n:v,m});n++}A.equal(at(i*18,172).m,0)});
A.deepEqual(at(0,3),{n:25,m:2});A.deepEqual(at(0,10),{n:25,m:1});
// repères parlants : haut 20, droite 6, bas 3, gauche 11 ; le 17 est à droite du 3, le 19 à sa gauche
const xy=(x,y)=>V.scoreAt(x,y,p).n;A.equal(xy(0,-135),20);A.equal(xy(135,0),6);A.equal(xy(0,135),3);A.equal(xy(-135,0),11);A.equal(xy(42,128),17);A.equal(xy(-42,128),19);
console.log('cible OK,',n,'points');
