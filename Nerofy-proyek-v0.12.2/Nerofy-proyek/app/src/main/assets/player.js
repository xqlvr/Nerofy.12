"use strict";
/* ===== pemutar ===== */
const B=new Audio();B.preload="auto";   // cadangan untuk browser biasa; di aplikasi semua lewat ExoPlayer native
let posAt=0,shuffle=false,repeat=false,curDur=0,ctxLabel="",lrc=[],lastLine=-1,lyrFor="",playSeq=0,seeking=false,sleepT,sleepMin=0;
const speedV=()=>+$("spd").dataset.v||1;
const playerOpen=()=>$("player").classList.contains("on");
const pack=t=>({id:t.id,url:streamUrl(t),title:t.title,artist:t.artist,img:t.local||!t.img||t.img.startsWith("data:")?"":t.img});
const saveQ=()=>save("queue",queue.filter(okT).slice(0,300).map(slim));
function addHist(t){if(t.local)return;const h=load("hist",[]).filter(x=>x.id!==t.id);h.unshift(slim(t));save("hist",h.slice(0,30));
const pc=load("plays",{}),e=pc[t.id]||{n:0};e.t=slim(t);e.n++;pc[t.id]=e;const ks=Object.keys(pc);if(ks.length>150)for(const k of ks.sort((a,b)=>pc[a].n-pc[b].n).slice(0,40))delete pc[k];save("plays",pc);if(typeof fillQuick==="function"&&$("s-quick"))fillQuick()}
function markNow(){document.querySelectorAll("[data-rid]").forEach(e=>e.classList.toggle("now",e.dataset.rid===nowId))}
const fillLazy=t=>{if(t&&t.lazy){try{Object.assign(t,mapL(JSON.parse(Android.track(t.id))),{lazy:false})}catch(e){}}return t};
const setTint=c=>document.documentElement.style.setProperty("--tint",c);
function setModes(){$("shuf").setAttribute("aria-pressed",shuffle);$("rep").setAttribute("aria-pressed",repeat)}

async function play(list,i,label){const t0=list[i];if(!t0)return;const q=list.slice();queue=q;at=i;ctxLabel=label||"";buf=true;
show(t0);state();const my=++playSeq;
if(spOn()){const r=await spPlayList(q,i,my);if(r!==false)return}
spLeave();
if(hasNative()){let sent=false;
 await Promise.race([Promise.all(q.slice(i,i+10).map(async(t,k)=>{const u=await fullOf(t);if(!sent)q[i+k]=u})),sleep(3200)]);sent=true;
 if(my!==playSeq)return;NP=true;B.pause();
 Android.nplayUrls(JSON.stringify(q.map(pack)),q[i].id,shuffle,repeat,speedV());saveQ();state();markNow();return}
NP=false;B.src=streamUrl(t0);B.playbackRate=speedV();B.play().catch(()=>snack("Lagu ini tidak bisa diputar."))}
function playLocal(startId,shuf){if(!hasLocal())return;spLeave();let ids;try{ids=JSON.parse(Android.ids(LOC.q))}catch(e){return}if(!ids.length)return;
if(shuf!==undefined){shuffle=!!shuf;setModes()}
const by=new Map(LOC.items.map(x=>[x.id,x]));queue=ids.map(id=>by.get(String(id))||{id:String(id),local:true,lazy:true,title:"",artist:""});
const sid=startId||String(ids[shuffle?Math.random()*ids.length|0:0]);at=Math.max(0,queue.findIndex(x=>x.id===sid));ctxLabel="Di perangkat";buf=true;NP=true;++playSeq;
Android.nplay(JSON.stringify(ids),sid,shuffle,repeat,speedV());show(queue[at]);state()}
function playList(name,i,shuf){const l=store.get(name);if(!l||!l.length)return;
if(shuf!==undefined){shuffle=!!shuf;setModes()}
const label=name.startsWith("pl:")?plTitle(name.slice(3)):name==="chart"||name==="mood:top"?"Top 50 Indonesia":name==="viral"||name==="mood:viral"?"Viral di TikTok":name==="hist"?"Riwayat":name==="top"?"Teratas":name==="res"?"Hasil pencarian":name.startsWith("mood:")?(PLS.find(d=>d.id===name.slice(5))||{}).name:name.startsWith("pd:")?(PLS.find(d=>d.id===name.slice(3))||{}).name:name.startsWith("art:")?name.slice(4):"";
play(l,shuf&&i===0?Math.floor(Math.random()*l.length):i,label)}

