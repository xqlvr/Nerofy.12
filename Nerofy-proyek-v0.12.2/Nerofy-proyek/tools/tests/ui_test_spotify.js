// Uji alur Spotify dengan bridge dan API Spotify tiruan. Pakai: node ui_test_spotify.js
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ASSETS=path.join(__dirname,'../../app/src/main/assets');
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(ASSETS,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':p.endsWith('.js')?'text/javascript':p.endsWith('.jpg')?'image/jpeg':'text/html'});r.end(fs.readFileSync(f))});
const NAMES=['Sial','Komang','Lathi','Mangu','Evakuasi','Nina','Cincin','Rungkad'],ART=['Mahalini','Raim Laode','Weird Genius','Fourtwnty','Hindia','Feast','Hindia','Happy Asmara'];
const it=(i,n,a)=>({wrapperType:'track',trackId:1000+i,trackName:n,artistName:a,artworkUrl100:`https://is1-ssl.mzstatic.com/image/thumb/x${i}/100x100bb.jpg`,previewUrl:`https://a/p${i}.m4a`,trackViewUrl:'https://music.apple.com/x'});
(async()=>{await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),pg=await ctx.newPage();
const errs=[],sp=[];let playing=true,pos=1000;pg.on('pageerror',e=>errs.push('pageerror '+e.message));
const ok=(c,m)=>{if(!c)errs.push('GAGAL: '+m)};
await pg.route('**/*mzstatic.com/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#668"/></svg>'}));
const mock=u=>{let j={results:[]};
 if(u.includes('rss.apple'))j={feed:{results:NAMES.map((_,i)=>({id:String(1000+i)}))}};
 else if(u.includes('/lookup'))j={results:NAMES.map((n,i)=>it(i,n,ART[i]))};
 else if(u.includes('/search')){const t=new URL(u).searchParams.get('term')||'';const h=NAMES.findIndex(n=>t.includes(n));j={results:h>=0?[it(h,NAMES[h],ART[h])]:[it(50,'X','Y')]}}
 else if(u.includes('lrclib'))j={syncedLyrics:'[00:01.00] satu\n[00:05.00] dua'};
 return JSON.stringify(j)};
await pg.route(/^https:\/\/(itunes\.apple\.com|rss\.applemarketingtools\.com|lrclib\.net)/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:mock(r.request().url())}));
await pg.route('**/x?u=*',r=>r.fulfill({contentType:'application/json',body:mock(new URL(r.request().url()).searchParams.get('u'))}));
await pg.route(/audius\.co/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"data":[]}'}));
await pg.route('https://api.spotify.com/**',async r=>{const q=r.request(),u=new URL(q.url()),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
 if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});
 sp.push(q.method()+' '+u.pathname+u.search.slice(0,60));
 if(u.pathname==='/v1/search'){const t=u.searchParams.get('q')||'';const i=NAMES.findIndex(n=>t.includes(n));const items=i<0?[]:[{id:'sp'+i,uri:'spotify:track:sp'+i,name:NAMES[i],artists:[{name:ART[i]}],album:{name:'A',images:[{url:'https://is1-ssl.mzstatic.com/x1/a.jpg'}]},external_urls:{spotify:'https://open.spotify.com/track/sp'+i}}];
  return r.fulfill({contentType:'application/json',headers:h,body:JSON.stringify({tracks:{items}})})}
 if(u.pathname==='/v1/me/player'&&q.method()==='GET')return r.fulfill({contentType:'application/json',headers:h,body:JSON.stringify({is_playing:playing,progress_ms:pos,item:{uri:'spotify:track:sp0',id:'sp0',duration_ms:180000}})});
 if(u.pathname.endsWith('/pause'))playing=false;if(u.pathname.endsWith('/play'))playing=true;
 r.fulfill({status:204,headers:h})});
await pg.addInitScript(()=>{window.Android={nplayUrls(){window.__native=1},ntoggle(){},nnext(){},nprev(){},nseek(){},nmode(){},nspeed(){},nsync(){},setEq(){},nsleep(){},nstop(){},save(){},
 spConnected:()=>true,spToken:()=>'tok',spClientId:()=>'a'.repeat(32),spLogin(c){window.__login=c},spLogout(){},spOpen(){window.__opened=1}}});
await pg.goto(`http://localhost:${port}/index.html`);await pg.waitForSelector('#s-chart .tr',{timeout:8000});await pg.waitForTimeout(800);
ok(await pg.locator('#s-chart .bd').count()===0,'lencana 30 DTK hilang saat Spotify aktif');
ok(await pg.locator('#spbanner').isHidden(),'banner tersembunyi saat terhubung');
await pg.locator('#s-chart .tr .go').first().click();await pg.waitForTimeout(2500);
ok(sp.some(x=>x.startsWith('GET /v1/search')),'mencari URI di Spotify');
ok(sp.some(x=>x==='PUT /v1/me/player/play'),'perintah play dikirim: '+JSON.stringify(sp));
ok(await pg.evaluate(()=>SPM===true),'mode Spotify aktif');
ok(!(await pg.evaluate(()=>window.__native)),'pemutar native tidak dipakai');
ok(await pg.evaluate(()=>queue.length)>=1&&await pg.evaluate(()=>queue[0].uri)==='spotify:track:sp0','antrean berisi URI');
await pg.click('#openp');await pg.waitForTimeout(600);
ok((await pg.textContent('#cur'))!=='' ,'waktu tampil');
await pg.click('#pplay');await pg.waitForTimeout(400);ok(sp.some(x=>x==='PUT /v1/me/player/pause'),'pause dikirim');
await pg.click('#pplay');await pg.waitForTimeout(400);
await pg.click('#bnext');await pg.waitForTimeout(300);ok(sp.some(x=>x==='POST /v1/me/player/next'),'next dikirim');
await pg.evaluate(()=>{const s=document.getElementById('seek');s.value=500;s.dispatchEvent(new Event('change'))});await pg.waitForTimeout(300);
ok(sp.some(x=>x.startsWith('PUT /v1/me/player/seek?position_ms=')),'seek dikirim');
await pg.click('#shuf');await pg.waitForTimeout(300);ok(sp.some(x=>x.startsWith('PUT /v1/me/player/shuffle?state=true')),'shuffle dikirim');
await pg.click('#closep');await pg.click('nav [data-tab=atur]');await pg.waitForTimeout(300);
ok(/Terhubung/.test(await pg.textContent('#spst')),'status terhubung');
await pg.screenshot({path:(process.env.SHOTS||'/tmp')+'/atur-spotify.png'});
await b.close();srv.close();console.log(errs.length?errs.join('\n'):'SEMUA LULUS (spotify), panggilan: '+sp.length);process.exit(errs.length?1:0)})();
