"use strict";
/* ===== navigasi ===== */
const TABS=[["home","Beranda","home"],["search","Cari","search"],["library","Pustaka","lib"],["atur","Setelan","tune"]];
let curTab="home";
function tab(k){curTab=k;closePage();
$("nav").innerHTML=TABS.map(([i,n,p])=>`<button data-tab="${i}" aria-current="${i===k}">${ic(p)}<span>${n}</span></button>`).join("");
for(const[i]of TABS)$("t-"+i).hidden=i!==k;$("scroll").scrollTop=0;
if(k==="library")renderLibrary();if(k==="home")$("greet").textContent=greeting()}
window.goBack=()=>{if(sheetOpen){closeSheet();return true}
if(playerOpen()){if($("player").dataset.v!=="cover")setView("cover");else closePlayer();return true}
if(curPage){closePage();return true}
if(curTab==="home"&&chip!=="all"){setChip("all");return true}
if(curTab!=="home"){tab("home");return true}
return false};

/* ===== equalizer ===== */
const HZ=[60,230,910,3600,14000];let gains=load("eq",[0,0,0,0,0]);
const PRE={"Normal":[0,0,0,0,0],"Bass":[7,4,0,0,1],"Vokal":[-2,0,3,4,1],"Jernih":[0,-1,0,3,5],"Pop":[-1,2,4,2,-1],"Rock":[5,3,-1,3,5],"Jazz":[3,2,-2,2,4],"Akustik":[3,2,1,2,3]};
function eqMark(){const cur=JSON.stringify(gains),any=Object.values(PRE).some(v=>JSON.stringify(v)===cur);
document.querySelectorAll("#presets button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.preset==="Custom"?!any:JSON.stringify(PRE[b.dataset.preset])===cur))}
function applyEq(){save("eq",gains);if(window.Android&&Android.setEq)Android.setEq(JSON.stringify(gains));eqMark()}
function renderEq(){$("eq").innerHTML=HZ.map((f,i)=>`<label><input type="range" min="-10" max="10" step="1" value="${gains[i]}" data-band="${i}" aria-label="${f} Hz">${f>999?f/1000+"k":f}</label>`).join("")}

/* ===== klik ===== */
function jumpTo(name,i){const l=store.get(name);if(!l)return;const t=l[i];if(!t)return;
if(name==="loc"){playLocal(t.id);return}
if(name==="queue"){const k=queue.findIndex(x=>x.id===t.id);if(k<0)return;if(queue[k].local)playLocal(queue[k].id);else play(queue,k,ctxLabel);return}
playList(name,i,false)}
const mainArtist=s=>String(s||"").split(/,|&| feat\.?| ft\.?| x /i)[0].trim();
function toggleFav(t){if(!t||t.local)return;favs=isFav(t)?favs.filter(f=>f.id!==t.id):[...favs,slim(t)];persist();heart();if(curTab==="library"&&libTab==="pl")renderLibrary();if(curPage&&curPage.own)renderPage()}
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset,id=b.id;
const lyp=e.target.closest("[data-ly]");
if(d.tab)tab(d.tab);
else if(d.chip)setChip(d.chip);
else if(d.hero){playList(CH.length?"chart":"viral",0,d.hero==="1")}
else if(d.play!==undefined)jumpTo(d.play,+d.i);
else if(d.pall){playList(d.pall,0,d.shuf==="1")}
else if(d.more!==undefined){const t=(store.get(d.more)||[])[+d.i];if(t)more(t,d.more)}
else if(d.sfav!==undefined){toggleFav(target);closeSheet()}
else if(d.sadd!==undefined)addTo();
else if(d.to){addToList(d.to,target);closeSheet();if(curPage&&curPage.own)renderPage();if(curTab==="library")renderLibrary()}
else if(d.snew!==undefined)newPlaylist(n=>addToList(n,target));
else if(d.sart!==undefined){closeSheet();openArtist(mainArtist(target.artist))}
else if(d.srm!==undefined){const n=target_name.slice(3),l=n==="__fav"?favs:lists[n];if(l){const k=l.findIndex(x=>x.id===target.id);if(k>=0)l.splice(k,1);persist()}closeSheet();if(curPage)renderPage();heart()}
else if(d.sok!==undefined){const v=$("sname").value;nameCb&&nameCb(v)}
else if(d.mix!==undefined)openPage({title:"Campuran "+(+d.mix+1),sub:["Pagi cerah","Sore santai","Malam panjang"][+d.mix],name:"mix:"+d.mix,list:MIX[+d.mix]||[]});
else if(d.sug){$("q").value=d.sug;doSearch(d.sug)}
else if(d.pd)openDef(PLS.find(x=>x.id===d.pd));
else if(d.artist)openArtist(d.artist);
else if(d.openpl)openPl(d.openpl);
else if(d.newpl!==undefined)newPlaylist();
else if(d.pmenu!==undefined){const n=curPage.plname;openSheet(`<h3>${esc(plTitle(n))}</h3>`+opt(`data-exp="m3u" data-n="${esc(n)}"`,"dl","Ekspor M3U")+opt(`data-exp="csv" data-n="${esc(n)}"`,"dl","Ekspor CSV")+(n==="__fav"?"":opt(`data-ren="${esc(n)}"`,"edit","Ubah nama")+opt(`data-del="${esc(n)}"`,"trash","Hapus playlist","red")))}
else if(d.exp){exportList(d.n,d.exp);closeSheet()}
else if(d.ren){const old=d.ren;askName("Ubah nama",old,v=>{v=v.trim();if(!v||v===old)return closeSheet();if(v==="Disukai"||v==="__fav"||Object.hasOwn(lists,v))return snack("Nama tidak valid atau sudah dipakai");
const nl={};for(const k of Object.keys(lists))nl[k===old?v:k]=lists[k];lists=nl;persist();closeSheet();if(curPage){curPage.plname=v;curPage.title=v;curPage.name="pl:"+v;renderPage()}renderLibrary()})}
else if(d.del){delete lists[d.del];persist();closeSheet();closePage();renderLibrary()}
else if(d.ltab){libTab=d.ltab;save("libtab",libTab);renderLibrary()}
else if(d.perm!==undefined){if(window.Android&&Android.requestPermission)Android.requestPermission()}
else if(d.locall!==undefined)playLocal(undefined,d.locall==="1");
else if(d.locmore!==undefined)loadLocal(false);
else if(d.genre)openPage({title:d.gn,sub:"Genre",name:"g:"+d.genre,list:iSearchC(d.genre,40,6*H)});
else if(d.retry){d.retry==="home"?loadHome():doSearch($("q").value)}
else if(d.lt)lyTool(d.lt);
else if(d.sshare!==undefined){closeSheet();const t=target;if(!t)return;const txt=t.title+" - "+t.artist+(t.link?"\n"+t.link:"");if(window.Android&&Android.share)Android.share(txt);else if(navigator.share)navigator.share({text:txt}).catch(()=>{});else snack("Bagikan tersedia di aplikasi Android")}
else if(d.accent){setAccent(d.accent)}
else if(d.step)step(+d.step);
else if(d.v)setView(d.v);
else if(d.sleep!==undefined){setSleep(+d.sleep);if(sheetOpen)closeSheet()}
else if(d.preset){gains=[...(d.preset==="Custom"?load("eqc",[0,0,0,0,0]):PRE[d.preset])];renderEq();applyEq()}
else if(id==="mplay"||id==="pplay"||id==="vplay")toggle();
else if(id==="vback")setView("cover");else if(id==="vstyle")vCycle();else if(id==="vfont")vFontCycle();
else if(id==="wmon"){const on=!load("wmon",true);save("wmon",on);b.setAttribute("aria-pressed",on);b.textContent=on?"Watermark aktif":"Watermark mati";vWm()}
else if(id==="openp")openPlayer();else if(id==="closep")closePlayer();
else if(id==="pgback")closePage();
else if(id==="shuf"){shuffle=!shuffle;setModes();if(SPM)spModes();else if(NP)Android.nmode(shuffle,repeat)}
else if(id==="rep"){repeat=!repeat;setModes();if(SPM)spModes();else if(NP)Android.nmode(shuffle,repeat)}
else if(id==="spd")cycleSpeed();
else if(id==="bm")openSheet(`<h3>Lainnya</h3>`+opt("data-bmx=\"spd\"","note","Kecepatan putar: "+speedV()+"×")+opt("data-bmx=\"bs\"","moon","Timer tidur")+opt("data-bmx=\"rec\"","film","Rekam video lirik")+opt("data-bmx=\"card\"","lyr","Simpan kartu lirik (gambar)"));
else if(d.bmx!==undefined){closeSheet();if(d.bmx==="spd"){cycleSpeed()}else if(d.bmx==="bs")$("bs").click();else if(d.bmx==="rec")recAsk("lyrics");else lyCard()}
else if(id==="bs")openSheet(`<h3>Timer tidur</h3>`+[15,30,60,0].map(m=>opt(`data-sleep="${m}"`,"moon",m?m+" menit":"Matikan timer")).join(""));
else if(id==="fav")toggleFav(queue[at]);
else if(id==="pmore"){if(queue[at])more(queue[at],"player")}
else if(id==="newpl")newPlaylist();
else if(id==="tconn")testConn();
else if(id==="splogin")spLogin();else if(id==="splogout")spLogout()});
$("lyrs").addEventListener("click",e=>{const p=e.target.closest("[data-ly]");if(p&&lrc[+p.dataset.ly]){if(curDur>0&&curDur<=45)lySync(+p.dataset.ly);else seekTo(lrc[+p.dataset.ly][0])}});
$("veil").onclick=closeSheet;
$("seek").oninput=e=>{seeking=true;const f=e.target.value/1000;e.target.style.setProperty("--p",f*100+"%");$("cur").textContent=fmt(f*curDur)};
$("seek").onchange=e=>{seeking=false;const f=e.target.value/1000;if(SPM)spSeek(f*curDur*1000);else if(NP)Android.nseek(f);else if(B.duration)B.currentTime=f*B.duration};
$("eq").oninput=e=>{gains[+e.target.dataset.band]=+e.target.value;save("eqc",gains);applyEq()};
$("q").oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>doSearch(e.target.value),420)};
$("q").onkeydown=e=>{if(e.key==="Enter"){clearTimeout(qt);doSearch($("q").value);e.target.blur()}};
$("cid").value=load("cid","");$("fmt").value=load("fmt","mp32");
$("cid").onchange=()=>save("cid",$("cid").value.trim());$("fmt").onchange=()=>save("fmt",$("fmt").value);
async function testConn(){const o=$("tres");o.textContent="Menguji...";const t0=Date.now();try{const d=await aud("/v1/tracks/trending",{limit:3});o.textContent="Terhubung ke "+AH+", "+d.length+" lagu, "+(Date.now()-t0)+" ms."}catch(e){o.textContent="Gagal: "+(e.message||e)}}

