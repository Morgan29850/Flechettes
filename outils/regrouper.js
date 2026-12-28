// Regroupe les fichiers de app/ dans docs/, le dossier mis en ligne par Netlify.
// Usage : cd outils && npm install && npm run regrouper
process.chdir(require('path').join(__dirname, '..'));
const fs=require('fs'),es=require('esbuild');let h=fs.readFileSync('app/index.html','utf8');
const uri=(f,t)=>`data:${t};base64,`+fs.readFileSync('app/'+f).toString('base64');
for(const w of [500,600,700])h=h.replace(`barlow-${w}.woff2`,()=>uri(`barlow-${w}.woff2`,'font/woff2'));
h=h.replace('<link rel="icon" href="icon-180.png">',()=>`<link rel="icon" href="${uri('icon-180.png','image/png')}">`);
h=h.replace(/<style>([\s\S]*?)<\/style>/g,(_,c)=>'<style>\n'+es.transformSync(c,{loader:'css',target:'safari13',charset:'utf8'}).code+'</style>');
const js=['engine.js','vision.js','robot.js','tournoi.js','tournoi-ui.js','app.js'].map(f=>es.transformSync(fs.readFileSync('app/'+f,'utf8'),{target:'safari13',supported:{destructuring:true},charset:'utf8'}).code.replace(/<\/script/g,'<\\/script'));
h=h.replace('<script src="engine.js"></script><script src="vision.js"></script><script src="robot.js"></script><script src="tournoi.js"></script><script src="tournoi-ui.js"></script><script src="app.js"></script>',()=>`<script>addEventListener('load',function(){if(!window.appReady)document.getElementById('msg').textContent="L'application n'a pas démarré : "+(window.appErr||'erreur inconnue')});addEventListener('error',function(e){window.appErr=e.message})</script>`+js.map(j=>`<script>\n${j}</script>`).join('\n'));
fs.rmSync('docs',{recursive:true,force:true});fs.mkdirSync('docs');fs.writeFileSync('docs/index.html',h);
// Même application sans mode « plein écran » : l'icône ouvre Safari, où la caméra marche même sur iOS 17.0
const sf=h.replace(/<meta name="(apple-)?mobile-web-app-capable"[^>]*>/g,'').replace(/<link rel="manifest"[^>]*>/,'').replace(/<meta name="apple-mobile-web-app-status-bar-style"[^>]*>/,'').replace(/(Version \d+)</,'$1 (Safari)<');
if(/web-app-capable|rel="manifest"/.test(sf))throw 'balises restantes';fs.writeFileSync('docs/safari.html',sf);
for(const f of ['icon-180.png','icon-512.png','manifest.webmanifest','barlow-licence.txt'])fs.copyFileSync('app/'+f,'docs/'+f);
fs.writeFileSync('docs/sw.js',fs.readFileSync('app/sw.js','utf8').replace(/F = \[.*?\]/,"F = ['./', 'index.html', 'safari.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png']").replace("caches.open(C).then(c => c.addAll(F))","caches.open(C).then(c => Promise.all(F.map(f => c.add(f).catch(() => {}))))"));
console.log(h.length,'octets',(h.match(/src="(?!data)[^"]*"/g)||[]).join());

fs.writeFileSync('docs/.nojekyll','');