function show(t){fillLazy(t);nowId=t.id;lastLine=-1;
$("mt").textContent=$("pt").textContent=t.title;$("ma").textContent=$("pa").textContent=t.artist;
$("cover").dataset.fb=t.id;$("cover").src=big(t);$("pbg").style.setProperty("--cv",`url("${thumb(t).replace(/"/g,"%22")}")`);$("mart").dataset.fb=t.id;$("mart").src=thumb(t);
$("pctx").textContent=ctxLabel||(t.local?"Di perangkat":"Nerofy");$("mini").hidden=false;
heart();markNow();addHist(t);setPos(0,0);loadLyrics(t);if(playerOpen()&&$("player").dataset.v==="queue")renderQueue();
if(vOn())vRenderNow();tintOf(t).then(c=>{if(nowId===t.id)setTint(c)});
if("mediaSession"in navigator)try{navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,artwork:t.img?[{src:t.img,sizes:"600x600"}]:[]})}catch(e){}}
function step(d,auto){if(!queue.length)return;if(SPM){d>0?spNext():spPrev();return}if(NP){d>0?Android.nnext():Android.nprev();return}
if(auto&&repeat){B.currentTime=0;B.play();return}
const n=shuffle&&queue.length>1?(at+1+Math.floor(Math.random()*(queue.length-1)))%queue.length:(at+d+queue.length)%queue.length;play(queue,n,ctxLabel)}
const toggle=()=>{if(SPM){spToggle();return}if(NP){Android.ntoggle();return}if(!B.src)return;B.paused?B.play():B.pause()};
function state(){const on=(NP||SPM)?npl:!B.paused;const ico=buf&&!on?SPIN:on?ic("pause"):ic("play");
$("mplay").innerHTML=ico;$("pplay").innerHTML=ico;$("vplay").innerHTML=ico;$("mini").classList.toggle("playing",on);$("player").classList.toggle("paused",!on);
if(!NP&&!SPM&&window.Android&&Android.playing)Android.playing(on,$("mt").textContent)}
function setPos(p,d){curPos=p;posAt=performance.now();curDur=d||0;$("cur").textContent=fmt(p);$("dur").textContent=fmt(d);const f=d>0?Math.min(1,p/d):0;
if(!seeking){$("seek").value=f*1000;$("seek").style.setProperty("--p",f*100+"%")}$("mprog").firstChild.style.width=f*100+"%";vProg(f);lyricTick(p)}
function seekTo(sec){if(curDur<=0)return;if(SPM)spSeek(sec*1000);else if(NP)Android.nseek(sec/curDur);else if(B.duration)B.currentTime=sec}
function heart(){const t=queue[at];const on=isFav(t);$("fav").innerHTML=ic(on?"heart":"heart0");$("fav").classList.toggle("on",on)}
B.onplay=B.onpause=()=>{buf=false;state()};B.onwaiting=()=>{buf=true;state()};B.onended=()=>step(1,true);
B.onerror=()=>{buf=false;state();snack("Lagu ini tidak bisa diputar.")};B.ontimeupdate=()=>{if(!NP)setPos(B.currentTime,B.duration)};

