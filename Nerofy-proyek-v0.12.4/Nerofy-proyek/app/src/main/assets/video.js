"use strict";
/* ===== Video lirik: latar sinematik bergerak + lirik muncul kata demi kata + watermark ===== */
const VST=[["rain","Hujan malam"],["snow","Salju"],["dusk","Senja"],["neon","Neon"],["clean","Sampul"]];
let vst=load("vst","rain"),vRaf=0,vParts=[],vW=0,vH=0,vT=0,vIdle=0,vWake=null,vCur=null,curPos=0;
const vOn=()=>$("player").dataset.v==="video";
const wmText=()=>load("wm","")||WATERMARK_TEXT;
function vWm(){const on=load("wmon",true);$("vwm").hidden=!on;$("vwmt").textContent=wmText();$("lwm").hidden=!on;$("lwmt").textContent=wmText();$("mxwm").hidden=!on;$("mxwmt").textContent=wmText()}
function vApplyStyle(){if(!VST.some(x=>x[0]===vst))vst="rain";$("vl").dataset.s=vst;$("vstyle").textContent=VST.find(x=>x[0]===vst)[1];vInitParts()}
const R=Math.random;
function vNew(init){const W=vW||390,H=vH||844;
if(vst==="rain")return{x:R()*(W+160)-40,y:init?R()*H:-40,l:14+R()*26,v:700+R()*600,a:.1+R()*.32};
if(vst==="snow")return{x:R()*W,y:init?R()*H:-10,r:1+R()*2.8,v:28+R()*70,ph:R()*6.28,a:.35+R()*.55};
return{x:R()*W,y:init?R()*H:H+40,r:8+R()*34,v:6+R()*20,ph:R()*6.28,a:.05+R()*.13,h:vst==="neon"?R()<.5?200:300:vst==="dusk"?20+R()*30:40}}
function vInitParts(){const cv=$("vcv");if(!cv.clientWidth)return;const dpr=Math.min(window.devicePixelRatio||1,1.5);vW=cv.clientWidth;vH=cv.clientHeight;cv.width=vW*dpr;cv.height=vH*dpr;cv.getContext("2d").setTransform(dpr,0,0,dpr,0,0);
vParts=Array.from({length:vst==="rain"?55:vst==="snow"?45:12},()=>vNew(true))}
function vEst(){const pl=(NP||SPM)?npl:!B.paused;let p=curPos;if(pl&&posAt)p+=Math.min(1.2,(performance.now()-posAt)/1e3)*speedV();return p}
function vSyncLine(){if(!lrc.length)return;const s=vEst()+lyOff()+.12;let k=-1;if(lySynced())while(k+1<lrc.length&&lrc[k+1][0]<=s)k++;if(k!==vCur)vLine(k)}
function vFrame(ts){vRaf=requestAnimationFrame(vFrame);vSyncLine();if(ts-vT<30)return;const dt=Math.min(.06,(ts-vT)/1e3||.033);vT=ts;const c=$("vcv").getContext("2d");c.clearRect(0,0,vW,vH);
for(let i=0;i<vParts.length;i++){const p=vParts[i];
 if(vst==="rain"){p.y+=p.v*dt;p.x-=p.v*dt*.16;if(p.y>vH+40||p.x<-60)vParts[i]=vNew(false);c.strokeStyle=`rgba(190,215,255,${p.a})`;c.lineWidth=1;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.l*.16,p.y-p.l);c.stroke()}
 else if(vst==="snow"){p.y+=p.v*dt;p.ph+=dt*1.2;p.x+=Math.sin(p.ph)*12*dt;if(p.y>vH+10)vParts[i]=vNew(false);c.fillStyle=`rgba(255,255,255,${p.a})`;c.beginPath();c.arc(p.x,p.y,p.r,0,6.283);c.fill()}
 else{p.y-=p.v*dt;p.ph+=dt*.6;p.x+=Math.sin(p.ph)*9*dt;if(p.y<-60)vParts[i]=vNew(false);c.fillStyle=`hsla(${p.h},95%,70%,${p.a*.8})`;c.beginPath();c.arc(p.x,p.y,p.r,0,6.283);c.fill()}}}
