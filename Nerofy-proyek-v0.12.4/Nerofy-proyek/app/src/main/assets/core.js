"use strict";
/* ===== dasar ===== */
const $=i=>document.getElementById(i);
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const APP="Nerofy";
const hasNative=()=>!!(window.Android&&Android.nplayUrls);
const hasLocal=()=>!!(window.Android&&Android.tracks);
const fetchT=(u,ms=8000,o={})=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);return fetch(u,{...o,signal:c.signal}).finally(()=>clearTimeout(t))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Di aplikasi, permintaan ke Apple dan LRCLIB lewat proxy native (/x) supaya bebas CORS. */
const PX=u=>hasNative()?"/x?u="+encodeURIComponent(u):u;
async function jget(u,ms=9000){const r=await fetchT(PX(u),ms);if(!r.ok)throw Error("HTTP "+r.status);return r.json()}
const cache={
  get(k,ttl){const o=load("c:"+k,null);return o&&Date.now()-o.t<ttl?o.v:null},
  stale(k){const o=load("c:"+k,null);return o?o.v:null},
  set(k,v){save("c:"+k,{t:Date.now(),v})}
};
const H=36e5;
async function pool(fns,n=5){const out=new Array(fns.length);let i=0;
  await Promise.all(Array.from({length:Math.min(n,fns.length)},async()=>{while(i<fns.length){const k=i++;try{out[k]=await fns[k]()}catch(e){out[k]=null}}}));return out}
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/\(.*?\)|\[.*?\]/g," ").replace(/[^a-z0-9]+/g," ").trim();
const cleanTitle=s=>String(s||"").replace(/\s*[\(\[].*?[\)\]]/g,"").replace(/\s+-\s+(single|ep|from|feat|remaster|live).*$/i,"").trim();
const fmt=s=>isFinite(s)&&s>0?Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0"):"0:00";

/* ===== ikon ===== */
const P={play:"M8 5v14l11-7z",pause:"M6 5h4v14H6zm8 0h4v14h-4z",next:"M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z",prev:"M6 6h2v12H6zm3.5 6l8.5 6V6z",
shuffle:"M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z",
repeat:"M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z",
heart:"M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
heart0:"M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z",
home:"M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z",search:"M15.5 14h-.8l-.3-.3A6.5 6.5 0 109.5 16a6.5 6.5 0 004.2-1.6l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 110-9 4.5 4.5 0 010 9z",
lib:"M4 4h2v16H4zm4 0h2v16H8zm4.5.5l7.3 1.9-4 14.8-7.3-1.9z",tune:"M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z",
more:"M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
queue:"M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
lyr:"M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-3 12H7v-2h10v2zm0-3H7V9h10v2zm0-3H7V6h10v2z",
moon:"M12 3a9 9 0 109 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 01-4.4 2.26 5.403 5.403 0 01-3.14-9.8c-.44-.06-.9-.1-1.36-.1z",
plus:"M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",note:"M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z",
link:"M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z",
dl:"M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z",trash:"M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z",edit:"M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
film:"M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z",hist:"M13 3a9 9 0 00-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0013 21a9 9 0 000-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"};
const ic=(n,c="")=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const SPIN='<svg class="i spin" viewBox="0 0 24 24"><path d="M12 4a8 8 0 108 8h-2.5A5.5 5.5 0 1112 6.5z"/></svg>';