/* ===== lirik ===== */
async function loadLyrics(t){if(lyrFor===t.id)return;lyrFor=t.id;lrc=[];lastLine=-1;$("lyl").textContent="";
const L=$("lyrs");L.className="";L.innerHTML='<p class="none">Memuat lirik...</p>';
let r=null;try{r=await fetchLrc(t)}catch(e){}
if(lyrFor!==t.id)return;
const syn=r?.syncedLyrics?parseLrc(r.syncedLyrics):[];
lyText=r?.plainLyrics||(syn.length?syn.map(x=>x[1]).join("\n"):"");
if(syn.length){lrc=syn;L.innerHTML=syn.map((x,i)=>`<p data-ly="${i}">${esc(x[1])}</p>`).join("")}
else if(r?.plainLyrics){L.className="plain";L.innerHTML=r.plainLyrics.split(/\n{2,}/).map(b=>`<p>${esc(b).replace(/\n/g,"<br>")}</p>`).join("")}
else L.innerHTML='<p class="none">Lirik belum tersedia untuk lagu ini.</p>';vOnLyrics();setTimeout(lyNext,1500)}
const lyDef=()=>0;
const lyOff=()=>{const v=load("lyoff",{})[nowId];return v!==undefined?v:0};
/* lagu pratinjau 30 dtk dipotong dari tengah lagu: lirik baru berjalan setelah disinkronkan manual */
const lyPrev=()=>curDur>0&&curDur<=45;
const lySynced=()=>!lyPrev()||load("lyoff",{})[nowId]!==undefined;let lySize=load("lysz",1),lyText="";
function lyricTick(s){s+=lyOff();if(!lrc.length)return;const un=!lySynced();$("player").classList.toggle("lyun",un&&lrc.length>0);let k=-1;if(!un)while(k+1<lrc.length&&lrc[k+1][0]<=s)k++;if(k===lastLine)return;lastLine=k;
const ps=$("lyrs").children;if(ps.length!==lrc.length)return;[...ps].forEach((p,i)=>{p.classList.toggle("on",i===k);if(i!==k)p.style.animation=""});
if(k>=0){const t0=lrc[k][0],t1=lrc[k+1]?lrc[k+1][0]:t0+4,d=Math.min(9,Math.max(1,t1-t0));ps[k].style.animation=`fillk ${d}s linear ${-Math.max(0,s-t0)}s forwards`}
$("lyl").textContent=k>=0?lrc[k][1]:"";
if(k>=0&&playerOpen()&&$("player").dataset.v==="lyrics"){const L=$("lyrs");L.scrollTo({top:ps[k].offsetTop-L.clientHeight*.32,behavior:"smooth"})}}

/* ===== tampilan pemutar: sampul, lirik, antrean ===== */
function setView(v){const p=$("player");if(p.dataset.v===v)v="cover";p.dataset.v=v;
$("bl").setAttribute("aria-pressed",v==="lyrics");$("bv").setAttribute("aria-pressed",v==="video");if(v==="video")requestAnimationFrame(vStart);else vStop();$("bq").setAttribute("aria-pressed",v==="queue");
if(v==="queue")renderQueue();if(v==="lyrics"){lastLine=-2;lyricTick(curPos);const L=$("lyrs");if(lastLine>=0&&L.children[lastLine])L.scrollTop=L.children[lastLine].offsetTop-L.clientHeight*.32}}
function renderQueue(){const from=Math.max(0,at-3),win=queue.slice(from,from+80).map(fillLazy);store.set("queue",win);
$("qv").innerHTML=`<div class="sh" style="margin-top:6px"><h2>Antrean</h2><small>${queue.length} lagu</small></div>`+win.map((t,i)=>row(t,"queue",i)).join("")}
function openPlayer(){$("player").classList.add("on");if($("player").dataset.v==="lyrics")setView("lyrics")}
function closePlayer(){vStop();$("player").classList.remove("on");$("player").style.transform=""}