/* geser ke bawah untuk menutup pemutar */
{let sy=null,dy=0;const pl=$("player");
for(const el of [$("ph"),$("cvwrap")]){
el.addEventListener("touchstart",e=>{sy=e.touches[0].clientY;dy=0},{passive:true});
el.addEventListener("touchmove",e=>{if(sy==null)return;dy=Math.max(0,e.touches[0].clientY-sy);pl.style.transition="none";pl.style.transform=`translateY(${dy}px)`},{passive:true});
el.addEventListener("touchend",()=>{if(sy==null)return;pl.style.transition="";if(dy>110)closePlayer();else pl.style.transform="";sy=null})}}

const ACC=[["Emas","#f4c35a"],["Koral","#ff7d72"],["Langit","#7db8f0"],["Sage","#9ccfae"],["Putih","#f2f2f7"]];
function setAccent(c){document.documentElement.style.setProperty("--gold",c);save("accent",c);document.querySelectorAll("[data-accent]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.accent===c))}
/* geser sampul ke kiri atau kanan untuk ganti lagu */
{let sx=0,sy=0;const el=$("cvwrap");el.addEventListener("touchstart",e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
el.addEventListener("touchend",e=>{const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.6)step(dx<0?1:-1)})}
/* ===== mulai ===== */
$("presets").innerHTML=[...Object.keys(PRE),"Custom"].map(n=>`<button data-preset="${n}" aria-pressed="false">${n}</button>`).join("");
$("sleep").innerHTML=[["0","Mati"],["15","15 menit"],["30","30 menit"],["60","1 jam"]].map(([v,n])=>`<button data-sleep="${v}" aria-pressed="false">${n}</button>`).join("");
$("shuf").innerHTML=ic("shuffle");$("rep").innerHTML=ic("repeat");$("bprev").innerHTML=ic("prev");$("bnext").innerHTML=ic("next");
$("bl").innerHTML=ic("lyr")+"Lirik";$("bv").innerHTML=ic("film")+"Video";$("vprev").innerHTML=ic("prev");$("vnext").innerHTML=ic("next");$("bq").innerHTML=ic("queue")+"Antrean";$("bm").innerHTML=ic("more")+"Lainnya";$("bs").innerHTML=ic("moon")+"Timer";
$("spd").dataset.v="1";$("spd").innerHTML='<b style="font-size:16px;line-height:22px">1×</b>Kecepatan';
$("sugs").innerHTML=["Bernadya","Tulus","Hindia","Mahalini","Juicy Luicy","Tiara Andini","Fourtwnty","Nadin Amizah"].map(n=>`<button class="chip" data-sug="${n}">${n}</button>`).join("");
$("wmt").value=load("wm","");$("wmt").oninput=e=>{save("wm",e.target.value.trim());vWm()};$("wmon").setAttribute("aria-pressed",load("wmon",true));$("wmon").textContent=load("wmon",true)?"Watermark aktif":"Watermark mati";
$("swatches").innerHTML=ACC.map(([n,c])=>`<button data-accent="${c}" style="--c:${c}" aria-label="${n}" aria-pressed="false"></button>`).join("");setAccent(load("accent","#f4c35a"));$("lyrs").style.setProperty("--ls",lySize);
$("cover").src=cover("gua");state();heart();renderEq();tab("home");initHome();loadHome();spInit();
if(window.Android&&Android.setEq)Android.setEq(JSON.stringify(gains));eqMark();if(window.Android&&Android.nsync)Android.nsync();

document.addEventListener("click",e=>{if(e.target.closest("button,.opt,.chip")&&navigator.vibrate)try{navigator.vibrate(8)}catch(_){}},true);
