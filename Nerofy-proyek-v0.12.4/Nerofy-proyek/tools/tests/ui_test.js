// Uji UI di Chromium dengan bridge Android dan jaringan tiruan. Pakai: npm i playwright && node ui_test.js [native]
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ASSETS=path.join(__dirname,'../../app/src/main/assets');
const native=process.argv.includes('native');const shots=process.env.SHOTS||'';
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/'||p==='/index.html')p='/index.html';const f=path.join(ASSETS,p);
 if(!fs.existsSync(f)){r.writeHead(404);return r.end()}const t=p.endsWith('.js')?'text/javascript':p.endsWith('.jpg')?'image/jpeg':'text/html';r.writeHead(200,{'content-type':t});r.end(fs.readFileSync(f))});
const NAMES=['Sial','Komang','Tak Ingin Usai','Hati-Hati di Jalan','Satu Bulan','Terlintas','Lathi','Mangu','Evakuasi','Bertaut','Nina','Cincin','Rungkad','Sadis'];
const ART=['Mahalini','Raim Laode','Keisya Levronka','Tulus','Bernadya','Bernadya','Weird Genius','Fourtwnty','Hindia','Nadin Amizah','Feast','Hindia','Happy Asmara','Afgan'];
const item=(i,n,a)=>({wrapperType:'track',trackId:1000+i,trackName:n,artistName:a,collectionName:'Album',artworkUrl100:`https://is1-ssl.mzstatic.com/image/thumb/x${i}/100x100bb.jpg`,previewUrl:`https://audio-ssl.itunes.apple.com/p${i}.m4a`,trackViewUrl:`https://music.apple.com/id/song/${i}`});
(async()=>{await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});const pg=await ctx.newPage();
const errs=[],calls=[];pg.on('pageerror',e=>errs.push('pageerror '+e.message));pg.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR/.test(m.text()))errs.push('console '+m.text())});
const colors=['#7b4dff','#e0587d','#2aa5b8','#f4c35a','#5fd3a6','#ff8f6b'];
await pg.route('**/*mzstatic.com/**',r=>{const n=+(r.request().url().match(/x(\d+)/)||[0,0])[1];r.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${colors[n%6]}"/><circle cx="300" cy="300" r="${80+n*6%120}" fill="#fff3"/></svg>`})});
const api=async(url)=>{url=decodeURIComponent(url);calls.push(url);
 if(url.includes('rss.applemarketingtools'))return{feed:{results:Array.from({length:50},(_,i)=>({id:String(1000+i%14+ (i>=14?100+i:0)),name:'x'}))}};
 if(url.includes('/lookup'))return{results:Array.from({length:14},(_,i)=>item(i,NAMES[i],ART[i])).concat(Array.from({length:36},(_,i)=>item(114+i,'Lagu '+(i+15),'Artis '+i)).map((x,i)=>({...x,trackId:1114+i-0})))};
 if(url.includes('/search')){const t=new URL(url).searchParams.get('term')||'';const hit=NAMES.findIndex((n,i)=>t.toLowerCase().includes(n.toLowerCase()));
  if(hit>=0)return{results:[item(hit,NAMES[hit],ART[hit])]};return{results:Array.from({length:8},(_,i)=>item(200+i+t.length*10,t.split(' ')[0]+' lagu '+(i+1),t.split(' ').slice(0,2).join(' ')))}}
 if(url.includes('lrclib.net/api/get'))return{syncedLyrics:'[00:01.00] Baris pertama\n[00:05.00] Baris kedua\n[00:09.00] Baris ketiga\n[00:13.00] Baris keempat',plainLyrics:'x'};
 if(url.includes('lrclib'))return[];
 return null};
await pg.route('**/x?u=*',async r=>{const u=new URL(r.request().url()).searchParams.get('u');const j=await api(u);r.fulfill({contentType:'application/json',body:JSON.stringify(j)})});
await pg.route(/^https:\/\/(itunes\.apple\.com|rss\.applemarketingtools\.com|lrclib\.net)/,async r=>{const j=await api(r.request().url());r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(j)})});
await pg.route(/audius\.co/,r=>{calls.push(r.request().url());r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({data:[]})})});
await pg.addInitScript(n=>{window.__na=[];if(n){window.Android={nplayUrls:(j,s,sh,rp,sp)=>{window.__na.push(['nplayUrls',JSON.parse(j).length,s]);},ntoggle(){},nnext(){window.__na.push(['next'])},nprev(){},nseek(f){window.__na.push(['seek',f])},nmode(){},nspeed(){},nsync(){},setEq(){},nsleep(){},save(){},hasPermission:()=>false,requestPermission(){}}}},native);
await pg.goto(`http://localhost:${port}/index.html`);
await pg.waitForSelector('#s-chart .tr',{timeout:8000});
const ok=(c,m)=>{if(!c){errs.push('GAGAL: '+m)}};
await pg.waitForTimeout(1500);if(process.env.DBG){console.log(calls.filter(c=>c.includes('search')).slice(0,6));console.log(await pg.evaluate(()=>[VL.length,Object.keys(AR).length,JSON.stringify(PC).length,localStorage.length]))}
ok(await pg.locator('#s-chart .tr').count()>=12,'tangga lagu terisi');
ok(await pg.locator('#s-viral .cd').count()>=8,'viral terisi: '+await pg.locator('#s-viral .cd').count());
ok(await pg.locator('#s-pl .pc').count()===6,'playlist 6');
ok(await pg.locator('#s-ar .ar').count()>=8,'artis');
if(shots)await pg.screenshot({path:shots+'/home.png'});
await pg.evaluate(()=>document.getElementById('scroll').scrollTo(0,700));await pg.waitForTimeout(300);if(shots)await pg.screenshot({path:shots+'/home2.png'});
await pg.evaluate(()=>document.getElementById('scroll').scrollTo(0,0));
// putar lagu pertama dari tangga lagu
await pg.locator('#s-chart .tr .go').first().click();await pg.waitForTimeout(800);
ok(await pg.locator('#mini').isVisible(),'mini player');
ok((await pg.textContent('#mt')).length>0,'judul mini');
if(native){const na=await pg.evaluate(()=>window.__na);ok(na.some(x=>x[0]==='nplayUrls'&&x[1]>=12),'nplayUrls dipanggil: '+JSON.stringify(na))}
await pg.click('#openp');await pg.waitForTimeout(700);if(shots)await pg.screenshot({path:shots+'/player.png'});
await pg.click('#bl');await pg.waitForTimeout(500);
ok(await pg.locator('#lyrs p[data-ly]').count()===4,'lirik tersinkron');
if(native){await pg.evaluate(()=>nat({e:'npos',p:1000,d:30000}));await pg.waitForTimeout(300);ok(await pg.locator('#player.lyun').count()===1,'pratinjau belum sinkron: petunjuk muncul');ok(await pg.locator('#lyrs p.on').count()===0,'tidak ada baris aktif sebelum sinkron');
await pg.click('#lyrs p[data-ly="1"]');await pg.waitForTimeout(300);ok(await pg.locator('#player.lyun').count()===0,'sinkron manual lewat ketuk baris')}
if(shots)await pg.screenshot({path:shots+'/lyrics.png'});
await pg.evaluate(()=>nat({e:'npos',p:6000,d:30000}));await pg.waitForTimeout(500);
if(native)ok(await pg.locator('#lyrs p.on').count()===1,'baris aktif');
if(native){await pg.click('#bv');await pg.waitForTimeout(700);ok(await pg.locator('#vl').isVisible(),'video lirik tampil');
 await pg.evaluate(()=>nat({e:'npos',p:2000,d:30000}));await pg.waitForTimeout(900);
 ok(await pg.locator('#vline .vl:not(.out) span').count()>=2,'kata lirik muncul: '+await pg.locator('#vline').innerHTML());
 ok((await pg.textContent('#vwmt'))==='Nerofy','watermark');ok((await pg.textContent('#vsong')).includes('Mahalini'),'judul dan artis');
 if(shots)await pg.screenshot({path:shots+'/video-rain.png'});
 ok(await pg.locator('#vpanel').isHidden(),'panel video tersembunyi');await pg.click('#vmenu');await pg.waitForTimeout(200);ok(await pg.locator('#vpanel').isVisible(),'panel video terbuka');
 for(const n of ['snow','dusk','neon','clean']){await pg.click('#vstyle');await pg.waitForTimeout(500);if(shots)await pg.screenshot({path:shots+'/video-'+n+'.png'})}
 await pg.click('#vstyle');await pg.waitForTimeout(300);
 const a=await pg.evaluate(()=>document.getElementById('vcv').getContext('2d').getImageData(0,0,50,50).data.length);ok(a>0,'kanvas ada');
 await pg.evaluate(()=>nat({e:'npos',p:6000,d:30000}));await pg.waitForTimeout(700);ok(await pg.locator('#vline .vl:not(.out)').count()===1,'satu baris aktif');
 await pg.tap('#vl .vtxt',{force:true}).catch(()=>{});await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>goBack())===true&&await pg.evaluate(()=>document.getElementById('player').dataset.v)==='cover','back dari video kembali ke sampul');
 await pg.click('#bl');await pg.click('#bl')}