/* ===== timer tidur dan kecepatan ===== */
function setSleep(min){clearTimeout(sleepT);sleepMin=min;if(min&&(!NP||SPM))sleepT=setTimeout(()=>{SPM?spPause():B.pause();setSleep(0)},min*60000);
if(window.Android&&Android.nsleep)Android.nsleep(min);
document.querySelectorAll("#sleep button").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.sleep===min&&min>0));
$("bs").setAttribute("aria-pressed",min>0);$("bs").lastChild.textContent=min?min+" mnt":"Timer";
if(min)snack("Musik berhenti dalam "+min+" menit")}
function cycleSpeed(){if(SPM){snack("Spotify tidak mendukung ubah kecepatan");return}const s=[1,1.25,1.5,.75],v=s[(s.indexOf(speedV())+1)%4];if(NP)Android.nspeed(v);else B.playbackRate=v;$("spd").dataset.v=v;$("spd").firstChild.textContent=v+"×"}

/* ===== kejadian dari Android ===== */
window.nat=m=>{if(m.e==="tr"){if(!NP)return;const i=queue.findIndex(x=>x.id===m.sid);if(i>=0){at=i;show(queue[i])}}
else if(m.e==="nstate"){npl=m.playing;buf=!!m.pw&&!m.playing&&m.st===2;if(NP)state()}
else if(m.e==="npos"){if(NP)setPos(m.p/1000,m.d/1000)}
else if(m.e==="nerr"){buf=false;state();snack(m.msg)}
else if(m.e==="eq"){$("eqn").textContent=m.ok?"Berlaku untuk semua lagu, online maupun di perangkat.":"Equalizer tidak didukung perangkat ini."}
else if(m.e==="sp"){spAuthDone(m)}
else if(m.e==="perm"){if(libTab==="loc")renderLibrary()}
else if(m.e==="lib"){if(libTab==="loc"&&!$("t-library").hidden&&$("lrows"))loadLocal(true)}
else if(m.e==="sync"){if(NP||!m.sids||!m.sids.length)return;const mp=new Map(load("queue",[]).map(x=>[x.id,x]));
const list=m.sids.map(s=>mp.get(s)||(/^\d+$/.test(s)?{id:s,local:true,lazy:true,title:"",artist:""}:null)).filter(Boolean);if(!list.length)return;
NP=true;npl=m.playing;queue=list;at=Math.max(0,list.findIndex(x=>x.id===m.sid));shuffle=!!m.shuffle;repeat=!!m.repeat;setModes();$("spd").dataset.v=m.speed;$("spd").firstChild.textContent=m.speed+"×";show(queue[at]);state()}};

function lyTool(a){const L=$("lyrs");if(a==="st"){lyStyle(true);return}
if(a==="sz-"||a==="sz+"){lySize=Math.min(1.6,Math.max(.75,lySize+(a==="sz+"?.1:-.1)));save("lysz",lySize);L.style.setProperty("--ls",lySize);return}
if(a==="off-"||a==="off+"){const o=load("lyoff",{});o[nowId]=Math.round(((o[nowId]||0)+(a==="off+"?.5:-.5))*10)/10;const ks=Object.keys(o);if(ks.length>200)delete o[ks[0]];save("lyoff",o);snack("Lirik "+(o[nowId]>=0?"+":"")+o[nowId].toFixed(1)+" detik");lastLine=-2;lyricTick(curPos-lyOff()+lyOff());return}
if(a==="copy"){if(!lyText)return snack("Belum ada lirik untuk disalin");if(window.Android&&Android.copy)Android.copy(lyText);else navigator.clipboard&&navigator.clipboard.writeText(lyText).catch(()=>{});snack("Lirik disalin")}}

const lyNext=()=>{const n=queue[(at+1)%Math.max(1,queue.length)];if(n&&n.id!==nowId&&!n.local)fetchLrc(n).catch(()=>{})};
function lySync(i){const o=load("lyoff",{});o[nowId]=Math.round((lrc[i][0]-(typeof vEst==="function"?vEst():curPos)-.12)*10)/10;const ks=Object.keys(o);if(ks.length>200)delete o[ks[0]];save("lyoff",o);lastLine=-2;lyricTick(curPos);snack("Lirik disinkronkan ke baris ini")}