/* sampul cadangan: bentuk dan warna mengikuti id lagu, selaras dengan palet aplikasi */
function cover(key){let h=2166136261;for(const c of String(key))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
h^=h>>>16;h=Math.imul(h,0x85ebca6b)>>>0;h^=h>>>13;h=Math.imul(h,0xc2b2ae35)>>>0;h=(h^h>>>16)>>>0;
const C=[["#2a1d52","#f4c35a","#8b6cff"],["#3a1740","#ff7a9c","#ffd1a0"],["#14283f","#5fd3d0","#f4c35a"],["#2b1a2e","#c9a0ff","#ff8f6b"],["#1d2a22","#9be0a8","#f4c35a"],["#32202a","#f4c35a","#ff6b81"]][h%6],n=(h>>>8)%3,x=30+(h>>>12)%40;
const s=n===0?`<circle cx="${x}" cy="44" r="27" fill="${C[1]}"/><path d="M0 66Q30 52 55 68T100 62V100H0Z" fill="${C[2]}" opacity=".8"/>`:n===1?[38,29,20,11].map((r,i)=>`<circle cx="50" cy="50" r="${r}" fill="${i%2?C[0]:C[1]}"/>`).join("")+`<circle cx="50" cy="50" r="4" fill="${C[2]}"/>`:[0,1,2,3,4,5,6].map(i=>{const v=18+((h>>>(i*3))%48);return`<rect x="${14+i*11}" y="${50-v/2}" width="7" height="${v}" rx="3.5" fill="${i%2?C[2]:C[1]}"/>`}).join("");
return"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400"><rect width="100" height="100" fill="${C[0]}"/>${s}</svg>`)}

/* ===== Apple Music Indonesia (daftar, sampul HD, pratinjau 30 detik) ===== */
const IT="https://itunes.apple.com";
const artU=(u,s)=>u?u.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)(?=$|\?)/,`/${s}x${s}bb.jpg`):"";
function mapI(r){if(!r||!r.trackId||!r.previewUrl||!r.trackName)return null;
return{id:"I:"+r.trackId,src:"itunes",title:r.trackName,artist:r.artistName||"",album:r.collectionName||"",img:artU(r.artworkUrl100,640),th:artU(r.artworkUrl100,220),url:r.previewUrl,prev:true,fd:r.trackTimeMillis?Math.round(r.trackTimeMillis/1000):0,link:r.trackViewUrl||"",online:true}}
async function iSearch(term,limit=10){const j=await jget(`${IT}/search?term=${encodeURIComponent(term)}&country=id&media=music&entity=song&limit=${limit}`);return(j.results||[]).map(mapI).filter(Boolean)}
async function iSearchC(term,limit,ttl=6*H){const k="s:"+limit+":"+term,c=cache.get(k,ttl);if(c)return c;try{const l=await iSearch(term,limit);if(l.length)cache.set(k,l);return l}catch(e){const s=cache.stale(k);if(s)return s;throw e}}
async function loadChart(){const k="chart",c=cache.get(k,3*H);if(c)return c;
try{const j=await jget("https://rss.applemarketingtools.com/api/v2/id/music/most-played/50/songs.json");
const ids=(j.feed?.results||[]).map(r=>r.id).filter(Boolean);const jobs=[];
for(let i=0;i<ids.length;i+=25){const part=ids.slice(i,i+25);jobs.push(()=>jget(`${IT}/lookup?id=${part.join(",")}&country=id&entity=song`))}
const rs=await pool(jobs,2),by=new Map();rs.forEach(r=>(r?.results||[]).forEach(x=>{const m=mapI(x);if(m)by.set(String(x.trackId),m)}));
const list=ids.map(id=>by.get(String(id))).filter(Boolean);if(list.length>=8){cache.set(k,list);return list}}catch(e){}
return cache.stale(k)||[]}

/* ===== kurasi: viral TikTok, playlist, artis ===== */
/* TikTok tidak punya API tangga lagu publik, jadi ini daftar kurasi; tiap judul dicari dan dicocokkan ke katalog Apple Music. */
const VIRAL=[["Sial","Mahalini"],["Komang","Raim Laode"],["Tak Ingin Usai","Keisya Levronka"],["Hati-Hati di Jalan","Tulus"],["Satu Bulan","Bernadya"],["Terlintas","Bernadya"],["Lathi","Weird Genius"],["Ojo Dibandingke","Farel Prayoga"],["Mangu","Fourtwnty"],["Rumah ke Rumah","Hindia"],["Evakuasi","Hindia"],["Bertaut","Nadin Amizah"],["Tak Segampang Itu","Anggi Marito"],["Garam dan Madu","Tenxi"],["Nina","Feast"],["Cincin","Hindia"],["Sedia Aku Sebelum Hujan","Idgitaf"],["Rungkad","Happy Asmara"],["Lagi Syantik","Siti Badriah"],["Sampai Jadi Debu","Banda Neira"],["Sadis","Afgan"],["Bunga Terakhir","Afgan"]];
async function resolveSeed([t,a]){const l=await iSearchC(t+" "+a,6,24*H),k=norm(a).split(" ")[0],nt=norm(t).slice(0,6);return l.find(x=>norm(x.artist).includes(k)&&norm(x.title).includes(nt))||null}
async function loadViral(){const k="viral",c=cache.get(k,12*H);if(c)return c;
const rs=await pool(VIRAL.map(s=>()=>resolveSeed(s)),5);const list=[],seen=new Set();rs.forEach(x=>{if(x&&!seen.has(x.id)){seen.add(x.id);list.push(x)}});
if(list.length)cache.set(k,list);return list.length?list:(cache.stale(k)||[])}
const PLS=[
{id:"galau",name:"Galau Tengah Malam",tag:"Mood",c:"#2a1d52",terms:["Bernadya","Juicy Luicy","Tulus","Nadin Amizah","Mahalini","Anggi Marito"]},
{id:"dangdut",name:"Dangdut dan Koplo Hits",tag:"Joget",c:"#7a2330",terms:["Happy Asmara","Denny Caknan","Guyon Waton","Farel Prayoga","Nella Kharisma","Via Vallen"]},
{id:"indie",name:"Indie Senja",tag:"Indie",c:"#7a4a14",terms:["Fourtwnty","Pamungkas","Sal Priadi","Feast","Hindia","Reality Club"]},
{id:"pop",name:"Pop Anak Muda",tag:"Pop",c:"#14586a",terms:["Tiara Andini","Lyodra","Isyana Sarasvati","Raisa","Afgan","Rizky Febian"]},
{id:"santai",name:"Santai dan Akustik",tag:"Chill",c:"#1d5a45",terms:["Hanin Dhiya","Yura Yunita","Ardhito Pramono","Andmesh","Maudy Ayunda","Kunto Aji"]},
{id:"nostalgia",name:"Nostalgia 2000-an",tag:"Throwback",c:"#5a2a6e",terms:["Sheila on 7","Dewa 19","Peterpan","Noah","Padi","Ungu"]}];
const ARTISTS=["Tulus","Mahalini","Hindia","Bernadya","Tiara Andini","Lyodra","Juicy Luicy","Raisa","Afgan","Denny Caknan","Fourtwnty","Nadin Amizah"];
const GENRES=[["Pop Indonesia","pop indonesia","#7b4dff,#3a1f80"],["Dangdut","dangdut","#e0587d,#7a1f3f"],["DJ Koplo","dj koplo","#f08a3c,#7a3a0c"],["Indie","indie indonesia","#2aa5b8,#124a55"],["Rock Lokal","rock indonesia","#d94b3d,#5e1a14"],["Hip-hop ID","hip hop indonesia","#4a5af0,#1c2a7a"],["Religi","religi islami","#16a37f,#0b4a3b"],["Jawa dan Campursari","campursari","#b08a2e,#5a430e"],["Akustik","akustik indonesia","#6fa8ff,#1c3f7a"],["Anak 90-an","lagu 90an indonesia","#c15bd6,#5b1f6b"],["K-Pop","kpop","#ff6b9d,#7a1f4a"],["Lo-Fi","lofi","#5fd3a6,#1f6b4f"]];
async function plTracks(d){const k="pl:"+d.id,c=cache.get(k,6*H);if(c)return c;
const rs=await pool(d.terms.map(q=>()=>iSearchC(q,7,6*H)),4),out=[],seen=new Set();
for(let r=0;r<8;r++)for(const l of rs){const x=l&&l[r];if(x&&!seen.has(x.id)){seen.add(x.id);out.push(x)}}
if(out.length)cache.set(k,out);return out.length?out:(cache.stale(k)||[])}
async function artistTracks(n){const l=await iSearchC(n,20,6*H);const k=norm(n).split(" ")[0];const f=l.filter(x=>norm(x.artist).includes(k));return f.length?f:l}

/* ===== Audius: lagu penuh 320 kbps ===== */
const HOSTS=["https://api.audius.co","https://discoveryprovider.audius.co","https://discoveryprovider2.audius.co","https://discoveryprovider3.audius.co"];
let AH=load("ah","");
async function moreHosts(){try{const j=await(await fetchT("https://api.audius.co",6000)).json();return(j.data||[]).filter(h=>/^https:\/\//.test(h))}catch(e){return[]}}
async function aud(path,params){const qs=new URLSearchParams({...params,app_name:APP});let err;
const attempt=async hs=>{for(const h of hs){try{const r=await fetchT(h+path+"?"+qs,7000);if(!r.ok)throw Error("HTTP "+r.status);const j=await r.json();if(!Array.isArray(j.data))throw Error("Respons tidak dikenal");if(h!==AH){AH=h;save("ah",h)}return j.data}catch(e){err=e}}return null};
let d=await attempt([...new Set([AH,...HOSTS].filter(Boolean))]);if(d)return d;
d=await attempt((await moreHosts()).slice(0,4));if(d)return d;
throw err||Error("Tidak bisa terhubung ke Audius")}
const mapA=r=>{if(!r||r.is_streamable===false||r.is_delete||!r.id)return null;const a=r.artwork||{};
return{id:"A:"+r.id,src:"audius",aid:r.id,title:r.title||"Tanpa judul",artist:r.user?.name||"Artis",img:a["480x480"]||a["1000x1000"]||a["150x150"]||"",th:a["150x150"]||a["480x480"]||"",link:r.permalink?"https://audius.co"+r.permalink:"",online:true}};
const audUrl=aid=>`${AH||HOSTS[0]}/v1/tracks/${aid}/stream?app_name=${APP}`;
const streamUrl=t=>t.src==="audius"?audUrl(t.aid):t.url;

/* Cari versi penuh sebuah lagu pratinjau di Audius; hasilnya diingat supaya tidak mencari ulang. */
let FU=load("fu",{});
async function fullOf(t){if(!t.prev||t.full||t.local)return t;
const f=FU[t.id];if(f)return{...t,full:true,url:audUrl(f)};if(f===0)return t;
try{const l=(await aud("/v1/tracks/search",{query:cleanTitle(t.title)+" "+t.artist,limit:6})).filter(r=>r&&r.is_streamable!==false&&!r.is_delete);
const nt=norm(t.title),k=norm(t.artist).split(" ")[0];
const hit=l.find(r=>norm(r.title)===nt&&(norm(r.user?.name).includes(k)||norm(t.artist).includes(norm(r.user?.name))&&norm(r.user?.name).length>2));
FU[t.id]=hit?hit.id:0;if(Object.keys(FU).length>400)FU=Object.fromEntries(Object.entries(FU).slice(-300));save("fu",FU);
return hit?{...t,full:true,url:audUrl(hit.id)}:t}catch(e){return t}}
const isFull=t=>t.src==="audius"||t.src==="jamendo"||t.local||t.full||!!FU[t.id];

/* ===== Jamendo (opsional) ===== */
async function jam(extra){const id=$("cid").value.trim();if(!id)return[];
const p=new URLSearchParams({client_id:id,format:"json",limit:"30",include:"lyrics",audioformat:$("fmt").value,imagesize:"500",...extra});
const j=await(await fetchT("https://api.jamendo.com/v3.0/tracks/?"+p)).json();if(j.headers.status!=="success")throw Error(j.headers.error_message);
return j.results.filter(r=>r.audio).map(r=>({id:"J:"+r.id,src:"jamendo",title:r.name,artist:r.artist_name,img:r.image||"",th:r.image||"",url:String(r.audio).replace(/^http:/,"https:"),lyrics:r.lyrics||"",link:/^https:/.test(r.shareurl||"")?r.shareurl:"",online:true}))}

/* ===== lirik: LRCLIB ===== */
const LY=new Map();
async function fetchLrc(t){if(t.lyrics)return{plainLyrics:t.lyrics,syncedLyrics:/\[\d+:\d+/.test(t.lyrics)?t.lyrics:""};
if(LY.has(t.id))return LY.get(t.id);
const ck="ly:"+(t.title||"")+"|"+(t.artist||"");try{const s=localStorage.getItem(ck);if(s){const o=JSON.parse(s);LY.set(t.id,o);return o}}catch(e){}
const ti=cleanTitle(t.title),ar=t.artist,ma=String(t.artist||"").split(/,|&| feat\.?| ft\.?| x /i)[0].trim();let res=null;
const fd=t.fd||0;
/* pilih versi lirik yang durasinya paling dekat dengan lagu penuh (LRCLIB menyimpan durasi tiap versi) */
const best=arr=>{const a=Array.isArray(arr)?arr:[];const sy=a.filter(r=>r.syncedLyrics);const pool=sy.length?sy:a.filter(r=>r.plainLyrics);if(!pool.length)return null;if(fd)pool.sort((x,y)=>Math.abs((x.duration||1e4)-fd)-Math.abs((y.duration||1e4)-fd));return pool[0]};
const tries=[async()=>fd?await jget(`https://lrclib.net/api/get?artist_name=${encodeURIComponent(ma)}&track_name=${encodeURIComponent(ti)}&album_name=${encodeURIComponent(t.album||"")}&duration=${fd}`,7000):null,
 async()=>{const j=await jget(`https://lrclib.net/api/get?artist_name=${encodeURIComponent(ar)}&track_name=${encodeURIComponent(ti)}`,7000);return j&&(j.syncedLyrics||j.plainLyrics)?j:null},
 async()=>ma!==ar?await jget(`https://lrclib.net/api/get?artist_name=${encodeURIComponent(ma)}&track_name=${encodeURIComponent(ti)}`,7000):null,
 async()=>best(await jget(`https://lrclib.net/api/search?track_name=${encodeURIComponent(ti)}&artist_name=${encodeURIComponent(ma)}`,7000)),
 async()=>best(await jget(`https://lrclib.net/api/search?q=${encodeURIComponent(ti+" "+ma)}`,7000)),
 async()=>best(await jget(`https://lrclib.net/api/search?q=${encodeURIComponent(ti)}`,7000)),
 async()=>{const j=await jget(`https://api.lyrics.ovh/v1/${encodeURIComponent(ma)}/${encodeURIComponent(ti)}`,7000);return j&&j.lyrics?{plainLyrics:j.lyrics}:null}];