function vSong(t){if(!t)return;$("vl").style.setProperty("--vc",`url("${big(t).replace(/"/g,"%22")}")`);$("vsong").textContent=cleanTitle(t.title)+" - "+mainArtist(t.artist)}
/* satu baris lirik: kata muncul bergantian, baris lama memudar */
function vLine(k,force){const box=$("vline");const hint=k<0&&lrc.length&&!lySynced();const txt=k>=0&&lrc[k]?lrc[k][1]:hint?"Lagu pratinjau 30 dtk dipotong dari tengah lagu. Ketuk Atur, lalu geser Lirik ◀ ▶ sampai pas.":"";if(!force&&vCur===k)return;vCur=k;
box.querySelectorAll(".vl:not(.out)").forEach(e=>{e.classList.add("out");setTimeout(()=>e.remove(),420)});
if(!txt)return;const d=document.createElement("div");d.className="vl";
d.innerHTML=hint?`<span style="font-size:.55em;opacity:.8;font-weight:600;animation-delay:0s">${esc(txt)}</span>`:txt==="♪"?'<span style="font-size:1.3em">♪</span>':txt.split(/\s+/).map((w,i)=>`<span style="animation-delay:${Math.min(i*40,360)}ms">${esc(w)}</span>`).join("");box.appendChild(d)}
function vRenderNow(){if(!vOn())return;const t=queue[at];vSong(t);vCur=-9;
if(!lrc.length){const box=$("vline");box.querySelectorAll(".vl").forEach(e=>e.remove());const d=document.createElement("div");d.className="vl";const tx=$("lyrs").textContent;d.innerHTML=lyrFor===(t&&t.id)&&tx.includes("belum tersedia")?'<span style="font-size:.62em;opacity:.8;font-weight:600;animation-delay:0s">Lirik belum tersedia untuk lagu ini</span>':tx.includes("Memuat")?'<span style="font-size:.62em;opacity:.7;font-weight:600;animation-delay:0s">Memuat lirik...</span>':"";box.appendChild(d);return}
let k=-1;const cp=vEst()+lyOff()+.12;if(lySynced())while(k+1<lrc.length&&lrc[k+1][0]<=cp)k++;vLine(k,true)}
function vOnLyrics(){if(vOn())vRenderNow()}
function vProg(f){const p=$("vprog");if(p)p.style.width=f*100+"%"}
function vShowUi(){$("vl").classList.remove("clean");clearTimeout(vIdle);vIdle=setTimeout(()=>{if(vOn())$("vl").classList.add("clean")},4500)}
function vStart(){try{if(curDur>0&&curDur<=45&&load("lyoff",{})[nowId]===undefined&&!window.__vh){window.__vh=1;snack("Lagu pratinjau 30 dtk: ketuk Atur, lalu geser lirik ◀ ▶ sampai pas")}}catch(e){}vMediaApply();vApplyStyle();vApplyFont();vWm();vRenderNow();vShowUi();cancelAnimationFrame(vRaf);vT=performance.now();vRaf=requestAnimationFrame(vFrame);
try{navigator.wakeLock&&navigator.wakeLock.request("screen").then(l=>vWake=l).catch(()=>{})}catch(e){}}
function vStop(){try{$("vmedia").pause()}catch(e){}cancelAnimationFrame(vRaf);vRaf=0;clearTimeout(vIdle);try{vWake&&vWake.release();vWake=null}catch(e){}}
const VF=[["bold","Tebal"],["serif","Serif"],["thin","Tipis"]];let vfont=load("vfont","bold");
function vFontCycle(){const i=VF.findIndex(x=>x[0]===vfont);vfont=VF[(i+1)%3][0];save("vfont",vfont);vApplyFont();vShowUi()}
function vApplyFont(){if(!VF.some(x=>x[0]===vfont))vfont="bold";$("vl").dataset.f=vfont;$("vfont").textContent=VF.find(x=>x[0]===vfont)[1]}
function vCycle(){const i=VST.findIndex(x=>x[0]===vst);vst=VST[(i+1)%VST.length][0];save("vst",vst);vApplyStyle();vShowUi()}
document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelAnimationFrame(vRaf);else if(vOn()&&$("player").classList.contains("on")){vT=performance.now();vRaf=requestAnimationFrame(vFrame)}});
window.addEventListener("resize",()=>{if(vOn())vInitParts()});
$("vl").addEventListener("click",e=>{if(e.target.closest("button"))return vShowUi();if($("vl").classList.contains("clean"))vShowUi();else{clearTimeout(vIdle);$("vl").classList.add("clean")}});

/* latar sendiri: foto atau video dari galeri */
let vUrl="";
function vMediaApply(){const m=$("vmedia"),vl=$("vl");let img="";try{img=localStorage.getItem("vbgimg")||""}catch(e){}
const src=vUrl||img;vl.dataset.c=src?"1":"0";$("vbgclr").hidden=!src;
if(!src){m.pause();m.removeAttribute("src");return}
if(m.dataset.s!==src.slice(-40)+src.length){m.dataset.s=src.slice(-40)+src.length;if(src.startsWith("data:image")){m.removeAttribute("src");m.poster=src}else{m.removeAttribute("poster");m.src=src}}
if(vOn()&&vUrl)m.play().catch(()=>{})}
$("vbgset").addEventListener("click",()=>{$("vfile").value="";$("vfile").click();vShowUi()});
$("vbgclr").addEventListener("click",()=>{try{localStorage.removeItem("vbgimg")}catch(e){}if(vUrl){try{URL.revokeObjectURL(vUrl)}catch(e){}vUrl=""}$("vmedia").dataset.s="";vMediaApply();snack("Latar dikembalikan ke sampul")});
$("vfile").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const m=$("vmedia");
if(vUrl){try{URL.revokeObjectURL(vUrl)}catch(x){}vUrl=""}
if(f.type.startsWith("video/")){vUrl=URL.createObjectURL(f);try{localStorage.removeItem("vbgimg")}catch(x){}m.dataset.s="";vMediaApply();snack("Latar video dipasang (sampai aplikasi ditutup)");return}
const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{const s=Math.min(1,1080/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*s;c.height=im.height*s;c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
const d=c.toDataURL("image/jpeg",.82);let ok=true;try{localStorage.setItem("vbgimg",d)}catch(x){ok=false}
if(!ok){vUrl=d}m.dataset.s="";vMediaApply();snack("Latar dipasang")};im.onerror=()=>snack("Gambar tidak bisa dibuka");im.src=u});

/* geser baris untuk lagu pratinjau 30 dtk (potongan tengah lagu) */
function vShift(d){if(!lrc.length)return;const k=Math.max(0,Math.min(lrc.length-1,(vCur<0?-1:vCur)+d));lySync(k);vLine(k,true)}
$("vlm").addEventListener("click",()=>{vShift(-1);vShowUi()});$("vlp").addEventListener("click",()=>{vShift(1);vShowUi()});
