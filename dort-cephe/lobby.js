"use strict";
// the sound is woken by the very tap that starts the game (phones allow sound only after a touch): the game then plays from its first second
addEventListener('pointerdown',()=>{try{if(window.__AC||window.__ACdone)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const c=new AC();const b=c.createBuffer(1,1,22050),s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start(0);c.resume().catch(()=>{});window.__AC=c;window.__ACdone=1}catch(e){}},true);
/* Matchmaking: open the link, press OYNA. No account needed. */
(function(){
const SB_URL='https://nddrlxchgftfkatvjars.supabase.co',SB_KEY='sb_publishable_UPrbICwh6Zm6bAGalUPPUw_oo9asXec';
const FILL_MS=20000;let MAXP=4;
const $=id=>document.getElementById(id);
const sb=(window.ARENA_TEST&&window.ARENA_TEST.client)||window.supabase.createClient(SB_URL,SB_KEY,{realtime:{params:{eventsPerSecond:30}}});
// a new match picked from the in-game settings comes back here and starts straight away, same players, same ids
let AUTO=null;try{AUTO=JSON.parse(sessionStorage.getItem('cephe_auto')||'null');sessionStorage.removeItem('cephe_auto')}catch(e){}
let id=AUTO&&typeof AUTO.id==='string'?AUTO.id:Math.random().toString(36).slice(2,12);
const Q=new URLSearchParams(location.search),invite=Q.get('oda');
let duel=Q.get('m')==='2',big=Q.get('m')==='big',kara=false;     // the land war is shelved for now: no card on the menu, no link opens it
try{if(!Q.get('m')&&localStorage.getItem('cephe_mod')==='big'){big=true;localStorage.removeItem('cephe_mod')}}catch(e){}
// the Big Map is set aside for a later game: it opens only from its own link (?m=big); the Dört Cephe menu shows just the castle war
if(!big&&$('m20'))$('m20').remove();else if(big&&$('mcK'))$('mcK').style.display='none';
// the time of day is chosen here, before the match, by whoever opens it: everyone in that match plays under the same sky
const TODN={gun:['☀️ Gündüz','☀️ Day'],aksam:['🌇 Akşam','🌇 Evening'],gece:['🌙 Gece','🌙 Night']};
let tod='gun';try{const g=localStorage.getItem('cephe_tod');if(TODN[g])tod=g}catch(e){}
function setTodL(t,keep){if(!TODN[t])return;tod=t;if(!keep)try{localStorage.setItem('cephe_tod',t)}catch(e){}for(const b of document.querySelectorAll('#lTod button'))b.classList.toggle('on',b.dataset.t===t)}
for(const b of document.querySelectorAll('#lTod button'))b.onclick=e=>{e.stopPropagation();setTodL(b.dataset.t)};setTodL(tod);
let ch=null,joinedAt=0,timer=null,started=false,code=null,host=false,lookT=0;
try{$('lName').value=localStorage.getItem('cephe_name')||''}catch(e){}
// the name stays as the player wrote it: saved as soon as it is typed (and kept in a cookie too, should storage be cleared)
if(!$('lName').value){const m=document.cookie.match(/(?:^|; )cephe_name=([^;]*)/);if(m)try{$('lName').value=decodeURIComponent(m[1])}catch(e){}}
if(!$('lName').value){$('lName').value='Oyuncu'+(100+Math.random()*900|0);try{localStorage.setItem('cephe_name',$('lName').value)}catch(e){}}
const keepName=()=>{const v=$('lName').value.trim().slice(0,12);if(!v)return;try{localStorage.setItem('cephe_name',v)}catch(e){}document.cookie='cephe_name='+encodeURIComponent(v)+';max-age=31536000;path=/;SameSite=Lax'};
$('lName').addEventListener('input',keepName);$('lName').addEventListener('change',keepName);keepName();
const nick=()=>($('lName').value.trim()||'Oyuncu').slice(0,12);
const err=m=>{$('lErr').textContent=m;$('lErr').hidden=!m};
// language: Turkish or English, remembered on this device
let LANG='tr';try{LANG=localStorage.getItem('cephe_dil')||(/^tr/i.test(navigator.language||'tr')?'tr':'en')}catch(e){}
const L=(t,e)=>LANG==='en'?e:t;
function applyLang(){
  window.LANG=LANG;document.documentElement.lang=LANG;
  for(const el of document.querySelectorAll('[data-en]')){if(el.dataset.tr==null)el.dataset.tr=el.textContent;el.textContent=LANG==='en'?el.dataset.en:el.dataset.tr}
  for(const b of document.querySelectorAll('#lLang button'))b.classList.toggle('on',b.dataset.l===LANG);
  $('eye').title=$('eye').ariaLabel=L('Ekranı gizle','Hide the HUD');
  if(typeof setMode==='function'&&$('m4'))setMode(duel,big,kara);
  if(window.__onl)window.__onl();
}

// how many people have the game open right now, shown at the top of the menu
let onl=null,onlAt='lobi';
function online(){try{if(onl||!sb.channel)return;onl=sb.channel('cephe-online',{config:{presence:{key:id}}});
  const show=()=>{try{const st=onl.presenceState();let n=0,g=0;for(const k in st){n++;if(st[k].some(x=>x&&x.at==='oyun'))g++}
    const el=$('lOnline');if(!el)return;el.hidden=n<1;el.textContent=L(`● ${n} kişi çevrimiçi`+(g?` · ${g} kişi oyunda`:''),`● ${n} online`+(g?` · ${g} in a match`:''))}catch(e){}};
  onl.on('presence',{event:'sync'},show).subscribe(s=>{if(s==='SUBSCRIBED')onlineAt(onlAt)});window.__onl=show}catch(e){}}
function onlineAt(at){onlAt=at;try{const r=onl&&onl.track({at});if(r&&r.catch)r.catch(()=>{})}catch(e){}}
online();
function players(){
  if(!ch)return[];
  const out=[];const st=ch.presenceState();
  for(const k in st){const p=st[k][0];if(p&&typeof p.t==='number')out.push({id:k,name:String(p.name||'Oyuncu').slice(0,12),t:p.t,host:!!p.host,duel:!!p.duel,big:!!p.big,kara:!!p.kara,tod:TODN[p.tod]?p.tod:'gun'})}
  return out.sort((a,b)=>(b.host-a.host)||a.t-b.t||(a.id<b.id?-1:1));
}
function draw(){
  const list=players(),box=$('lList');box.textContent='';
  // in a code room the host's mode rules: a friend who typed the code learns it from the host
  const h=code&&list.find(p=>p.host);if(h&&!host&&(duel!==h.duel||big!==h.big||kara!==h.kara))setMode(h.duel,h.big,h.kara);if(h&&!host&&h.tod!==tod)setTodL(h.tod,true)
  if(code&&!host&&!h&&Date.now()-lookT>8000){cancel();err(L('Bu kodla açık bir oda bulunamadı. Kodu kontrol et.','No open room with that code. Check the code.'));return}
  if(!list.some(p=>p.id===id))list.push({id,name:nick(),t:joinedAt,host});     // your own seat shows at once, before the server has echoed it back
  const seatsN=big?Math.min(MAXP,Math.max(list.length,1)):MAXP;
  for(let k=0;k<seatsN;k++){const p=list[k],d=document.createElement('div');d.className='slot'+(p?'':' empty')+(p&&p.id===id?' me':'');
    d.textContent=p?(k+1)+'. '+p.name+(p.host?L(' (oda kurucu)',' (host)'):'')+(p.id===id?L(' (sen)',' (you)'):''):(k+1)+'. '+L('bekleniyor…','waiting…');box.append(d)}
  const n=Math.min(list.length,MAXP),mine=list.findIndex(p=>p.id===id);
  $('lStatus').textContent=code?(mine>=MAXP?L('Oda dolu, kurucu başka oda açabilir.','The room is full.'):`${big?L('Büyük harita odası','Big map room'):kara?L('Kara Savaşı odası','Land War room'):duel?L('1v1 odası','1v1 room'):L('4 kişilik oda','4-player room')} · ${L(...TODN[code?tod:(list[0]&&list[0].tod)||tod])} · ${L('Oyuncular','Players')}: ${n}/${MAXP} · ${host?(n>=MAXP||big?L('Herkes geldi: Maçı başlat’a bas.','Everyone is in: press Start.'):L(`${MAXP} kişi olunca Maçı başlat çıkar.`,`Start appears when ${MAXP} are in.`)):L('Oda kurucusunun başlatmasını bekle.','Wait for the host to start.')}`):`${big?'':L(...TODN[tod])+' · '}${L('Rakip aranıyor…','Looking for opponents…')} ${n}/${MAXP} · ${big?'':L(`${MAXP} kişi olunca maç başlar`,`starts when ${MAXP} are in`)}`;
  $('lStart').hidden=!(code&&host&&list.length>=(big?2:MAXP));
}
function tryAuto(){
  if(code||started||!ch)return;
  const list=players();if(!list.length||list[0].id!==id)return;
  if(list.length>=MAXP||(big&&list.length>=1&&Date.now()-joinedAt>=FILL_MS))go(list.slice(0,MAXP));     // the big map fills up with computer fighters, so one person can start it
}
// in a duel the two players take opposite corners, so neither has a shorter road
const BOTN=()=>['Alp','Bora','Kaya','Tuna','Arda','Efe','Ayaz','Batu','Oğuz','Doruk','Kuzey','Atlas','Yiğit','Selim','Toprak','Çağan','Mete','Aras','Eren','Ilgaz'].sort(()=>Math.random()-.5).filter(n=>n!==nick());
// the land war is always four sides: empty seats are taken by the computer
const seats=list=>{const l=list.map(p=>({id:p.id,name:p.name,bot:p.bot}));if(kara){const N=BOTN();for(let i=l.length;i<4;i++)l.push({id:'b'+i,name:N[i],bot:i})}return duel?[l[0],l[1]]:l};
function go(list){
  const m={room:Math.random().toString(36).slice(2,12),players:seats(list),duel,big,kara,tod,seed:(Math.random()*4294967295)>>>0,t0:Date.now()+3500};
  ch.send({type:'broadcast',event:'go',payload:m});enter(m);
}
async function enter(m){
  if(started)return;
  const seat=Array.isArray(m.players)?m.players.findIndex(p=>p&&p.id===id):-1;
  if(seat<0)return;
  started=true;clearInterval(timer);
  try{if(ch){await ch.untrack();sb.removeChannel(ch)}}catch(e){}
  onlineAt(m.tutorial?'egitim':'oyun');
  window.ARENA={seat,id,room:String(m.room),players:m.players,sb,duel:!!m.duel,tutorial:!!m.tutorial,big:!!m.big,kara:false,diff:m.diff==null?1:m.diff|0,seed:m.seed>>>0,t0:+m.t0||0,rejoin:m.rejoin||null,tod:TODN[m.tod]?m.tod:'gun'};
  $('lStatus').textContent=L('Harita hazırlanıyor…','Preparing the map…');
  try{if(m.big){$('lobby').hidden=true;await import('./meydan/oyun.js?v=20261217a')}else{await import('./oyun.js?v=20261224b');$('lobby').hidden=true}}
  catch(e){console.error(e);err(L('Oyun yüklenemedi. Sayfayı yenile.','The game failed to load. Refresh the page.'))}
}
function join(name){
  err('');
  try{localStorage.setItem('cephe_name',nick())}catch(e){}
  $('lHome').hidden=true;$('lMode').hidden=true;$('lQueue').hidden=false;
  joinedAt=Date.now();
  ch=sb.channel('cephe-'+name+'-s83',{config:{broadcast:{self:false},presence:{key:id}}});
  ch.on('presence',{event:'sync'},draw).on('broadcast',{event:'go'},({payload})=>enter(payload||{}));
  ch.subscribe(s=>{
    if(s==='SUBSCRIBED')ch.track({name:nick(),t:joinedAt,host,duel,big,kara,tod});
    else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT')err(L('Sunucuya bağlanılamadı. İnternetini kontrol edip yeniden dene.',"Couldn't reach the server. Check your connection and try again."));
  });
  timer=setInterval(()=>{draw();tryAuto()},1000);
}
function cancel(){
  clearInterval(timer);if(ch){sb.removeChannel(ch);ch=null}
  code=null;host=false;history.replaceState(null,'',location.pathname);
  $('lQueue').hidden=true;$('lFriends').hidden=true;$('lHome').hidden=false;$('lMode').hidden=false;$('lShare').hidden=true;
}
// friends: one player opens a room and reads out its short code, the others type it in
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',newCode=()=>{let c='';const r=new Uint32Array(5);crypto.getRandomValues(r);for(const v of r)c+=ABC[v%ABC.length];return c};
const clean=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
function openRoom(c,asHost){
  code=clean(c);host=!!asHost;lookT=Date.now();err('');$('lFriends').hidden=true;
  $('lShare').hidden=!host;$('lCodeV').textContent=code;
  join('kod-'+code.toLowerCase());
}
// day players meet day players, evening evening, night night: each time of day has its own queue
$('lPlay').onclick=()=>join((big?'meydan-genel':kara?'kara-genel':duel?'teke-genel':'genel')+(big?'':'-'+tod));
const DIFFS=[['🌱','Acemi Er','Rookie','Yavaş düşünür, az saldırır. Öğrenmek için.','Slow and gentle. For learning.'],['⚔️','Yüzbaşı','Captain','Dengeli bir rakip.','A fair fight.'],['🔥','General','General','Hızlı, zengin, seni hedef alır.','Quick, rich, and comes for you.'],['💀','Mareşal','Marshal','En zorlayıcı: hepsi birleşip sana saldırır.','The hardest: they team up against you.']];
let diff=1;try{const v=+localStorage.getItem('cephe_zorluk');if(v>=0&&v<=3)diff=v}catch(e){}
function diffPick(){const box=$('lDiff');box.textContent='';const h=document.createElement('p');h.className='sub';h.textContent=L('Zorluk seç','Pick a difficulty');box.append(h);
  DIFFS.forEach(([ic,tr,en,dt,de],k)=>{const b=document.createElement('button');b.className='dbtn'+(k===diff?' on':'');b.innerHTML=`<b>${ic} ${L(tr,en)}</b><small>${L(dt,de)}</small>`;b.onclick=()=>{diff=k;try{localStorage.setItem('cephe_zorluk',k)}catch(e){}box.hidden=true;startBots()};box.append(b)});
  const x=document.createElement('button');x.textContent=L('Geri','Back');x.onclick=()=>{box.hidden=true;$('lHome').hidden=false;$('lMode').hidden=false};box.append(x);
  $('lHome').hidden=true;$('lMode').hidden=true;box.hidden=false}
$('lBots').onclick=()=>{if(big){startBots();return}diffPick()};
function startBots(){
  try{localStorage.setItem('cephe_name',nick())}catch(e){}
  $('lHome').hidden=true;$('lMode').hidden=true;$('lQueue').hidden=false;$('lCancel').hidden=true;
  if(big){enter({room:'mdnbot'+Math.random().toString(36).slice(2,10),big:true,seed:(Math.random()*4294967295)>>>0,t0:Date.now()+2500,players:[{id,name:nick()}]});return}
  const BN=['Alp','Bora','Kaya','Tuna','Arda','Efe','Ayaz','Batu','Oğuz','Doruk','Kuzey','Atlas','Yiğit','Selim','Toprak','Çağan','Mete','Aras','Eren','Ilgaz'].sort(()=>Math.random()-.5).filter(n=>n!==nick());
  if(kara){enter({room:'karabot'+Math.random().toString(36).slice(2,10),kara:true,seed:(Math.random()*4294967295)>>>0,players:[{id,name:nick()},{id:'b1',name:BN[0],bot:1},{id:'b2',name:BN[1],bot:2},{id:'b3',name:BN[2],bot:3}]});return}
  enter(duel?{room:'bot'+Math.random().toString(36).slice(2,10),duel:true,diff,tod,players:[{id,name:nick()},{id:'b1',name:BN[0],bot:1}]}
    :{room:'bot'+Math.random().toString(36).slice(2,10),diff,tod,players:[{id,name:nick()},{id:'b1',name:BN[0],bot:1},{id:'b2',name:BN[1],bot:2},{id:'b3',name:BN[2],bot:3}]});
}
$('lInvite').onclick=()=>{err('');$('lHome').hidden=true;$('lMode').hidden=true;$('lFriends').hidden=false;$('lCode').value=''};
$('lCreate').onclick=()=>{try{localStorage.setItem('cephe_name',nick())}catch(e){}openRoom(newCode(),true)};
const joinCode=()=>{const c=clean($('lCode').value);if(c.length<4){err(L('Arkadaşının verdiği oda kodunu yaz','Type the room code your friend gave you'));return}try{localStorage.setItem('cephe_name',nick())}catch(e){}openRoom(c,false)};
$('lJoin').onclick=joinCode;$('lCode').addEventListener('keydown',e=>{if(e.key==='Enter')joinCode()});
$('lBack').onclick=()=>{err('');$('lFriends').hidden=true;$('lHome').hidden=false;$('lMode').hidden=false};
$('lTut').onclick=()=>{
  try{localStorage.setItem('cephe_name',nick())}catch(e){}
  $('lHome').hidden=true;$('lMode').hidden=true;$('lQueue').hidden=false;$('lCancel').hidden=true;
  if(big){enter({room:'mdntut'+Math.random().toString(36).slice(2,8),big:true,tutorial:true,seed:20261130,t0:Date.now()+800,players:[{id,name:nick()}]});return}
  enter({room:'egitim'+Math.random().toString(36).slice(2,10),duel:true,tutorial:true,players:[{id,name:nick()},{id:'b1',name:L('Eğitim rakibi','Practice rival'),bot:1}]});
};
try{if(!localStorage.getItem('cephe_egitim'))$('lTut').classList.add('go')}catch(e){}
$('lCancel').onclick=cancel;
$('lStart').onclick=()=>{const l=players();if(l.length>=(big?2:MAXP))go(l.slice(0,MAXP))};
$('lCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(code);$('lCopy').textContent=L('Kopyalandı','Copied')}catch(e){}
};
// mode switch: four corners, or one against one
var lastDuel=false;
function setMode(d,b,k){if(!b&&!k)lastDuel=!!d;
  kara=!!k&&!b;duel=!!d&&!b&&!kara;big=!!b;MAXP=big?20:duel?2:4;$('m4').classList.toggle('on',!duel&&!big&&!kara);$('m2').classList.toggle('on',duel);if($('m20'))$('m20').classList.toggle('on',big);if($('mcK'))$('mcK').classList.toggle('on',!big&&!kara);if($('mKara'))$('mKara').classList.toggle('on',kara);if($('lTut')){$('lTut').hidden=false;$('lTut').textContent=big?L('Nasıl oynanır? (Büyük Harita eğitimi)','How to play (Big Map lesson)'):L('Nasıl oynanır? (kısa eğitim)','How to play (short lesson)');try{$('lTut').classList.toggle('go',!localStorage.getItem(big?'mdn_egitim':'cephe_egitim'))}catch(e){}}
  if(big){$('lBots').textContent=L('Yapay zekayla oyna (20 kişi)','Play with the computer (20)');$('lInvite').textContent=L('Arkadaşlarınla oyna','Play with friends');$('lPlay').textContent=L('OYNA','PLAY');return}
  if(kara){$('lBots').textContent=L('Yapay zekaya karşı oyna','Play against the computer');$('lInvite').textContent=L('Arkadaşlarınla oyna','Play with friends');$('lPlay').textContent=L('KARA SAVAŞI OYNA','PLAY LAND WAR');return}
  $('lBots').textContent=d?L('Yapay zekaya karşı 1v1','1v1 against the computer'):L('Yapay zekaya karşı oyna','Play against the computer');$('lInvite').textContent=d?L('Arkadaşınla 1v1','1v1 with a friend'):L('Arkadaşlarınla oyna','Play with friends');$('lPlay').textContent=d?L('1v1 OYNA','PLAY 1v1'):L('OYNA','PLAY');
}
$('m4').onclick=e=>{e.stopPropagation();setMode(false,false)};$('m2').onclick=e=>{e.stopPropagation();setMode(true,false)};if($('mcK'))$('mcK').onclick=()=>{if(big||kara)setMode(lastDuel,false)};if($('mKara'))$('mKara').onclick=()=>setMode(false,false,true);if($('m20'))$('m20').onclick=()=>setMode(false,true);
for(const b of document.querySelectorAll('#lLang button'))b.onclick=()=>{LANG=b.dataset.l;try{localStorage.setItem('cephe_dil',LANG)}catch(e){}applyLang()};
applyLang();
// a match this device dropped out of (a crash, a refresh, a lost connection) can be joined again for two minutes
{let S=null;try{S=JSON.parse(localStorage.getItem('cephe_mac')||'null')}catch(e){}
  const fresh=S&&S.m&&Array.isArray(S.m.players)&&typeof S.id==='string'&&Date.now()-S.at<115000&&S.m.players.some(p=>p&&p.id===S.id);
  if(fresh&&!(AUTO&&AUTO.m)){const b=$('lBack2'),left=()=>Math.max(0,Math.ceil((115000-(Date.now()-S.at))/1000));
    const show=()=>{const n=left();if(!n||started){b.hidden=true;clearInterval(tk);return}b.innerHTML=L('⟲ Maça geri dön','⟲ Rejoin your match')+`<small>${S.m.big?L('Büyük Harita','Big Map'):S.m.kara?L('Kara Savaşı','Land War'):S.m.duel?'1v1':L('4 kişilik','4 players')} · ${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}</small>`};
    b.hidden=false;show();const tk=setInterval(show,1000);
    b.onclick=()=>{clearInterval(tk);b.hidden=true;id=S.id;$('lHome').hidden=true;$('lMode').hidden=true;$('lQueue').hidden=false;$('lCancel').hidden=true;$('lStatus').textContent=L('Maça bağlanılıyor…','Joining your match…');enter(Object.assign({},S.m,{rejoin:S.st||{}}))}}
  else if(S&&!fresh)try{localStorage.removeItem('cephe_mac')}catch(e){}}
if(AUTO&&AUTO.m){$('lHome').hidden=true;$('lMode').hidden=true;$('lQueue').hidden=false;$('lCancel').hidden=true;enter(AUTO.m)}
else if(invite&&/^[a-zA-Z0-9]{4,12}$/.test(invite)){$('lHome').hidden=true;$('lMode').hidden=true;$('lFriends').hidden=false;$('lCode').value=invite.toUpperCase()}
})();
