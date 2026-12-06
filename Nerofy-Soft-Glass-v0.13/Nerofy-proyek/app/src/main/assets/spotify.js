"use strict";
/* ===== Spotify: kendali pemutaran lewat Web API (butuh Premium + aplikasi Spotify terpasang) =====
   Nerofy tidak memutar audio Spotify sendiri: aplikasi Spotify yang memutar, Nerofy memerintah dan menampilkan. */
let SPM=false,spPos=0,spDur=0,spStamp=0,spPoll=null,spAnim=null,spSrc=null;
let SPU=load("spu",{});
const spOn=()=>!!(window.Android&&Android.spConnected&&Android.spConnected());
async function spApi(method,path,body){
  const tk=Android.spToken();if(!tk)throw Object.assign(Error("Belum terhubung ke Spotify"),{status:401});
  const r=await fetchT("https://api.spotify.com"+path,9000,{method,headers:{Authorization:"Bearer "+tk,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined});
  if(r.status===204||r.status===202)return null;
  if(!r.ok){let m="";try{m=(await r.json()).error?.message||""}catch(e){}throw Object.assign(Error(m||"HTTP "+r.status),{status:r.status})}
  const t=await r.text();return t?JSON.parse(t):null}
const spMap=r=>({id:"S:"+r.id,src:"spotify",sid:r.id,uri:r.uri,title:r.name,artist:(r.artists||[]).map(a=>a.name).join(", "),album:r.album?.name||"",
  img:r.album?.images?.[0]?.url||"",th:(r.album?.images?.[1]||r.album?.images?.[0]||{}).url||"",link:r.external_urls?.spotify||"",online:true,full:true});
async function spSearch(q){const j=await spApi("GET","/v1/search?type=track&limit=20&market=ID&q="+encodeURIComponent(q));return(j?.tracks?.items||[]).map(spMap)}
/* cocokkan lagu dari sumber mana pun (Apple, Audius) ke URI Spotify; hasil diingat */
async function spFind(t){if(t.uri)return t.uri;const c=SPU[t.id];if(c)return c;if(c===0)return null;
  try{const j=await spApi("GET","/v1/search?type=track&limit=6&market=ID&q="+encodeURIComponent(`track:${cleanTitle(t.title)} artist:${mainArtist(t.artist)}`));
  const nt=norm(cleanTitle(t.title)),k=norm(mainArtist(t.artist)).split(" ")[0],its=j?.tracks?.items||[];
  const ok=x=>norm((x.artists||[]).map(a=>a.name).join(" ")).includes(k);
  const hit=its.find(x=>norm(cleanTitle(x.name))===nt&&ok(x))||its.find(x=>norm(x.name).includes(nt)&&ok(x));
  SPU[t.id]=hit?hit.uri:0;if(Object.keys(SPU).length>600)SPU=Object.fromEntries(Object.entries(SPU).slice(-400));save("spu",SPU);return hit?hit.uri:null}
  catch(e){return null}}
async function spPut(uris,retry=true){
  try{await spApi("PUT","/v1/me/player/play",{uris});return true}
  catch(e){if(e.status===404){Android.spOpen();snack("Spotify dibuka. Kembali ke Nerofy lalu putar lagi.");return false}
    if(e.status===403)snack("Butuh Spotify Premium untuk memutar dari Nerofy.");
    else if(e.status===401)snack("Sesi Spotify habis. Hubungkan ulang di Setelan.");
    else if(e.status===429)snack("Spotify membatasi permintaan. Coba lagi sebentar lagi.");
    else snack("Spotify: "+(e.message||"gagal memutar"));
    return false}}
/* false = tidak ada yang cocok, kembali ke pratinjau; true = sudah ditangani */
async function spPlayList(list,i,my){
  {const seg=list.slice(i,i+20),uris=await pool(seg.map(t=>()=>spFind(t)),6);if(my!==playSeq)return true;
  const q=[];seg.forEach((t,k)=>{if(uris[k])q.push(t.uri?t:{...t,uri:uris[k]})});
  if(!q.length){snack("Lagu ini tidak ada di Spotify, memutar pratinjau.");return false}
  if(NP){try{Android.nstop()}catch(e){}NP=false}B.pause();
  if(my!==playSeq)return true;const ok=await spPut(q.map(t=>t.uri));if(!ok){buf=false;npl=false;state();return true}
  SPM=true;queue=q;at=0;spSrc={list,next:i+20,label:ctxLabel};
  if(shuffle||repeat)spModes();
  show(q[0]);state();spStartPoll();return true}}
function spStartPoll(){spStopPoll();spPoll=setInterval(spTick,1600);spAnim=setInterval(()=>{if(!SPM||!spDur)return;setPos((spPos+(npl?Date.now()-spStamp:0))/1000,spDur/1000)},300);setTimeout(spTick,700)}
function spStopPoll(){clearInterval(spPoll);clearInterval(spAnim);spPoll=spAnim=null}
async function spTick(){if(!SPM)return;
  try{const j=await spApi("GET","/v1/me/player?market=ID");if(!SPM)return;if(!j||!j.item){return}
  npl=!!j.is_playing;buf=false;spPos=j.progress_ms||0;spDur=j.item.duration_ms||0;spStamp=Date.now();
  const k=queue.findIndex(x=>x.uri===j.item.uri);if(k>=0&&queue[k].id!==nowId){at=k;show(queue[k])}
  state();spMore()}catch(e){if(e.status===401){snack("Sesi Spotify habis. Hubungkan ulang di Setelan.");spLeave()}}}
/* tahap berikutnya: kalau lagu terakhir di antrean hampir habis dan sumbernya masih punya lagu, lanjutkan */
let spMoreBusy=false;
async function spMore(){if(spMoreBusy||!spSrc||spSrc.next>=spSrc.list.length||at<queue.length-1||!spDur||spDur-spPos>9000)return;
  spMoreBusy=true;try{const seg=spSrc.list.slice(spSrc.next,spSrc.next+20);spSrc.next+=20;
  const uris=await pool(seg.map(t=>()=>spFind(t)),6),q=[];seg.forEach((t,k)=>{if(uris[k])q.push(t.uri?t:{...t,uri:uris[k]})});
  if(q.length&&SPM&&await spPut(q.map(t=>t.uri))){queue=q;at=0;show(q[0])}}finally{spMoreBusy=false}}
function spLeave(){if(!SPM)return;SPM=false;spStopPoll();spSrc=null;spApi("PUT","/v1/me/player/pause").catch(()=>{})}
const spCall=(m,p)=>spApi(m,p).catch(e=>{snack(e.status===404?"Tidak ada perangkat Spotify aktif. Buka aplikasi Spotify.":"Spotify: "+(e.message||"gagal"))});
async function spToggle(){if(npl){npl=false;state();await spCall("PUT","/v1/me/player/pause")}else{npl=true;spStamp=Date.now();state();await spCall("PUT","/v1/me/player/play")}}
const spPause=()=>{npl=false;state();return spCall("PUT","/v1/me/player/pause")};
async function spNext(){await spCall("POST","/v1/me/player/next");setTimeout(spTick,500)}
async function spPrev(){await spCall("POST","/v1/me/player/previous");setTimeout(spTick,500)}
async function spSeek(ms){spPos=Math.max(0,Math.round(ms));spStamp=Date.now();await spCall("PUT","/v1/me/player/seek?position_ms="+spPos)}
async function spModes(){await spCall("PUT","/v1/me/player/shuffle?state="+!!shuffle);await spCall("PUT","/v1/me/player/repeat?state="+(repeat?"track":"off"))}
/* ===== login dan tampilan ===== */
function spRender(){const on=spOn();$("spst").textContent=on?"Terhubung. Lagu dari Beranda, Cari, dan playlist diputar penuh lewat Spotify.":"Belum terhubung. Hubungkan untuk memutar lagu penuh.";
  $("splogin").textContent=on?"Hubungkan ulang":"Hubungkan";$("splogout").hidden=!on;$("spbanner").hidden=on||!(window.Android&&Android.spLogin);
  if(document.querySelector(".tr"))document.querySelectorAll(".tr .bd").forEach(b=>{if(on)b.remove()})}
function spInit(){if(SPOTIFY_CLIENT_ID){$("spcid").hidden=true;$("spsetup").hidden=true}if(window.Android&&Android.spClientId){$("spcid").value=Android.spClientId()||load("spcid","")}else $("spcard").hidden=true;spRender()}
function spLogin(){if(!window.Android||!Android.spLogin){snack("Tersedia di aplikasi Android Nerofy");return}const v=SPOTIFY_CLIENT_ID||$("spcid").value.trim();save("spcid",v);Android.spLogin(v)}
function spLogout(){spLeave();Android.spLogout();spRender();snack("Spotify diputuskan");if(curTab==="home")initHome(),loadHome()}
function spAuthDone(m){if(m.ok){snack("Spotify terhubung");spRender();if(curTab==="home"){initHome();loadHome()}}else snack(m.msg||"Gagal terhubung ke Spotify")}