if(native){await pg.evaluate(()=>setView('lyrics'));await pg.waitForTimeout(500);
 await pg.evaluate(()=>nat({e:'npos',p:2500,d:30000}));await pg.waitForTimeout(500);
 ok((await pg.locator('#lyrs p.on').evaluate(e=>e.style.animation)).includes('fillk'),'animasi isi karaoke');
 await pg.evaluate(()=>document.getElementById('player').classList.add('lto'));await pg.click('[data-lt="sz+"]');ok(+(await pg.evaluate(()=>lySize))>1,'ukuran lirik naik');
 const o0=await pg.evaluate(()=>lyOff());await pg.click('[data-lt="off+"]');ok(Math.abs(await pg.evaluate(()=>lyOff())-o0-0.5)<.01,'offset lirik');
 if(shots)await pg.screenshot({path:shots+'/lyrics2.png'});await pg.evaluate(()=>setView('cover'))}
await pg.click('#bq');await pg.waitForTimeout(400);ok(await pg.locator('#qv .tr').count()>5,'antrean');if(shots)await pg.screenshot({path:shots+'/queue.png'});
await pg.click('#bq');await pg.click('#fav');ok(await pg.evaluate(()=>favs.length)===1,'favorit');
ok(await pg.evaluate(()=>goBack())===true,'goBack menutup pemutar');await pg.waitForTimeout(500);
// cari
await pg.click('nav [data-tab=search]');await pg.waitForTimeout(300);if(shots)await pg.screenshot({path:shots+'/search.png'});
await pg.fill('#q','tulus');await pg.waitForTimeout(1200);ok(await pg.locator('#res .tr').count()>=1,'hasil cari');
await pg.fill('#q','');await pg.waitForTimeout(700);
await pg.click('.tile >> nth=1');await pg.waitForTimeout(900);ok(await pg.locator('#page.on #pbody .tr').count()>=1,'halaman genre');if(shots)await pg.screenshot({path:shots+'/page.png'});
await pg.click('#pgback');
// pustaka: buat playlist, tambah lagu
await pg.click('nav [data-tab=library]');await pg.waitForTimeout(300);
await pg.click('[data-newpl]');await pg.fill('#sname','Favorit Gua');await pg.click('[data-sok]');await pg.waitForTimeout(400);
ok(await pg.evaluate(()=>Object.keys(lists).includes('Favorit Gua')),'playlist dibuat');
await pg.click('nav [data-tab=home]');await pg.waitForTimeout(200);
await pg.locator('#s-chart .more').first().click();await pg.click('[data-sadd]');await pg.click('[data-to="Favorit Gua"]');await pg.waitForTimeout(300);
ok(await pg.evaluate(()=>lists['Favorit Gua'].length)===1,'lagu masuk playlist');
await pg.click('nav [data-tab=library]');await pg.waitForTimeout(300);if(shots)await pg.screenshot({path:shots+'/library.png'});
await pg.click('[data-openpl="Favorit Gua"]');await pg.waitForTimeout(500);ok(await pg.locator('#page.on #pbody .tr').count()===1,'detail playlist');if(shots)await pg.screenshot({path:shots+'/plpage.png'});
await pg.click('#pgback');
await pg.click('nav [data-tab=home]');await pg.click('[data-chip=galau]');await pg.waitForTimeout(900);ok(await pg.locator('#mood .tr').count()>=5,'chip mood');if(shots)await pg.screenshot({path:shots+'/mood.png'});
await pg.click('nav [data-tab=atur]');await pg.waitForTimeout(300);if(shots)await pg.screenshot({path:shots+'/atur.png'});
await pg.click('[data-accent="#ff6b9d"]');ok((await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--gold'))).trim()==='#ff6b9d','warna aksen');
await pg.click('nav [data-tab=library]');await pg.click('[data-ltab=top]');await pg.waitForTimeout(300);ok(await pg.locator('.rk').count()===1,'rekap dengar');if(shots)await pg.screenshot({path:shots+'/top.png'});

/* v0.10: pulau dinamis, gaya lirik, watermark lirik, mashup */
await pg.click('nav [data-tab=home]');await pg.waitForTimeout(300);
ok(await pg.locator('#di').count()===0,'pulau dinamis dalam aplikasi sudah dihapus');ok(await pg.locator('#dist').count()===1,'kartu pulau dinamis ada');
await pg.click('#openp');await pg.waitForTimeout(500);if(!await pg.locator('#lyrs').isVisible()){await pg.click('#bl');await pg.waitForTimeout(400)}
ok(await pg.locator('#lwm').isVisible(),'watermark di lirik biasa');await pg.evaluate(()=>document.getElementById('player').classList.remove('lto'));ok(await pg.locator('#lyt').isHidden(),'toolbar lirik tersembunyi');await pg.click('#lytb');await pg.waitForTimeout(200);ok(await pg.locator('#lyt').isVisible(),'toolbar lirik terbuka');
for(let i=0;i<2;i++){await pg.click('#lst');await pg.waitForTimeout(150)}
ok(await pg.locator('#lyrs').evaluate(e=>e.dataset.st==='poster'),'gaya poster');await pg.evaluate(()=>nat({e:'npos',p:6000,d:30000}));await pg.waitForTimeout(600);if(shots)await pg.screenshot({path:shots+'/lyposter.png'});
await pg.click('#lst');await pg.waitForTimeout(500);if(shots)await pg.screenshot({path:shots+'/lyneon.png'});
await pg.click('#bback,#pclose,#pback',{timeout:1500}).catch(()=>{});await pg.evaluate(()=>closePlayer());await pg.waitForTimeout(500);
await pg.click('#mxopen');await pg.waitForTimeout(500);ok(await pg.locator('#mx').isVisible(),'mashup tampil');
for(const sl of ['a','b']){await pg.click('[data-mxs='+sl+']',{force:true});await pg.waitForTimeout(500);await pg.fill('#mxq','Komang');await pg.waitForTimeout(1200);await pg.click('#mxres .mxr >> nth=0');await pg.waitForTimeout(700)}
await pg.click('[data-mxs=a]',{force:true});await pg.waitForTimeout(500);await pg.fill('#mxq','Lathi');await pg.waitForTimeout(1200);await pg.click('#mxres .mxr >> nth=0');await pg.waitForTimeout(700);ok(await pg.evaluate(()=>MX.a.title)==='Lathi','ganti lagu A');
ok(await pg.evaluate(()=>!!(MX.a&&MX.b)),'dua lagu terisi');ok((await pg.textContent('#mxtb')).length>0&&(await pg.textContent('#mxtb'))!=='Lagu B','judul B tampil');
await pg.waitForTimeout(500);if(shots)await pg.screenshot({path:shots+'/mashup.png'});
ok(await pg.locator('[data-mxm]').count()===0,'tombol mode dihapus');await pg.click('#mxmixb');await pg.waitForTimeout(400);ok(await pg.locator('#mxbal2').isVisible(),'sheet campur');await pg.evaluate(()=>closeSheet());await pg.click('#mxbgb');await pg.waitForTimeout(400);await pg.click('[data-mxbg=off]');await pg.waitForTimeout(200);ok(await pg.locator('#mx').evaluate(e=>e.dataset.bg==='off'),'latar polos');await pg.click('#mxbgb');await pg.waitForTimeout(400);await pg.click('[data-mxbg=mix]');await pg.waitForTimeout(500);if(shots)await pg.screenshot({path:shots+'/mashup2.png'});

const dump=async n=>{if(!shots)return;const b64=await pg.evaluate(async()=>{const r=new FileReader();const p=new Promise(o=>r.onload=()=>o(String(r.result).split(',')[1]));r.readAsDataURL(window.__recBlob);return p});fs.writeFileSync(shots+'/rec_'+n+'.mp4',Buffer.from(b64,'base64'))};
/* v0.12: rekam video (audio dan gambar disintetis) */
await pg.evaluate(()=>{window.__recTest=true;window.recBuf=async ctx=>{const b=ctx.createBuffer(2,ctx.sampleRate*3,ctx.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=Math.sin(i/30)*.2}return b};window.recImg=async(u)=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle=['#c33','#38c','#3a6','#c93'][String(u).length%4];x.fillRect(0,0,64,64);x.fillStyle='#fff';x.font='9px sans-serif';for(let i=0;i<7;i++)x.fillText('Merry Christmas Please',2,8+i*8);return c}});
await pg.evaluate(()=>{MX.la=[[0,'Baris A satu'],[1,'Baris A dua']];MX.lb=[[0,'Baris B satu'],[1,'Baris B dua']]});
await pg.evaluate(()=>recStart('mashup'));await pg.waitForTimeout(1200);if(shots)await pg.screenshot({path:shots+'/rec.png'});
await pg.waitForFunction(()=>window.__recLast&&window.__recLast.size>2000,null,{timeout:15000}).catch(()=>{});
const rl=await pg.evaluate(()=>window.__recLast);ok(rl&&rl.size>2000,'video mashup terekam: '+JSON.stringify(rl));
await dump('mashup');await pg.evaluate(()=>{window.__recLast=null});
await pg.click('#mxback');ok(await pg.locator('#mx').isHidden(),'mashup tertutup');

await pg.evaluate(()=>recStart('video'));await pg.waitForFunction(()=>window.__recLast&&window.__recLast.size>2000,null,{timeout:15000}).catch(()=>{});ok(await pg.evaluate(()=>!!(window.__recLast&&window.__recLast.size>2000)),'video lirik terekam');await dump('video');
await pg.evaluate(()=>{window.__recLast=null});await pg.evaluate(()=>recStart('lyrics'));await pg.waitForFunction(()=>window.__recLast&&window.__recLast.size>2000,null,{timeout:15000}).catch(()=>{});ok(await pg.evaluate(()=>!!(window.__recLast&&window.__recLast.size>2000)),'lirik biasa terekam');await dump('lyrics');
await b.close();srv.close();
console.log(errs.length?errs.join('\n'):'SEMUA LULUS ('+(native?'native':'browser')+'), panggilan jaringan: '+calls.length);process.exit(errs.length?1:0)})();
