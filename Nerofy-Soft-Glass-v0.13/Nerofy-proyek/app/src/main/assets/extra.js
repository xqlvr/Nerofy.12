"use strict";
/* ===== Pulau dinamis, gaya lirik, Mashup ===== */
const playingNow=()=>(NP||SPM)?npl:!B.paused;
/* ---------- gaya lirik ---------- */
const LST=[["classic","Klasik"],["center","Tengah"],["poster","Poster"],["neon","Neon"]];let lst=load("lst","classic");
function lyStyle(next){if(next){const i=LST.findIndex(x=>x[0]===lst);lst=LST[(i+1)%LST.length][0];save("lst",lst);snack("Gaya lirik: "+LST.find(x=>x[0]===lst)[1])}
if(!LST.some(x=>x[0]===lst))lst="classic";$("lyrs").dataset.st=lst;$("lst").textContent=LST.find(x=>x[0]===lst)[1];
if(next){lastLine=-2;lyricTick(vEst());const L=$("lyrs"),ps=L.children;if(lastLine>=0&&ps[lastLine]&&lst!=="poster")L.scrollTop=ps[lastLine].offsetTop-L.clientHeight*.32}}
lyStyle(false);
/* lirik biasa: jam halus (bukan menunggu laporan posisi) */
setInterval(()=>{if($("player").classList.contains("on")&&$("player").dataset.v==="lyrics"&&lrc.length)lyricTick(vEst()+.1)},110);
vWm();
/* ---------- pulau dinamis (native, di luar aplikasi) ---------- */
const diNative=()=>!!(window.Android&&Android.islandOk);
function diUi(){const st=$("dist"),pm=$("diperm"),b=$("diset");
if(!diNative()){st.textContent="Pulau dinamis hanya tersedia di aplikasi Android Nerofy.";pm.hidden=true;b.hidden=true;return}
const ok=Android.islandOk(),on=Android.islandOn();pm.hidden=ok;b.hidden=!ok;b.setAttribute("aria-pressed",on);b.textContent=on?"Pulau dinamis aktif":"Pulau dinamis mati";
st.textContent=ok?"Muncul di atas layar saat aplikasi ditutup: mengembang saat lagu berganti, ada tombol kontrol dan lirik.":"Perlu izin 'Tampil di atas aplikasi lain'. Ketuk tombol di bawah, lalu aktifkan Nerofy."}
$("diperm").addEventListener("click",()=>{if(diNative())Android.islandAsk()});
$("diset").addEventListener("click",()=>{if(!diNative())return;Android.islandSet(!Android.islandOn());diUi()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)diUi()});diUi();
/* kirim lirik ke pulau (waktu sudah dikurangi offset) */
let diKey="";setInterval(()=>{if(!diNative()||!Android.islandLyrics)return;const k=nowId+"|"+lrc.length+"|"+lyOff();if(k===diKey)return;diKey=k;const o=lyOff();try{Android.islandLyrics(JSON.stringify(lrc.map(x=>[+(x[0]-o).toFixed(2),x[1]])))}catch(e){}},1000);
/* panel pengaturan */
$("lytb").addEventListener("click",()=>$("player").classList.toggle("lto"));
$("vmenu").addEventListener("click",e=>{e.stopPropagation();const p=$("vpanel");p.hidden=!p.hidden;vShowUi()});
/* ---------- mashup ---------- */
const MA=new Audio(),MB=new Audio();MA.preload=MB.preload="auto";
const MX={a:null,b:null,la:[],lb:[],ka:-9,kb:-9,bal:.5,off:0,on:false,play:false,loop:true,res:[],slot:"a",iv:0,bg:load("mxbg","mix")};
const eqp=x=>[Math.cos(x*Math.PI/2),Math.sin(x*Math.PI/2)];
function mxUi(){$("mxplay").innerHTML=ic(MX.play?"pause":"play");$("mxloop").setAttribute("aria-pressed",MX.loop)}
function mxPhoto(){let d="";try{d=localStorage.getItem("mxbgimg")||""}catch(e){}return d}
function mxBgApply(){let m=MX.bg;if(m==="foto"&&!mxPhoto())m="mix";$("mx").dataset.bg=m;if(m==="foto")$("mxbgp").style.backgroundImage=`url("${mxPhoto()}")`;if(m==="mix")mxCollage()}
/* dua sampul digabung jadi satu latar: kiri A, kanan B, menyatu halus di tengah, lalu digelapkan */
function mxCollage(){const cv=$("mxbgc"),W=cv.width,H=cv.height,c=cv.getContext("2d");c.fillStyle="#000";c.fillRect(0,0,W,H);
const ld=t=>new Promise(r=>{if(!t)return r(null);const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=big(t)});
Promise.all([ld(MX.a),ld(MX.b)]).then(([ia,ib])=>{c.fillStyle="#000";c.fillRect(0,0,W,H);
const fit=(cx,im)=>{const s=Math.max(W/im.width,H/im.height),w=im.width*s,h=im.height*s;cx.drawImage(im,(W-w)/2,(H-h)/2,w,h)};
if(ia)fit(c,ia);
if(ib){const t=document.createElement("canvas");t.width=W;t.height=H;const x=t.getContext("2d");fit(x,ib);x.globalCompositeOperation="destination-in";const g=x.createLinearGradient(0,0,W,0);g.addColorStop(.3,"rgba(0,0,0,0)");g.addColorStop(.7,"rgba(0,0,0,1)");x.fillStyle=g;x.fillRect(0,0,W,H);c.drawImage(t,0,0)}
c.fillStyle="rgba(0,0,0,.5)";c.fillRect(0,0,W,H)})}
function mxSlotUi(s){const t=MX[s],im=$("mxi"+s),card=document.querySelector('[data-mxs="'+s+'"]');card.classList.toggle("has",!!t);
if(t)im.src=big(t);else im.removeAttribute("src");
$("mxt"+s).textContent=t?t.title:(s==="a"?"Lagu A":"Lagu B");$("mxa"+s).textContent=t?t.artist:""}
async function mxSet(s,t){try{t=await fullOf(t)}catch(e){}const u=streamUrl(t);if(!u)return snack("Lagu ini tidak punya audio yang bisa digabung");
MX[s]=t;(s==="a"?MA:MB).src=u;mxSlotUi(s);MX["l"+s]=[];MX["k"+s]=-9;
fetchLrc(t).then(r=>{if(MX[s]!==t)return;MX["l"+s]=r?.syncedLyrics?parseLrc(r.syncedLyrics):[]}).catch(()=>{});
if(MX.bg==="mix")mxCollage();
if(MX.a&&MX.b){if(MX.play){MA.currentTime=0;MB.currentTime=0;MA.play().catch(()=>{});MB.play().catch(()=>{})}else mxStart()}}
function mxOff(t,L,a){const v=load("lyoff",{})[t.id];if(v!==undefined)return v;return lyDef(L,a.duration)}
function mxStart(){if(!MX.a||!MX.b)return snack("Pilih dua lagu dulu");
if(playingNow())toggle();
MA.currentTime=0;MB.currentTime=Math.max(0,MX.off);MX.play=true;MA.play().catch(()=>snack("Audio tidak bisa diputar"));MB.play().catch(()=>{});mxUi()}
function mxPause(){MX.play=false;MA.pause();MB.pause();mxUi()}
function mxTick(){if(!MX.on)return;const ad=MA.duration||30,bd=MB.duration||30;const [vA,vB]=eqp(MX.bal);let prog=0;
if(MX.play){const want=MA.currentTime+MX.off;
 if(want<0||want>bd-.15){if(!MB.paused)MB.pause()}else{if(MB.paused&&!MA.paused)MB.play().catch(()=>{});if(Math.abs(MB.currentTime-want)>.45)MB.currentTime=want}
 if(MA.ended||MA.currentTime>=ad-.12){if(MX.loop){MA.currentTime=0;MB.currentTime=Math.max(0,MX.off);MA.play().catch(()=>{});MB.play().catch(()=>{})}else{mxPause();MA.currentTime=0;MB.currentTime=0}}
 prog=MA.currentTime/ad}
MA.volume=Math.max(0,Math.min(1,vA));MB.volume=Math.max(0,Math.min(1,vB));
$("mxprog").style.width=(prog*100).toFixed(2)+"%";
const upd=(s,el,aud,v)=>{const L=MX["l"+s],t=MX[s];if(!L.length||!t){el.textContent="";return}
 const p=aud.currentTime+mxOff(t,L,aud)+.12;let k=-1;while(k+1<L.length&&L[k+1][0]<=p)k++;
 if(k!==MX["k"+s]){MX["k"+s]=k;el.textContent=k>=0?L[k][1]:"";el.classList.remove("pop");void el.offsetWidth;el.classList.add("pop")}
 el.style.opacity=v>.05?.4+.6*Math.min(1,v/.7):0};
upd("a",$("mxla"),MA,vA);upd("b",$("mxlb"),MB,vB)}
function mxShift(s){const L=MX["l"+s],t=MX[s],a=s==="a"?MA:MB;if(!L.length||!t)return;const k=Math.min(L.length-1,Math.max(0,MX["k"+s])+1);
const o=load("lyoff",{});o[t.id]=Math.round((L[k][0]-a.currentTime-.12)*10)/10;save("lyoff",o);MX["k"+s]=-9;snack("Lirik digeser satu baris")}
function mxOpen(){$("mx").hidden=false;document.body.classList.add("mxon");MX.on=true;mxUi();mxSlotUi("a");mxSlotUi("b");vWm();mxBgApply();clearInterval(MX.iv);MX.iv=setInterval(mxTick,90)}
function mxClose(){mxPause();MX.on=false;$("mx").hidden=true;document.body.classList.remove("mxon");clearInterval(MX.iv)}
$("mxopen").addEventListener("click",mxOpen);$("mxback").addEventListener("click",mxClose);
$("mxplay").addEventListener("click",()=>{if(MX.play)mxPause();else if(MA.currentTime>0&&MX.a&&MX.b){if(playingNow())toggle();MX.play=true;MA.play().catch(()=>{});MB.play().catch(()=>{});mxUi()}else mxStart()});
$("mxloop").addEventListener("click",()=>{MX.loop=!MX.loop;mxUi()});
$("mx").addEventListener("click",e=>{const s=e.target.closest("[data-mxs]");if(s){MX.slot=s.dataset.mxs;mxPicker();return}
if(e.target.id==="mxla")mxShift("a");if(e.target.id==="mxlb")mxShift("b")});
/* latar */
$("mxbgb").addEventListener("click",()=>openSheet(`<div class="sh"><h2>Latar</h2></div><button class="mxopt" data-mxbg="mix" aria-pressed="${MX.bg==="mix"}">Gabungan sampul kedua lagu</button><button class="mxopt" data-mxbg="foto" aria-pressed="${MX.bg==="foto"}">Foto dari galeri</button><button class="mxopt" data-mxbg="off" aria-pressed="${MX.bg==="off"}">Hitam polos</button>`));
document.addEventListener("click",e=>{const b=e.target.closest("[data-mxbg]");if(!b)return;const m=b.dataset.mxbg;closeSheet();
if(m==="foto"){$("mxfile").value="";$("mxfile").click();return}
MX.bg=m;save("mxbg",m);mxBgApply()});
$("mxfile").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const im=new Image(),u=URL.createObjectURL(f);
im.onload=()=>{const s=Math.min(1,1080/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*s;c.height=im.height*s;c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
try{localStorage.setItem("mxbgimg",c.toDataURL("image/jpeg",.82));MX.bg="foto";save("mxbg","foto");mxBgApply();snack("Latar foto dipasang")}catch(x){snack("Foto terlalu besar untuk disimpan")}};
im.onerror=()=>snack("Gambar tidak bisa dibuka");im.src=u});
/* campur: keseimbangan dan geser B */
function mxMixSheet(){openSheet(`<div class="sh"><h2>Campur</h2></div><div class="mxmix"><label>Keseimbangan: lagu A ke lagu B</label><input type="range" id="mxbal2" min="0" max="100" value="${Math.round(MX.bal*100)}" aria-label="Keseimbangan"><label>Geser lagu B terhadap A</label><div class="o"><button data-mxo="-1">−1 dtk</button><b id="mxbo">${MX.off>0?"+":""}${MX.off} dtk</b><button data-mxo="1">+1 dtk</button></div></div>`)}
$("mxmixb").addEventListener("click",mxMixSheet);
document.addEventListener("input",e=>{if(e.target.id==="mxbal2")MX.bal=e.target.value/100});
document.addEventListener("click",e=>{const b=e.target.closest("[data-mxo]");if(!b)return;MX.off=Math.max(-12,Math.min(12,MX.off+(+b.dataset.mxo)));const o=$("mxbo");if(o)o.textContent=(MX.off>0?"+":"")+MX.off+" dtk"});
function mxPicker(){openSheet(`<div class="sh"><h2>Pilih lagu ${MX.slot.toUpperCase()}</h2></div><input class="fld" id="mxq" type="search" placeholder="Cari lagu atau artis" aria-label="Cari lagu" autocomplete="off"><div id="mxres" style="margin-top:8px;max-height:52vh;overflow-y:auto"></div>`);setTimeout(()=>{const q=$("mxq");if(q)q.focus()},350)}
let mxQt;document.addEventListener("input",e=>{if(e.target.id!=="mxq")return;clearTimeout(mxQt);const v=e.target.value.trim();if(v.length<2)return;mxQt=setTimeout(async()=>{let l=[];try{l=await iSearchC(v,12)}catch(x){}MX.res=l;const r=$("mxres");if(!r)return;r.innerHTML=l.length?l.map((t,i)=>`<button class="mxr" data-mxp="${i}"><img src="${esc(thumb(t))}" alt=""><span><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></span></button>`).join(""):'<p class="m">Tidak ada hasil.</p>'},350)});
document.addEventListener("click",e=>{const b=e.target.closest("[data-mxp]");if(!b)return;const t=MX.res[+b.dataset.mxp];closeSheet();if(t)mxSet(MX.slot,t)});