const ps=tries.map(f=>f().catch(()=>null));for(const p of ps){const r=await p;if(r){res=r;break}}
LY.set(t.id,res);if(res&&(res.syncedLyrics||res.plainLyrics)){try{const ks=JSON.parse(localStorage.getItem("lyk")||"[]");ks.push(ck);while(ks.length>40)localStorage.removeItem(ks.shift());localStorage.setItem("lyk",JSON.stringify(ks));localStorage.setItem(ck,JSON.stringify(res))}catch(e){}}return res}
function parseLrc(s){const out=[];for(const line of String(s||"").split(/\r?\n/)){const m=[...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];if(!m.length)continue;const text=line.replace(/\[[^\]]*\]/g,"").trim();for(const x of m)out.push([+x[1]*60+ +x[2],text||"♪"])}return out.sort((a,b)=>a[0]-b[0])}

/* ===== warna dominan sampul (untuk latar dinamis) ===== */
const TC=new Map();
function hashColor(k){let h=0;for(const c of String(k))h=(h*31+c.charCodeAt(0))>>>0;return`hsl(${h%360} 45% 32%)`}
function tintOf(t){return new Promise(res=>{const key=t.id;if(TC.has(key))return res(TC.get(key));const src=t.th||t.img;
if(!src||src.startsWith("data:")||src.startsWith("/art/")){const c=hashColor(key);TC.set(key,c);return res(c)}
const im=new Image();im.crossOrigin="anonymous";const done=c=>{TC.set(key,c);res(c)};
im.onload=()=>{try{const cv=document.createElement("canvas");cv.width=cv.height=16;const x=cv.getContext("2d");x.drawImage(im,0,0,16,16);const d=x.getImageData(0,0,16,16).data;let r=0,g=0,b=0,w=0;
for(let i=0;i<d.length;i+=4){const mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]),s=mx?(mx-mn)/mx:0,wt=.15+s*s*3;r+=d[i]*wt;g+=d[i+1]*wt;b+=d[i+2]*wt;w+=wt}
r/=w;g/=w;b/=w;const k=Math.max(r,g,b),f=k>150?150/k:1;done(`rgb(${r*f|0} ${g*f|0} ${b*f|0})`)}catch(e){done(hashColor(key))}};
im.onerror=()=>done(hashColor(key));im.src=src;setTimeout(()=>{if(!TC.has(key))done(hashColor(key))},2500)})}
