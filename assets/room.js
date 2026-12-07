$(function(){const R=window.R,SL=5,W=1600,H=900;
let S={},pcs={},L={mic:null,cam:null,camS:null,scr:[null,null,null],scrS:[null,null,null]},sSig=0,sChat=0,parts=[],spk=true,rec=null,leaveAfter=0,chain=Promise.resolve(),uh='',shown=0,view='media',prevScr='',openU={},lk=null,sfuP=null,warned=0,leaving=0,scrAsk=0,scrKeep=null,hostMiss=0,micRev=0;
const api=(a,d)=>$.ajax({url:'api.php?action='+a,method:'POST',data:Object.assign({pid:S.pid},d),dataType:'json'}).fail(x=>toast((x.responseJSON||{}).error||t('err.net')));
const sig=(to,type,data)=>api('signal',{to,type,data:JSON.stringify(data)});
const seti=(sel,n,s=22)=>$(sel).find('i').html(ic(n,s));
const hostOn=()=>parts.some(p=>+p.mgr);
function iosish(){return /iP(hone|ad|od)/.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&(navigator.maxTouchPoints||0)>1)}
function saveAs(href,name){const a=document.createElement('a');a.href=href;if(name)a.setAttribute('download',name);a.target='_blank';a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),800)}
if(!window.isSecureContext)$('#warn').removeClass('na');
$('#jt button').click(function(){$('#jt button').removeClass('act');$(this).addClass('act');$('#p-acc,#p-gst').hide();$('#p-'+$(this).data('p')).show()});
$('#jlang').change(function(){$.post('api.php?action=lang_pick',{lang:this.value},null,'json').done(()=>location.reload())});
const doLogin=()=>$.post('api.php?action=login',{username:$('#ju').val(),password:$('#jp').val(),lang:$('#jlang').val()},null,'json').done(r=>{if(r.csrf)window.CSRF=r.csrf;location.reload()}).fail(x=>toast((x.responseJSON||{}).error||t('err.net')));
$('#jlogin').click(doLogin);$('#ju,#jp').keydown(e=>{if(e.key=='Enter')doLogin()});
function doJoin(){$('#joinBtn').addClass('na');$('#jerr').addClass('na');
 $.ajax({url:'api.php?action=join',method:'POST',dataType:'json',data:{code:R.code,name:$('#gname').val()||''}}).done(r=>{S=r;sSig=r.sig;if(S.mode==='sfu')sfuP=sfuStart();loop()})
 .fail(x=>{$('#jmsg').addClass('na');$('#jerr').text((x.responseJSON||{}).error||t('err.generic')).removeClass('na');$('#joinBtn').removeClass('na')})}
$('#joinBtn').click(doJoin);if($('#joinBtn').data('auto'))doJoin();
function enter(){if(shown)return;shown=1;const j=document.getElementById('join'),rm=document.getElementById('room');if(j)j.hidden=true;if(rm)rm.hidden=false;sig(0,'wbreq',1)}
function loop(){api('poll',{sig:sSig,chat:sChat}).done(r=>{try{handle(r)}catch(e){enter()}}).always(()=>setTimeout(loop,S.mode==='sfu'?1200:800))}
function handle(r){parts=r.parts;S.me=parts.find(p=>p.id==S.pid)||S.me||{};if(Date.now()<(S.lock||0)&&S.me.id==S.pid){S.me.mic_on=L.mic?1:0;S.me.cam_on=L.cam?1:0;S.me.screen_on=mask()}S.chatOn=+r.room.chat_enabled;S.recOn=+r.room.rec_enabled;const mg=+S.me.mgr?1:0;
 r.sigs.forEach(s=>{sSig=Math.max(sSig,+s.id);chain=chain.then(()=>onSig(s)).catch(console.error)});
 r.cdel.forEach(id=>$('#m'+id).remove());
 r.chat.forEach(c=>{sChat=Math.max(sChat,+c.id);$('#msgs').append(`<div class="m${c.owner==S.owner?' mine':''}" id="m${c.id}"><b>${esc(c.name)}</b>${esc(c.text)}${(mg||c.owner==S.owner)?`<button class="dl" data-id="${c.id}" title="${t('del.msg')}">${ic('trash',12)}</button>`:''}</div>`)});
 if(r.chat.length)$('#msgs').scrollTop(1e9);
 if(S.mode==='sfu')sfuSync();
 else{parts.forEach(p=>{if(p.id!=S.pid&&!pcs[p.id]&&S.pid>p.id)connect(p.id)});Object.keys(pcs).forEach(id=>{if(!parts.some(p=>p.id==id))drop(id)});}
 if(S.mode!=='sfu'&&parts.length>8&&!warned){warned=1;toast(t('mode.p2p.many'))}
 const live=hostOn();if(live)hostMiss=0;else hostMiss++;const held=live||hostMiss<20;const can=k=>mg||(held&&+S.me['can_'+k]);if(L.mic&&L.mic.readyState==='ended'){L.mic=null;if(micRev<2&&$('#bMic').hasClass('on')&&can('mic')){micRev++;startMic()}else{$('#bMic').removeClass('on');seti('#bMic','micoff')}}if(!can('mic')&&L.mic)stopMic();if(!can('cam')&&L.cam)stopCam();if(!can('screen'))L.scr.forEach((tr,k)=>tr&&stopScr(k));
 try{syncFiles(r.files||[])}catch(e){}
 try{ui()}catch(e){}enter()}
function sfuStart(){
 if(!window.LivekitClient){toast(t('err.sfu.sdk'));return Promise.resolve()}
 const C=LivekitClient;
 lk=new C.Room({adaptiveStream:true,dynacast:true});
 lk.on(C.RoomEvent.TrackPublished,(pub)=>{try{pub.setSubscribed(true)}catch(e){}});
 lk.on(C.RoomEvent.TrackSubscribed,(track,pub,p)=>{sfuAttach(p.identity,pub&&pub.source,track)});
 lk.on(C.RoomEvent.TrackUnsubscribed,(track,pub,p)=>{sfuDetach(p.identity,pub&&pub.source,track)});
 lk.on(C.RoomEvent.LocalTrackUnpublished,(pub)=>{if(pub.source===C.Track.Source.ScreenShare){L.scr[0]=null;L.scrS[0]=null;$('#s'+S.pid+'-0').remove();scrHold(0);state()}});
 lk.on(C.RoomEvent.Disconnected,()=>{if(!leaving)toast(t('err.sfu'))});
 if(C.RoomEvent.AudioPlaybackStatusChanged)lk.on(C.RoomEvent.AudioPlaybackStatusChanged,()=>{if(lk.canPlaybackAudio===false){blocked=true;$('#snd').removeClass('na')}});
 return lk.connect(S.lk.url,S.lk.token,{rtcConfig:{iceServers:S.ice||[],iceTransportPolicy:S.policy||'all'},peerConnectionTimeout:45000}).then(()=>{sfuSweep();if(lk.startAudio)lk.startAudio().catch(()=>{blocked=true;$('#snd').removeClass('na')});uh='';ui()}).catch(()=>{if(!leaving)toast(t('err.sfu'))});
}
function sfuSlot(source){const Src=LivekitClient.Track.Source;if(source===Src.Microphone||source==='microphone')return 'mic';if(source===Src.Camera||source==='camera')return 'cam';if(source===Src.ScreenShare||source==='screen_share')return 'scr';return ''}
function sfuBox(id){return pcs[id]||(pcs[id]={pc:{close(){}},rs:[],snd:[],q:[],au:null,st:'connected',ct:'sfu'})}
function sfuPlay(el){if(el&&el.play)el.play().catch(()=>{blocked=true;$('#snd').removeClass('na')})}
function sfuAttach(id,source,track){const slot=sfuSlot(source);if(!slot||!track)return;const o=sfuBox(id);const mst=track.mediaStreamTrack?new MediaStream([track.mediaStreamTrack]):null;if(slot==='mic'){if(o.auT&&o.auT!==track){try{o.auT.detach()}catch(e){}}o.auT=track;if(o.au){try{o.au.remove()}catch(e){}}o.au=track.attach();o.au.autoplay=true;o.au.muted=!spk;document.body.appendChild(o.au);o.rs[0]=mst;if(mst)mixAdd(mst);sfuPlay(o.au)}else if(slot==='cam'){o.vcam=track;o.rs[1]=mst}else{o.vscr=track;o.rs[2]=mst}uh='';ui()}
function sfuDetach(id,source,track){const slot=sfuSlot(source);if(!slot)return;const o=pcs[id];if(!o)return;if(slot==='mic'){if(o.au){try{if(track&&track.detach)track.detach(o.au)}catch(e){}o.au.remove();o.au=null}o.auT=null;o.rs[0]=null}else if(slot==='cam'){o.vcam=null;o.rs[1]=null}else{o.vscr=null;o.rs[2]=null}uh='';ui()}
function sfuSweep(){if(!lk||!lk.remoteParticipants)return;lk.remoteParticipants.forEach(p=>{if(!p.trackPublications)return;p.trackPublications.forEach(pub=>{if(pub.track)sfuAttach(p.identity,pub.source,pub.track);else try{pub.setSubscribed(true)}catch(e){}})})}
function sfuSync(){parts.forEach(p=>{if(p.id!=S.pid&&lk&&lk.remoteParticipants&&lk.remoteParticipants.has(String(p.id)))sfuBox(p.id)});Object.keys(pcs).forEach(id=>{if(!parts.some(p=>p.id==id)){const o=pcs[id];if(o&&o.au){try{o.au.remove()}catch(e){}}if(o&&o.pc&&o.pc.close)try{o.pc.close()}catch(e){}delete pcs[id]}})}
async function sfuReady(){if(sfuP)await sfuP;if(!lk)throw new Error('lk')}
function peer(id,init){const pc=new RTCPeerConnection({iceServers:S.ice,iceTransportPolicy:S.policy||'all'}),o={pc,rs:[],snd:[],q:[],au:null};pcs[id]=o;
 if(init){o.snd=[pc.addTransceiver('audio').sender];for(let i=1;i<SL;i++)o.snd.push(pc.addTransceiver('video').sender);useLocal(o)}
 pc.ontrack=e=>{const i=pc.getTransceivers().indexOf(e.transceiver);if(i<0)return;o.rs[i]=new MediaStream([e.track]);const kick=()=>{uh='';if(i===0)attachAudio(id);ui()};e.track.onunmute=kick;e.track.onmute=()=>{uh='';ui()};kick()};
 pc.onicecandidate=e=>e.candidate&&sig(id,'ice',e.candidate);
 pc.oniceconnectionstatechange=()=>{o.st=pc.iceConnectionState;uh='';if(['connected','completed'].includes(o.st))pc.getStats().then(rp=>{rp.forEach(x=>{if(x.type=='candidate-pair'&&x.nominated&&x.state=='succeeded'){const l=rp.get(x.localCandidateId);o.ct=l&&l.candidateType;uh=''}})}).catch(()=>{});if(o.st=='failed')toast(t('room.novideo'))};
 pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(pc.connectionState)&&pcs[id]===o)drop(id)};return o}
async function useLocal(o){const tracks=[L.mic,L.cam,...L.scr];let changed=false;for(let i=0;i<o.snd.length;i++){const s=o.snd[i];if(!s)continue;const nt=tracks[i]||null;if(s.track===nt)continue;changed=true;try{await s.replaceTrack(nt)}catch(e){}}return changed}
const useAll=()=>Object.entries(pcs).forEach(([id,o])=>{Promise.resolve(useLocal(o)).then(ch=>{if(ch)sendOffer(id)})});
function sendOffer(id){const o=pcs[id];if(!o||S.mode==='sfu')return;o.oq=(o.oq||Promise.resolve()).then(async()=>{for(let n=0;n<20&&pcs[id]&&o.pc.signalingState!=='stable';n++)await new Promise(r=>setTimeout(r,50));if(!pcs[id]||o.pc.signalingState!=='stable')return;const d=await o.pc.createOffer();if(o.pc.signalingState!=='stable')return;await o.pc.setLocalDescription(d);await sig(id,'offer',o.pc.localDescription)}).catch(()=>{})}
function drop(id){const o=pcs[id];if(!o)return;try{o.pc.close()}catch(e){}o.au&&o.au.remove();delete pcs[id]}
function connect(id){peer(id,true);sendOffer(id)}
function attachAudio(id){const o=pcs[id];if(!o||!o.rs[0])return;if(!o.au){o.au=$('<audio autoplay playsinline>').appendTo('body')[0];mixAdd(o.rs[0])}if(o.au.srcObject!==o.rs[0])o.au.srcObject=o.rs[0];o.au.muted=!spk;o.au.play&&o.au.play().catch(()=>{blocked=true;$('#snd').removeClass('na')})}
let blocked=false;
const unlock=()=>{Object.values(pcs).forEach(o=>o.au&&o.au.play&&o.au.play().catch(()=>{}));if(lk&&lk.startAudio)lk.startAudio().catch(()=>{});blocked=false;$('#snd').addClass('na')};
$(document).on('pointerdown keydown touchstart',()=>{if(blocked)unlock()});$('#snd').click(unlock);
async function onSig(s){const d=JSON.parse(s.data),id=s.from_pid;
 if(s.type=='wbadd'){objs.push(d);redraw();setView('board');return}
 if(s.type=='wbundo'){objs=objs.filter(o=>o.id!=d.id);redraw();return}
 if(s.type=='wbclear'){objs=[];redraw();return}
 if(s.type=='wbreq'){if(objs.length&&canB())sig(id,'wbfull',{o:objs});return}
 if(s.type=='wbfull'){if(!gotFull){gotFull=1;objs=d.o;redraw()}return}
 if(s.type=='fadd'){const fid=+d.id;if(fid&&d.o){(fInk[fid]=fInk[fid]||[]).push(d.o);if(fid===+fId)fredraw()}return}
 if(s.type=='fundo'){const fid=+d.id;fInk[fid]=(fInk[fid]||[]).filter(o=>o.id!=d.sid);if(fid===+fId)fredraw();return}
 if(s.type=='fclear'){const fid=+d.id;fInk[fid]=[];if(fid===+fId)fredraw();return}
 if(s.type=='freq'){const fid=+d.id,arr=fInk[fid]||[];if(fid&&arr.length&&canF())sig(id,'ffull',{id:fid,o:arr});return}
 if(s.type=='ffull'){const fid=+d.id,inc=Array.isArray(d.o)?d.o:[],cur=fInk[fid]||[];if(fid&&inc.length>=cur.length){fInk[fid]=inc;if(fid===+fId)fredraw()}return}
 if(s.type=='rview'){const v=d.v;if(v==='media'||v==='board'||v==='files'){setView(v);if(v==='files'&&+d.id)openHost(+d.id);else pendFile=0}return}
 if(s.type=='fopen'){setView('files');openHost(+d.id);return}
 if(S.mode==='sfu')return;
 if(s.type=='offer'){let o=pcs[id];if(!o)o=peer(id,false);const polite=+S.pid<+id;if(o.pc.signalingState!=='stable'){if(!polite)return;try{await o.pc.setLocalDescription({type:'rollback'})}catch(e){}}if(o.pc.signalingState!=='stable')return;await o.pc.setRemoteDescription(d);o.pc.getTransceivers().forEach((tr,i)=>{tr.direction='sendrecv';o.snd[i]=tr.sender});await useLocal(o);await o.pc.setLocalDescription(await o.pc.createAnswer());sig(id,'answer',o.pc.localDescription);o.q.splice(0).forEach(c=>o.pc.addIceCandidate(c).catch(()=>{}))}
 else{const o=pcs[id];if(!o)return;if(s.type=='answer'){await o.pc.setRemoteDescription(d);o.q.forEach(c=>o.pc.addIceCandidate(c));o.q=[]}
  else if(s.type=='ice'){o.pc.remoteDescription?o.pc.addIceCandidate(d).catch(()=>{}):o.q.push(d)}}}
function vid(el,st){const v=$('<video autoplay playsinline muted>').prop({srcObject:st,muted:true}).appendTo(el)[0];v.onplaying=()=>el.closest('.tile').find('.wait').remove();v.play&&v.play().catch(()=>{})}
function putLk(el,track){if(!el.length||!track||!track.attach)return;if(el.data('lk')===track&&el.find('video').length){const v=el.find('video')[0];if(v.paused&&v.play)v.play().catch(()=>{});return}const old=el.data('lk');if(old&&old.detach){try{old.detach()}catch(e){}}el.empty();const v=track.attach();v.autoplay=true;v.playsInline=true;v.muted=true;el.append(v);el.data('lk',track);v.play&&v.play().catch(()=>{});el.closest('.tile').find('.wait').remove()}
function mediaOn(p){const o=pcs[p.id]||{};if(p.id==S.pid)return{cam:L.cam?1:0,scr:mask()};let scr=+p.screen_on||0;if(S.mode==='sfu'){if(o.vscr)scr|=1;return{cam:(+p.cam_on||o.vcam)?1:0,scr}}const up=i=>{const st=o.rs&&o.rs[i];const tr=st&&st.getVideoTracks&&st.getVideoTracks()[0];return !!(tr&&tr.readyState!=='ended'&&(i>=2||!tr.muted))};for(let k=0;k<3;k++)if(up(k+2))scr|=1<<k;return{cam:(+p.cam_on||up(1))?1:0,scr}}
function refreshVids(){Object.entries(pcs).forEach(([id,o])=>o.rs.forEach((st,i)=>{if(!st||i<1)return;const el=i==1?$('#t'+id+'.camon .vw'):$('#s'+id+'-'+(i-2)+' .vw');if(el.length&&!el.find('video').length)vid(el,st)}))}
let boardAt=null,boardNext=null;
function boardFs(on){const el=$('#board')[0];if(!el)return;if(on){if(!el.classList.contains('fsx')){boardAt=el.parentNode;boardNext=el.nextSibling}document.body.appendChild(el);el.classList.add('fsx')}else{el.classList.remove('fsx');if(boardAt)boardAt.insertBefore(el,boardNext)}requestAnimationFrame(()=>requestAnimationFrame(fitBoard));setTimeout(fitBoard,80)}
function fs(el){const d=document;if(d.fullscreenElement||d.webkitFullscreenElement){(d.exitFullscreen||d.webkitExitFullscreen).call(d);return}
 if(el.classList.contains('fsx')){el.classList.remove('fsx');return}const go=()=>el.classList.add('fsx');const f=el.requestFullscreen||el.webkitRequestFullscreen;
 if(!f){go();return}try{const p=f.call(el);if(p&&p.then)p.catch(go);setTimeout(()=>{if((d.fullscreenElement||d.webkitFullscreenElement)!==el)go()},200)}catch(e){go()}}
$(document).on('click','[data-fs]',function(){fs($(this).closest('.tile')[0])});$('#sfs').click(()=>fs($('#stage')[0]));
$('#wfs').click(()=>{const el=$('#board')[0],d=document,cur=d.fullscreenElement||d.webkitFullscreenElement;if(cur===el){(d.exitFullscreen||d.webkitExitFullscreen).call(d);return}if(el.classList.contains('fsx')){boardFs(false);return}const go=()=>boardFs(true);const f=el.requestFullscreen||el.webkitRequestFullscreen;if(!f){go();return}try{const p=f.call(el);if(p&&p.then)p.catch(go);else setTimeout(()=>{if((d.fullscreenElement||d.webkitFullscreenElement)!==el)go()},120)}catch(e){go()}});
function sideIcon(){const d=document,el=$('#side')[0],on=(d.fullscreenElement||d.webkitFullscreenElement)===el||$('#side').hasClass('fsx');$('#smax').html(ic(on?'min2':'max',16))}
['fullscreenchange','webkitfullscreenchange'].forEach(e=>document.addEventListener(e,()=>{const f=document.fullscreenElement||document.webkitFullscreenElement;$('#sfs').html(ic(f==$('#stage')[0]?'min2':'max',16));$('#wfs').html(ic(f==$('#board')[0]||$('#board').hasClass('fsx')?'min2':'max',18));sideIcon();requestAnimationFrame(()=>requestAnimationFrame(()=>{fitBoard();if(view==='files')fitFile()}))}));
addEventListener('resize',()=>requestAnimationFrame(()=>{fitBoard();if(view==='files')fitFile()}));
addEventListener('orientationchange',()=>setTimeout(()=>{fitBoard();if(view==='files')fitFile()},250));
function setView(v){if(v!=='board'&&$('#board').hasClass('fsx'))boardFs(false);view=v;$('#vt button').removeClass('act').filter('[data-v='+v+']').addClass('act').removeClass('dot');const hold=!!rec;$('#media').toggleClass('na',v!='media'&&!hold).toggleClass('offstage',v!='media'&&hold);$('#board').toggleClass('na',v!='board'&&!hold).toggleClass('offstage',v!='board'&&hold);$('#files').toggleClass('na',v!='files');$('#stb').toggleClass('bv',v=='board'||v=='files');if(v=='board')requestAnimationFrame(fitBoard);if(v=='files')requestAnimationFrame(fitFile);if(rec&&rec.rc)frame(rec.rc)}
function fitBoard(){const box=$('#board .cvw')[0],el=$('#cv')[0];if(!box||!el)return;const r=box.getBoundingClientRect();if(r.width<8||r.height<8)return;el.style.aspectRatio='auto';el.style.maxWidth='none';el.style.maxHeight='none';const k=Math.min(r.width/16,r.height/9);el.style.width=Math.max(1,Math.floor(k*16))+'px';el.style.height=Math.max(1,Math.floor(k*9))+'px'}
const lead=()=>+S.me.mgr||(hostOn()&&(+S.me.can_board||+S.me.can_file));
$('#vt button').click(function(){const v=$(this).data('v');setView(v);if(lead()&&(v==='media'||v==='board'||v==='files'))sig(0,'rview',{v:v,id:v==='files'?+fId:0})});
const PM=[['mic','mic','perm.mic'],['cam','cam','perm.cam'],['screen','screen','perm.screen'],['board','board','perm.board'],['file','sheet','perm.file']];
function ui(){const mg=+S.me.mgr?1:0,seen={},dnm={};parts.forEach(p=>{seen[p.name]=(seen[p.name]||0)+1;dnm[p.id]=seen[p.name]>1?p.name+' ('+locn(seen[p.name])+')':p.name});$('#cnt').text(locn(parts.length));
 const vis=parts.filter(p=>+p.mgr||+p.can_mic||+p.can_cam||+p.can_screen);
 vis.forEach(p=>{let el=$('#t'+p.id);if(!el.length)el=$(`<div class="tile" id="t${p.id}"><div class="vw"></div><div class="av" ${p.av?`style="background-image:url(assets/avatars/${encodeURIComponent(p.av)});color:transparent"`:''}>${esc((p.name||'?')[0])}</div><div class="nm"><span class="mi"></span><span></span></div><div class="tact"><button class="tb" data-fs="1">${ic('max',16)}</button></div></div>`).appendTo('#tiles');
  const mo=mediaOn(p),on=(+p.mic_on||(p.id==S.pid&&L.mic)||(S.mode==='sfu'&&pcs[p.id]&&pcs[p.id].auT))?1:0,cm=mo.cam;el.toggleClass('camon',!!cm).toggleClass('mc',!!on);
  if(el.data('m')!==on){el.data('m',on);el.find('.mi').html(`<span class="${on?'on':'off'}">${ic(on?'mic':'micoff',14)}</span>`)}
  if(!cm){const box=el.find('.vw');const old=box.data('lk');if(old&&old.detach){try{old.detach()}catch(e){}}box.removeData('lk');el.find('video').remove()}
  else if(p.id==S.pid&&L.camS&&!el.find('video').length)vid(el.find('.vw'),L.camS);
  else if(p.id!=S.pid&&pcs[p.id]&&pcs[p.id].vcam)putLk(el.find('.vw'),pcs[p.id].vcam);
  else if(p.id!=S.pid&&pcs[p.id]&&pcs[p.id].rs[1]&&!el.find('video').length)vid(el.find('.vw'),pcs[p.id].rs[1]);
  el.find('.nm span:last').text(dnm[p.id]+(p.id==S.pid?' ('+t('room.you')+')':''))});
 $('#tiles .tile').each(function(){if(!vis.some(p=>'t'+p.id==this.id))$(this).remove()});
 const keys=[];parts.forEach(p=>{const mo=mediaOn(p),o=pcs[p.id]||{};for(let k=0;k<3;k++){const id='s'+p.id+'-'+k;let el=$('#'+id);
  if((mo.scr>>k)&1){keys.push(id);if(!el.length)el=$(`<div class="tile scr" id="${id}"><div class="vw"></div><div class="wait">${t('room.receiving')}</div><div class="nm"><span>${ic('screen',14)}</span><span></span></div><div class="tact"><button class="tb" data-fs="1" title="${t('room.fs')}">${ic('max',16)}</button></div></div>`).appendTo('#scrs');
   el.find('.nm span:last').text(dnm[p.id]+' · '+t('room.desktop'));
   if(p.id==S.pid&&L.scrS[k]&&!el.find('video').length)vid(el.find('.vw'),L.scrS[k]);
   else if(p.id!=S.pid&&k===0&&o.vscr)putLk(el.find('.vw'),o.vscr);
   else if(p.id!=S.pid&&o.rs&&o.rs[k+2]&&!el.find('video').length)vid(el.find('.vw'),o.rs[k+2])}
  else if(el.length){const old=el.find('.vw').data('lk');if(old&&old.detach){try{old.detach()}catch(e){}}el.remove()}}});
 const ks=keys.join();if(ks!==prevScr){if(keys.some(k=>!prevScr.split(',').includes(k)))setView('media');prevScr=ks}
 $('#media').toggleClass('hasscr',keys.length>0);
 $('#scrs .wait').each(function(){const el=$(this).closest('.tile');if(!el.data('w'))el.data('w',Date.now());else if(Date.now()-el.data('w')>10000)$(this).text(t('room.novideo'))});
 refreshVids();$('#empty').toggleClass('na',vis.length>0||keys.length>0);
 try{renderFiles()}catch(e){}
 const live=hostOn(),none=!live||!(mg||+S.me.can_mic||+S.me.can_cam||+S.me.can_screen||+S.me.can_board||+S.me.can_file);
 $('#et').text(none?t('room.wait'):t('room.none'));$('#ed').text(none?t('room.waitd'):t('room.noned'));
 $('#bMic').toggleClass('lock',!(mg||(live&&+S.me.can_mic)));$('#bCam').toggleClass('lock',!(mg||(live&&+S.me.can_cam)));$('#bScr').toggleClass('lock',!(mg||(live&&+S.me.can_screen)));
 $('#bScr').toggleClass('on',!!L.scr[0]).find('small').text(L.scr[0]?t('room.screen.stop'):t('room.screen'));
 $('#bRec').toggleClass('na',!(mg&&S.recOn));$('.mgo').toggleClass('na',!mg);$('#chatSw').prop('checked',!!S.chatOn);
 $('#ct,#cf .btn').prop('disabled',!(mg||(live&&S.chatOn)));$('#ct').attr('placeholder',mg||(live&&S.chatOn)?t('room.msg'):(live?t('room.msgoff'):t('room.wait')));
 $('#tools').toggleClass('ro',!canB());
 const h=JSON.stringify(parts.map(p=>[p.id,p.can_mic,p.can_cam,p.can_screen,p.can_board,p.can_file,p.mic_on,p.mgr,mg,(pcs[p.id]||{}).st,(pcs[p.id]||{}).ct]))+JSON.stringify(openU);if(h==uh)return;uh=h;
 $('#users').html(parts.map(p=>{const ed=mg&&p.id!=S.pid&&!+p.mgr;const ct=({host:t('net.lan'),srflx:t('net.direct'),prflx:t('net.direct'),relay:t('net.turn'),sfu:t('net.sfu')})[(pcs[p.id]||{}).ct]||'';return `<div class="u ${ed?'ed':''} ${openU[p.id]?'open':''}" data-id="${p.id}"><div class="uh">${avh({name:p.name,avatar:p.av},34)}<div class="gx"><b>${esc(dnm[p.id])}</b> ${+p.mgr?'<span class="badge pr">'+t('room.mgr')+'</span>':+p.is_guest?'<span class="badge">'+t('kind.guest')+'</span>':''}</div>${p.id!=S.pid&&pcs[p.id]?`<span class="st ${pcs[p.id].st||'new'}" title="${t('net.title')}"></span><span class="mu">${ct}</span>`:''}${ed?`<span class="chev">${ic('chev',16)}</span>`:''}</div>
  ${ed?`<div class="up">${PM.map(([k,i,key])=>`<label class="pm"><span>${ic(i,16)}${t(key)}</span><span class="sw"><input type="checkbox" data-k="${k}" ${+p['can_'+k]?'checked':''}><i></i></span></label>`).join('')}</div>`:''}</div>`}).join(''))}
$('#users').on('click','.u.ed .uh',function(){const id=$(this).closest('.u').data('id');openU[id]=!openU[id];uh='';ui()});
$('#users').on('change','input',function(){const r=$(this).closest('.u'),g=k=>+r.find(`[data-k=${k}]`).prop('checked');api('perm',{target:r.data('id'),can_mic:g('mic'),can_cam:g('cam'),can_screen:g('screen'),can_board:g('board'),can_file:g('file')})});
$('#chatSw').change(function(){api('room_flag',{chat_enabled:this.checked?1:0})});
$('#cf').submit(e=>{e.preventDefault();if(!+S.me.mgr&&!hostOn())return toast(t('err.nohost'));const t=$('#ct').val();if(t){$('#ct').val('');api('chat',{text:t})}});
$('#msgs').on('click','.dl',function(){const id=$(this).data('id');api('chat_del',{id}).done(()=>$('#m'+id).remove())});
$('#cclr').click(()=>confirm(t('confirm.chat'))&&api('chat_clear').done(()=>$('#msgs').empty()));
$('.sh .seg button').click(function(){$('.sh .seg button').removeClass('act');$(this).addClass('act');$('#paneChat,#paneUsers').addClass('na');$('#pane'+$(this).data('p')).removeClass('na')});
function sideOut(){const d=document,el=$('#side')[0],cur=d.fullscreenElement||d.webkitFullscreenElement;if(cur===el)(d.exitFullscreen||d.webkitExitFullscreen).call(d);$('#side').removeClass('fsx');sideIcon()}
$('#smin').click(()=>{sideOut();$('#side').toggleClass('mini')});
$('#smax').click(()=>{const el=$('#side')[0],d=document,cur=d.fullscreenElement||d.webkitFullscreenElement;if(cur===el||$('#side').hasClass('fsx')){sideOut();return}$('#side').removeClass('mini');const go=()=>{$('#side').addClass('fsx');sideIcon()};const f=el.requestFullscreen||el.webkitRequestFullscreen;if(!f){go();return}try{const p=f.call(el);if(p&&p.then)p.catch(go);setTimeout(()=>{if((d.fullscreenElement||d.webkitFullscreenElement)!==el)go()},200)}catch(e){go()}});
const QP=()=>({low:{fps:8,br:600000,w:1280,h:720},mid:{fps:12,br:1200000,w:1920,h:1080},high:{fps:20,br:2500000,w:1920,h:1080}})[S.q||'mid'];
const mask=()=>L.scr.reduce((a,t,k)=>a|(t?1<<k:0),0);
const state=()=>{const me=parts.find(p=>p.id==S.pid);S.lock=Date.now()+4000;if(me){me.mic_on=L.mic?1:0;me.cam_on=L.cam?1:0;me.screen_on=mask();uh='';ui()}setTimeout(()=>Object.values(pcs).forEach(tune),700);return api('state',{mic:L.mic?1:0,cam:L.cam?1:0,scr:mask()})};
function tune(o){o.snd.forEach((s,i)=>{if(i<1||!s||!s.track)return;try{const p=s.getParameters();if(!p.encodings||!p.encodings.length)p.encodings=[{}];p.encodings[0].maxBitrate=i==1?400000:QP().br;s.setParameters(p).catch(()=>{})}catch(e){}})}
const noMedia=()=>{if(!navigator.mediaDevices){toast(t('err.https'));return true}};
async function startMic(){if(noMedia())return;try{if(S.mode==='sfu'){await sfuReady();const pub=await lk.localParticipant.setMicrophoneEnabled(true);L.mic=pub&&pub.track?pub.track.mediaStreamTrack:null;if(L.mic)mixAdd(new MediaStream([L.mic]))}else{const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});L.mic=st.getAudioTracks()[0];mixAdd(st);useAll()}$('#bMic').addClass('on');seti('#bMic','mic');state()}catch(e){toast(t('err.mic'))}}
function stopMic(){if(S.mode==='sfu'&&lk)lk.localParticipant.setMicrophoneEnabled(false).catch(()=>{});else L.mic&&L.mic.stop();L.mic=null;if(S.mode!=='sfu')useAll();$('#bMic').removeClass('on');seti('#bMic','micoff');state()}
$('#bMic').click(()=>{if(!(+S.me.mgr||+S.me.can_mic))return toast(t('err.nomic'));if(!+S.me.mgr&&!hostOn())return toast(t('err.nohost'));L.mic?stopMic():startMic()});
let camBusy=0;
function camSide(label){const s=String(label||'');if(/front|user|selfie|\bface\b/i.test(s))return 'user';if(/back|rear|environment/i.test(s))return 'environment';return ''}
function camName(label,i){const side=camSide(label);if(side==='user')return t('room.cam.front');if(side==='environment')return t('room.cam.back');const s=String(label||'');return s||t('room.cam.n',{n:locn(i+1)})}
async function camDevices(){if(!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)return [];const read=async()=>{const all=await navigator.mediaDevices.enumerateDevices();return all.filter(d=>d.kind==='videoinput'&&d.deviceId)};let list=await read();if(!list.some(d=>d.label)&&!(L.mic||L.cam)){let warm=null;try{warm=await navigator.mediaDevices.getUserMedia({video:true,audio:false})}catch(e){warm=null}if(warm)try{warm.getTracks().forEach(tr=>tr.stop())}catch(e){}list=await read()}if(phoneish()&&!list.some(d=>d.label))return [{id:'face:user',label:t('room.cam.front')},{id:'face:environment',label:t('room.cam.back')}];const seen={};list=list.filter(d=>{const side=camSide(d.label);const key=d.groupId?(d.groupId+(phoneish()&&side?'|'+side:'')):(side||d.deviceId);if(seen[key])return false;seen[key]=1;return true});if(phoneish()){const named={};list=list.filter(d=>{const side=camSide(d.label);if(!side)return true;if(named[side])return false;named[side]=1;return true})}return list.map((d,i)=>({id:d.deviceId,label:camName(d.label,i)}))}
async function openVideo(id){const size={width:{ideal:640},height:{ideal:360},frameRate:{ideal:24}};if(String(id).indexOf('face:')===0){const face=id.slice(5)==='environment'?'environment':'user';try{return await navigator.mediaDevices.getUserMedia({video:Object.assign({facingMode:{exact:face}},size)})}catch(e){return navigator.mediaDevices.getUserMedia({video:Object.assign({facingMode:face},size)})}}const exact={deviceId:{exact:id}};try{return await navigator.mediaDevices.getUserMedia({video:Object.assign({},size,exact)})}catch(e){return navigator.mediaDevices.getUserMedia({video:exact})}}
async function dropPub(){if(!(S.mode==='sfu'&&lk))return;try{const pub=lk.localParticipant.getTrackPublication(LivekitClient.Track.Source.Camera);const tr=pub&&pub.track;if(tr){try{tr.stop()}catch(e){}try{await lk.localParticipant.unpublishTrack(tr)}catch(e){}}await lk.localParticipant.setCameraEnabled(false)}catch(e){}}
async function startCam(id){if(noMedia()||!id)return;try{if(S.mode==='sfu'){await sfuReady();await dropPub();const face=String(id).indexOf('face:')===0?(id.slice(5)==='environment'?'environment':'user'):'';const pub=await lk.localParticipant.setCameraEnabled(true,face?{facingMode:face}:{deviceId:id});const tr=pub&&pub.track?pub.track.mediaStreamTrack:null;L.cam=tr;L.camS=tr?new MediaStream([tr]):null}else{const st=await openVideo(id);L.camS=st;L.cam=st.getVideoTracks()[0];if(L.cam)L.cam.onended=function(){stopCam()};useAll()}$('#bCam').addClass('on');seti('#bCam','cam');state().always(ui)}catch(e){await stopCam();toast(t('err.cam'))}}
async function stopCam(){if(L.cam){try{L.cam.onended=null}catch(e){}}if(L.camS)L.camS.getTracks().forEach(tr=>{try{tr.stop()}catch(e){}});if(L.cam)try{L.cam.stop()}catch(e){}L.cam=L.camS=null;await dropPub();if(S.mode!=='sfu')useAll();$('#bCam').removeClass('on');seti('#bCam','camoff');$('#t'+S.pid+' video').remove();state()}
function camAsk(list){return new Promise(function(ok){let done=0;const btns=list.map(d=>'<button type="button" class="btn ghost" data-cam="'+esc(d.id)+'">'+esc(d.label)+'</button>').join('');const m=modal('<h3>'+t('room.cam.pick')+'</h3><div class="inl" style="margin-top:14px;gap:8px;flex-wrap:wrap">'+btns+'</div>');const fin=function(id){if(done)return;done=1;m.remove();ok(id)};m.on('click','[data-cam]',function(e){e.stopPropagation();fin($(this).attr('data-cam')||'')});m.on('click',function(e){if(e.target===m[0]||$(e.target).closest('.x').length)fin('')})})}
$('#bCam').click(async function(){if(camBusy)return;if(!(+S.me.mgr||+S.me.can_cam))return toast(t('err.nocam'));if(!+S.me.mgr&&!hostOn())return toast(t('err.nohost'));camBusy=1;try{if(L.cam){await stopCam();return}if(noMedia())return;const list=await camDevices();if(!list.length){toast(t('err.cam'));return}const id=list.length<2?list[0].id:await camAsk(list);if(!id||L.cam)return;await startCam(id)}finally{camBusy=0}});
function phoneish(){return (navigator.maxTouchPoints||0)>1||(window.matchMedia&&matchMedia('(pointer:coarse)').matches)}
function scrHold(on){if(!on){if(scrKeep){try{scrKeep.close()}catch(e){}}scrKeep=null;return}if(scrKeep)return;try{const ctx=new AudioContext();const g=ctx.createGain();g.gain.value=0;g.connect(ctx.destination);const s=ctx.createConstantSource();s.offset.value=0;s.connect(g);s.start();if(ctx.resume)ctx.resume();scrKeep=ctx}catch(e){}}
async function addScr(){if(noMedia())return;if(!navigator.mediaDevices.getDisplayMedia)return toast(t('err.scrdevice'));const k=0;scrAsk=1;try{const st=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});const tr=st.getVideoTracks()[0];if(!tr)throw new Error('no');try{tr.contentHint='detail'}catch(e){}L.scrS[k]=st;L.scr[k]=tr;tr.onended=()=>{setTimeout(()=>{if(document.hidden||document.visibilityState==='hidden')return;if(L.scr[k]===tr)stopScr(k)},700)};scrHold(1);if(S.mode==='sfu'){await sfuReady();await lk.localParticipant.publishTrack(tr,{source:LivekitClient.Track.Source.ScreenShare,videoEncoding:{maxFramerate:QP().fps,maxBitrate:QP().br}})}else useAll();state().always(ui)}catch(e){toast(t('err.scr'))}finally{scrAsk=0}}
function stopScr(k){const tr=L.scr[k];if(tr)tr.onended=null;if(S.mode==='sfu'){L.scr[k]=L.scrS[k]=null;$('#s'+S.pid+'-'+k).remove();if(lk)lk.localParticipant.setScreenShareEnabled(false).catch(()=>{});scrHold(0);state();return}if(!tr){scrHold(0);return}tr.stop();L.scr[k]=L.scrS[k]=null;useAll();$('#s'+S.pid+'-'+k).remove();scrHold(0);state()}
$('#bScr').click(()=>{if(L.scr[0])return stopScr(0);if(!(+S.me.mgr||+S.me.can_screen))return toast(t('err.noscr'));if(!+S.me.mgr&&!hostOn())return toast(t('err.nohost'));addScr()});
$('#bSpk').click(function(){spk=!spk;Object.values(pcs).forEach(o=>o.au&&(o.au.muted=!spk));$(this).toggleClass('on',spk);seti(this,spk?'spk':'spkoff')});
$('#bLink').click(()=>linkModal(S.room.link));
function goOut(){leaving=1;scrHold(0);if(lk)try{lk.disconnect()}catch(e){}Object.keys(pcs).forEach(drop);L.mic&&L.mic.stop();L.cam&&L.cam.stop();L.scr.forEach(tr=>tr&&tr.stop());api('leave').always(()=>location.href='index.php')}
function recPaint(){if(!rec)return;const tot=rec.total||0,done=Math.min(tot,rec.live||rec.sent||0),p=tot?Math.min(100,Math.round(done*100/tot)):0;$('#recbar').removeClass('na');$('#recpct').text(t('rec.up',{n:locn(p)}));$('#recbar .recfill').css('width',p+'%');$('#bLeave').prop('disabled',true)}
function recDone(){$('#recbar').addClass('na');$('#recbar .recfill').css('width',0);$('#bLeave').prop('disabled',false)}
$('#bLeave').click(()=>{if(rec){leaveAfter=1;$('#bLeave').prop('disabled',true);if(rec.mr&&rec.mr.state==='recording'){try{rec.mr.stop()}catch(e){}}recPaint();toast(t('rec.block'));return}goOut()});
addEventListener('beforeunload',e=>{if(!rec)return;e.preventDefault();e.returnValue=''});
addEventListener('popstate',()=>{if(!rec)return;try{history.pushState({rec:1},'')}catch(e){}if(rec.stopped)recPaint();toast(t('rec.block'))});
document.addEventListener('visibilitychange',()=>{if(rec&&rec.ctx&&rec.ctx.resume)rec.ctx.resume();if(scrKeep&&scrKeep.resume)scrKeep.resume();if(!rec||!rec.rc)return;$('#scrs video,#tiles video').each(function(){if(this.paused&&this.play)this.play().catch(function(){})});frame(rec.rc)});
addEventListener('pagehide',()=>{if(rec||scrAsk||L.scr[0]||phoneish()||!S.pid||!navigator.sendBeacon)return;const f=new FormData();f.append('pid',S.pid);if(window.CSRF)f.append('csrf',window.CSRF);navigator.sendBeacon('api.php?action=leave',f)});
const cv=$('#cv')[0],cx=cv.getContext('2d');let objs=[],gotFull=0,tool='pen',col='#111827',sz=6,cur=null,seq=0;
let files=[],fInk={},fHash='',fRender='',fReady=0,fId=0,pendFile=0,curFile=null,fTool='pen',fCol='#111827',fSz=6,fCur=null;
const canB=()=>+S.me.mgr||(hostOn()&&+S.me.can_board),canF=()=>+S.me.mgr||(hostOn()&&(+S.me.can_file||+S.me.can_board)),SHAPE=['line','arrow','rect','ell'];
function drawAt(g,w,h,o){g.save();g.lineCap=g.lineJoin='round';g.strokeStyle=g.fillStyle=o.c;g.lineWidth=o.w;
 if(o.t=='hl'){g.globalAlpha=.35;g.lineWidth=o.w*4}if(o.t=='er'){g.globalCompositeOperation='destination-out';g.lineWidth=o.w*4}
 const P=(o.p||[]).map(q=>[q[0]*w,q[1]*h]);if(!P.length){g.restore();return}
 if(o.t=='text'){const rtl=/[\u0600-\u06FF]/.test(o.s||'');g.font=(o.fs||16)+'px Vazirmatn,Tahoma,sans-serif';g.direction=rtl?'rtl':'ltr';g.textAlign=rtl?'right':'left';g.textBaseline='top';g.fillText(o.s||'',P[0][0],P[0][1])}
 else if(SHAPE.includes(o.t)){const a=P[0],b=P[1]||a;g.beginPath();
  if(o.t=='rect')g.rect(a[0],a[1],b[0]-a[0],b[1]-a[1]);else if(o.t=='ell')g.ellipse((a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(0,Math.abs(b[0]-a[0])/2),Math.max(0,Math.abs(b[1]-a[1])/2),0,0,7);
  else{g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);if(o.t=='arrow'){const ang=Math.atan2(b[1]-a[1],b[0]-a[0]),l=Math.max(o.w*4+12,Math.min(w,h)*0.035);[0.42,-0.42].forEach(d=>{g.moveTo(b[0],b[1]);g.lineTo(b[0]-l*Math.cos(ang+d),b[1]-l*Math.sin(ang+d))})}}g.stroke()}
 else{g.beginPath();P.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));if(P.length==1)g.lineTo(P[0][0]+.1,P[0][1]);g.stroke()}g.restore()}
function drawObj(o){drawAt(cx,W,H,o)}
function redraw(x){cx.clearRect(0,0,W,H);objs.forEach(drawObj);x&&drawObj(x)}
const pos=e=>{const r=cv.getBoundingClientRect();return[Math.round((e.clientX-r.left)/r.width*1e4)/1e4,Math.round((e.clientY-r.top)/r.height*1e4)/1e4]};
function commit(o){objs.push(o);redraw();sig(0,'wbadd',o)}
$(cv).on('pointerdown',e=>{if(!canB())return;e.preventDefault();const p=pos(e);
 if(tool=='text'){const s=prompt(t('tool.prompt'));if(s)commit({id:S.pid+'-'+(++seq),u:S.pid,t:'text',c:col,w:sz,p:[p],s:s.slice(0,200),fs:sz*3+16});return}
 cv.setPointerCapture(e.pointerId);cur={id:S.pid+'-'+(++seq),u:S.pid,t:tool,c:col,w:sz,p:SHAPE.includes(tool)?[p,p]:[p]}})
.on('pointermove',e=>{if(!cur)return;const p=pos(e);if(cur.t=='pen'){const l=cur.p[cur.p.length-1];if(Math.hypot((p[0]-l[0])*W,(p[1]-l[1])*H)<2)return;drawObj({...cur,p:[l,p]});cur.p.push(p)}
 else if(SHAPE.includes(cur.t)){cur.p[1]=p;redraw(cur)}else{const l=cur.p[cur.p.length-1];if(Math.hypot((p[0]-l[0])*W,(p[1]-l[1])*H)<2)return;cur.p.push(p);redraw(cur)}})
.on('pointerup pointercancel',()=>{if(!cur)return;const o=cur;cur=null;commit(o)});
$('#tools [data-tool]').click(function(){tool=$(this).data('tool');$('#tools [data-tool]').removeClass('on');$(this).addClass('on')});
$('#tools [data-c]').click(function(){col=$(this).data('c');$('#tools [data-c]').removeClass('on');$(this).addClass('on')});$('#wc').on('input',function(){col=this.value;$('#tools [data-c]').removeClass('on')});
$('#tools [data-sz]').click(function(){sz=+$(this).data('sz');$('#tools [data-sz]').removeClass('on');$(this).addClass('on')});
$('#wundo').click(()=>{for(let i=objs.length-1;i>=0;i--)if(objs[i].u==S.pid){const o=objs.splice(i,1)[0];redraw();sig(0,'wbundo',{id:o.id});return}});
$('#wgrid').click(function(){$(this).toggleClass('on');$('#cv').toggleClass('ng',!$(this).hasClass('on'))});
$('#wclr').click(()=>confirm(t('confirm.board'))&&(objs=[],redraw(),sig(0,'wbclear',1)));
$('#wsave').click(()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.drawImage(cv,0,0);saveAs(c.toDataURL('image/png'),'whiteboard.png')});
const fcv=$('#fcv')[0],fcx=fcv.getContext('2d');
function fredraw(extra){if(!fcv.width)return;fcx.clearRect(0,0,fcv.width,fcv.height);(fInk[fId]||[]).forEach(o=>drawAt(fcx,fcv.width,fcv.height,o));if(extra)drawAt(fcx,fcv.width,fcv.height,extra)}
function fPass(){const ink=curFile&&(curFile.kind==='image'||curFile.kind==='pdf');const pass=!ink||fTool==='hand'||!canF();$('#fcv').toggleClass('na',!ink).toggleClass('pass',!!pass);$('#ftools').toggleClass('na',!ink).toggleClass('ro',!canF())}
let pdfTask=0,pdfDoc=null,pdfLoad=null,pdfW=0,pdfBusy=0,pdfPend=0;
function pdfWorker(){const s=document.querySelector('script[data-worker]');return s?s.getAttribute('data-worker'):'assets/pdf.worker.min.js'}
function pdfDir(){let src=pdfWorker().split('?')[0];const i=src.lastIndexOf('/');return i>=0?src.slice(0,i+1):'assets/'}
function dropPdf(){pdfTask++;pdfPend=0;pdfBusy=0;pdfW=0;const load=pdfLoad,d=pdfDoc;pdfLoad=null;pdfDoc=null;if(load)try{load.destroy()}catch(e){}if(d)try{d.destroy()}catch(e){}$('#fpdf').empty().addClass('na')}
function paintPdf(token,w){if(!pdfDoc||token!==pdfTask)return Promise.resolve();const box=$('#fpdf')[0];if(!box)return Promise.resolve();const keep=box.scrollTop,dpr=Math.min(2,window.devicePixelRatio||1);box.innerHTML='';let chain=Promise.resolve();for(let i=1;i<=pdfDoc.numPages;i++){chain=chain.then(()=>{if(token!==pdfTask||!pdfDoc)return;return pdfDoc.getPage(i).then(page=>{if(token!==pdfTask)return;const base=page.getViewport({scale:1}),scale=Math.max(0.2,w/base.width)*dpr,vp=page.getViewport({scale}),c=document.createElement('canvas');c.className='ppg';c.width=Math.max(1,Math.floor(vp.width));c.height=Math.max(1,Math.floor(vp.height));c.style.width=Math.max(1,Math.floor(vp.width/dpr))+'px';c.style.height=Math.max(1,Math.floor(vp.height/dpr))+'px';box.appendChild(c);return page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise})})}return chain.then(()=>{if(token===pdfTask){pdfW=w;box.scrollTop=keep}})}
function queuePdf(){if(!pdfDoc||!curFile||curFile.kind!=='pdf')return;const box=$('#fpdf')[0];if(!box)return;const w=Math.max(80,Math.floor(box.clientWidth)-16);if(box.querySelector('canvas')&&Math.abs(w-pdfW)<4)return;const token=pdfTask;if(pdfBusy){pdfPend=1;return}pdfBusy=1;paintPdf(token,w).catch(()=>{}).then(()=>{if(token!==pdfTask)return;pdfBusy=0;if(pdfPend){pdfPend=0;queuePdf()}})}
function openPdf(url){const token=++pdfTask;pdfPend=0;pdfBusy=0;pdfW=0;const prevL=pdfLoad,prevD=pdfDoc;pdfLoad=null;pdfDoc=null;if(prevL)try{prevL.destroy()}catch(e){}if(prevD)try{prevD.destroy()}catch(e){}const box=$('#fpdf').empty().removeClass('na');if(!window.pdfjsLib){box.addClass('na');return}pdfjsLib.GlobalWorkerOptions.workerSrc=pdfWorker();pdfLoad=pdfjsLib.getDocument({url:url,withCredentials:true,disableRange:true,disableStream:true,cMapUrl:pdfDir()+'cmaps/',cMapPacked:true,standardFontDataUrl:pdfDir()+'standard_fonts/',disableFontFace:true,useSystemFonts:false});pdfLoad.promise.then(doc=>{if(token!==pdfTask){try{doc.destroy()}catch(e){}return}pdfDoc=doc;pdfLoad=null;queuePdf()}).catch(()=>{if(token===pdfTask)$('#fpdf').addClass('na')})}
function stopF(){fId=0;curFile=null;fCur=null;fRender='';const v=$('#fvid')[0];if(v){try{v.pause()}catch(e){}v.removeAttribute('src');try{v.load()}catch(e){}}$('#fimg').attr('src','').addClass('na');dropPdf();$('#fcv').addClass('na');$('#fview').addClass('na');$('#fempty').removeClass('na');$('#ftools').addClass('na');$('#fdl,#fdel').addClass('na')}
function fitFile(){const stage=$('#fstage')[0],view=$('#fview')[0];if(!stage||!view||!curFile)return;const sr=stage.getBoundingClientRect();if(sr.width<8||sr.height<8)return;
 if(curFile.kind==='video'){view.classList.add('full');view.style.width='100%';view.style.height='100%';return}
 if(curFile.kind==='pdf'){view.classList.add('full');view.style.width='100%';view.style.height='100%';const vr=view.getBoundingClientRect();const bw=Math.max(1,Math.floor(vr.width)),bh=Math.max(1,Math.floor(vr.height));if(fcv.width!==bw||fcv.height!==bh){fcv.width=bw;fcv.height=bh;fredraw()}fPass();queuePdf();return}
 const img=$('#fimg')[0],nw=img.naturalWidth||16,nh=img.naturalHeight||9;view.classList.remove('full');const k=Math.min(sr.width/nw,sr.height/nh);view.style.width=Math.max(1,Math.floor(nw*k))+'px';view.style.height=Math.max(1,Math.floor(nh*k))+'px';img.style.objectFit='fill';let bw=nw,bh=nh;if(bw>4096||bh>4096){const c=Math.min(4096/bw,4096/bh);bw=Math.max(1,Math.floor(bw*c));bh=Math.max(1,Math.floor(bh*c))}if(fcv.width!==bw||fcv.height!==bh){fcv.width=bw;fcv.height=bh}fredraw();fPass()}
function showFile(id){const f=files.find(x=>+x.id===+id);if(!f){stopF();renderFiles();return}if(+fId===+f.id&&curFile){requestAnimationFrame(fitFile);return}fId=+f.id;curFile=f;fCur=null;fRender='';$('#fempty').addClass('na');$('#fview').removeClass('na');const src='api.php?action=file_dl&id='+fId+'&view=1';
 const vid=$('#fvid').addClass('na');try{vid[0].pause()}catch(e){}vid.prop('src','');$('#fimg').addClass('na').attr('src','');dropPdf();$('#fcv').addClass('na');
 if(f.kind==='image'){$('#fimg').removeClass('na').off('load.f').on('load.f',()=>fitFile()).attr('src',src);$('#fcv').removeClass('na')}
 else if(f.kind==='pdf'){fTool='hand';$('#ftools [data-ftool]').removeClass('on').filter('[data-ftool=hand]').addClass('on');$('#fcv').removeClass('na');openPdf(src);requestAnimationFrame(()=>requestAnimationFrame(fitFile))}
 else{$('#fvid').removeClass('na').prop('src',src);requestAnimationFrame(fitFile)}
 if(f.kind==='image'||f.kind==='pdf')sig(0,'freq',{id:fId});renderFiles()}
function openHost(id){id=+id;if(!id)return;if(files.some(x=>+x.id===id)){pendFile=0;showFile(id)}else pendFile=id}
function syncFiles(list){list=Array.isArray(list)?list:[];const h=list.map(x=>[x.id,x.size,x.name].join(':')).join('|');const boot=!fReady;fReady=1;if(h!==fHash){fHash=h;files=list;if(fId&&!list.some(x=>+x.id===+fId)){if(+pendFile===+fId)pendFile=0;stopF()}fRender='';renderFiles();if(!boot&&view!=='files')$('#vt [data-v=files]').addClass('dot')}else if(boot)renderFiles();if(pendFile&&files.some(x=>+x.id===pendFile)){const id=pendFile;pendFile=0;showFile(id)}}
function renderFiles(){const mg=+S.me.mgr?1:0,up=!!(mg||+S.me.can_file);$('#fdl').toggleClass('na',!fId);$('#fdel').toggleClass('na',!(mg&&fId));$('#fhint').toggleClass('na',!up);$('#fnote').toggleClass('na',!!up||!fId);fPass();const mark=fHash+'|'+fId+'|'+up+'|'+mg+'|'+(curFile?curFile.kind:'');if(mark===fRender)return;fRender=mark;
 const kind=k=>k==='video'?'video':k==='pdf'?'sheet':'pic';
 const upBtn=up?`<button type="button" class="fitem fup">${ic('plus',16)}<span class="gx"><b>${esc(t('room.files.up'))}</b></span></button>`:'';
 const rows=files.map(f=>`<button type="button" class="fitem${+f.id===+fId?' on':''}" data-id="${+f.id}">${ic(kind(f.kind),16)}<span class="gx"><b>${esc(f.name)}</b><small>${esc(fmtB(f.size))}</small></span></button>`).join('');
 $('#flist').html(upBtn+rows+(files.length?'':`<div class="fpad mu">${esc(t('room.files.empty'))}</div>`))}
$('#flist').on('click','.fitem',function(){if($(this).hasClass('fup')){if(!(+S.me.mgr||+S.me.can_file))return toast(t('err.nofileperm'));if(!+S.me.mgr&&!hostOn())return toast(t('err.nohost'));$('#finput').click();return}const id=+$(this).data('id');showFile(id);if((+S.me.mgr||(hostOn()&&+S.me.can_file))&&id)sig(0,'fopen',{id})});
$('#finput').on('change',function(){const f=this.files&&this.files[0];this.value='';if(!f)return;if(!(+S.me.mgr||+S.me.can_file))return toast(t('err.nofileperm'));if(!+S.me.mgr&&!hostOn())return toast(t('err.nohost'));const fd=new FormData();fd.append('pid',S.pid);fd.append('f',f);if(window.CSRF)fd.append('csrf',window.CSRF);$.ajax({url:'api.php?action=file_up',method:'POST',data:fd,processData:false,contentType:false,dataType:'json'}).done(r=>{toast(t('room.files.upok'));const id=+(r&&r.id);if(!id)return;pendFile=id;setView('files');sig(0,'fopen',{id})}).fail(x=>toast((x.responseJSON||{}).error||t('err.net')))});
$('#fdl').click(()=>{if(!fId)return;const href='api.php?action=file_dl&id='+encodeURIComponent(fId);const name=(curFile&&curFile.name)||'file';if(iosish()){try{if(!window.open(href,'_blank'))saveAs(href,name)}catch(e){saveAs(href,name)}return}saveAs(href,name)});
$('#fdel').click(()=>{if(!+S.me.mgr||!fId)return;if(!confirm(t('confirm.file')))return;const id=fId;api('file_del',{id}).done(()=>{files=files.filter(x=>+x.id!==+id);if(+fId===+id)stopF();fHash='';fRender='';syncFiles(files)})});
$('#ftools [data-ftool]').click(function(){fTool=$(this).data('ftool');$('#ftools [data-ftool]').removeClass('on');$(this).addClass('on');fPass()});
$('#ftools [data-fc]').click(function(){fCol=$(this).data('fc');$('#ftools [data-fc]').removeClass('on');$(this).addClass('on')});
$('#fc').on('input',function(){fCol=this.value;$('#ftools [data-fc]').removeClass('on')});
$('#ftools [data-fsz]').click(function(){fSz=+$(this).data('fsz');$('#ftools [data-fsz]').removeClass('on');$(this).addClass('on')});
const fpos=e=>{const r=fcv.getBoundingClientRect(),w=r.width||1,h=r.height||1;return[Math.round((e.clientX-r.left)/w*1e4)/1e4,Math.round((e.clientY-r.top)/h*1e4)/1e4]};
function fcommit(o){if(!fId)return;(fInk[fId]=fInk[fId]||[]).push(o);fredraw();sig(0,'fadd',{id:fId,o})}
$(fcv).on('pointerdown',e=>{if(!canF()||!fId||!curFile||curFile.kind==='video'||fTool==='hand')return;e.preventDefault();const p=fpos(e);
 if(fTool=='text'){const s=prompt(t('tool.prompt'));if(s)fcommit({id:S.pid+'-f'+(++seq),u:S.pid,t:'text',c:fCol,w:fSz,p:[p],s:s.slice(0,200),fs:fSz*3+16});return}
 fcv.setPointerCapture(e.pointerId);fCur={id:S.pid+'-f'+(++seq),u:S.pid,t:fTool,c:fCol,w:fSz,p:SHAPE.includes(fTool)?[p,p]:[p]}})
.on('pointermove',e=>{if(!fCur)return;const p=fpos(e);if(fCur.t=='pen'){const l=fCur.p[fCur.p.length-1];if(Math.hypot((p[0]-l[0])*fcv.width,(p[1]-l[1])*fcv.height)<2)return;drawAt(fcx,fcv.width,fcv.height,Object.assign({},fCur,{p:[l,p]}));fCur.p.push(p)}
 else if(SHAPE.includes(fCur.t)){fCur.p[1]=p;fredraw(fCur)}else{const l=fCur.p[fCur.p.length-1];if(Math.hypot((p[0]-l[0])*fcv.width,(p[1]-l[1])*fcv.height)<2)return;fCur.p.push(p);fredraw(fCur)}})
.on('pointerup pointercancel',()=>{if(!fCur)return;const o=fCur;fCur=null;fcommit(o)});
fcv.addEventListener('wheel',e=>{if(!curFile||curFile.kind!=='pdf')return;const box=$('#fpdf')[0];if(!box)return;box.scrollTop+=e.deltaY;box.scrollLeft+=e.deltaX;e.preventDefault()},{passive:false});
$('#fundo').click(()=>{if(!canF()||!fId)return;const a=fInk[fId]||[];for(let i=a.length-1;i>=0;i--)if(a[i].u==S.pid){const o=a.splice(i,1)[0];fredraw();sig(0,'fundo',{id:fId,sid:o.id});return}});
$('#fclr').click(()=>{if(!+S.me.mgr||!fId)return;if(!confirm(t('confirm.fclear')))return;fInk[fId]=[];fredraw();sig(0,'fclear',{id:fId})});
function mixAdd(st){if(rec&&st&&st.getAudioTracks().length)try{rec.ctx.createMediaStreamSource(st).connect(rec.dest)}catch(e){}}
function frame(rc){const x=rc.getContext('2d'),w=rc.width,h=rc.height;
 if(view=='board'){x.fillStyle='#fff';x.fillRect(0,0,w,h);const k=Math.min(w/W,h/H);x.drawImage(cv,(w-W*k)/2,(h-H*k)/2,W*k,H*k)}
 else{let vs=$('#scrs video').toArray();if(!vs.length)vs=$('#tiles video').toArray();vs=vs.filter(v=>v.readyState>=2&&v.videoWidth);if(!vs.length){if(rec&&rec.vt&&rec.vt.requestFrame)try{rec.vt.requestFrame()}catch(e){}return}x.fillStyle='#0f172a';x.fillRect(0,0,w,h);const c=Math.ceil(Math.sqrt(vs.length)),rw=Math.ceil(vs.length/c),cw=w/c,ch=h/rw;vs.forEach((v,i)=>{const k=Math.min(cw/v.videoWidth,ch/v.videoHeight);x.drawImage(v,(i%c)*cw+(cw-v.videoWidth*k)/2,Math.floor(i/c)*ch+(ch-v.videoHeight*k)/2,v.videoWidth*k,v.videoHeight*k)})}
 if(rec&&rec.vt&&rec.vt.requestFrame)try{rec.vt.requestFrame()}catch(e){}}
$('#bRec').click(async function(){if(rec){try{rec.mr.stop()}catch(e){}return}if(!S.recOn)return toast(t('err.rec.off'));
 const mt=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(x=>window.MediaRecorder&&MediaRecorder.isTypeSupported(x));if(!mt)return toast(t('err.rec.browser'));
 const ctx=new AudioContext();if(ctx.resume)ctx.resume();const dest=ctx.createMediaStreamDestination(),keep=ctx.createGain();keep.gain.value=0;keep.connect(ctx.destination);const bias=ctx.createConstantSource();bias.offset.value=0.001;bias.connect(dest);bias.start();const rc=document.createElement('canvas');rc.width=1280;rc.height=720;
 let mr,vt;try{vt=rc.captureStream(15).getVideoTracks()[0];mr=new MediaRecorder(new MediaStream([vt,...dest.stream.getAudioTracks()]),{mimeType:mt,videoBitsPerSecond:1500000})}catch(e){ctx.close();return toast(t('err.rec.browser'))}
 let id;try{id=(await api('rec_start',{ext:mt.includes('mp4')?'mp4':'webm'})).id}catch(e){ctx.close();return}
 if(!id){ctx.close();return toast(t('err.nosave'))}
 const r=rec={ctx,dest,keep,id,n:0,q:Promise.resolve(),bad:0,mr,vt,rc,total:0,sent:0,live:0,stopped:0};Object.values(pcs).forEach(o=>mixAdd(o.rs[0]));if(L.mic)mixAdd(new MediaStream([L.mic]));setView(view);
 r.tm=setInterval(()=>frame(rc),66);
 mr.ondataavailable=e=>{if(!e.data||!e.data.size)return;if(e.data.size>16*1048576){r.bad=1;try{mr.stop()}catch(ex){}return}const sz=e.data.size;r.total+=sz;const fd=new FormData();fd.append('pid',S.pid);fd.append('id',id);fd.append('n',r.n++);fd.append('f',e.data,'c.'+(mt.includes('mp4')?'mp4':'webm'));if(window.CSRF)fd.append('csrf',window.CSRF);
  r.q=r.q.then(()=>new Promise((ok,no)=>{const base=r.sent,x=new XMLHttpRequest();x.open('POST','api.php?action=rec_chunk');x.withCredentials=true;if(window.CSRF)x.setRequestHeader('X-CSRF',window.CSRF);x.upload.onprogress=ev=>{if(!ev.lengthComputable)return;r.live=base+Math.min(sz,ev.loaded||0);if(r.stopped)recPaint()};x.onload=()=>{if(x.status>=200&&x.status<300){r.sent=base+sz;r.live=r.sent;if(r.stopped)recPaint();ok()}else no()};x.onerror=no;x.send(fd)})).catch(()=>{r.bad=1;try{if(mr.state==='recording')mr.stop()}catch(ex){}})};
 mr.onerror=()=>{r.bad=1;try{if(mr.state==='recording')mr.stop()}catch(e){}};
 mr.onstop=()=>{clearInterval(r.tm);r.stopped=1;recPaint();const fin=()=>{try{ctx.close()}catch(e){}const bad=r.bad;rec=null;recDone();$('#bRec').removeClass('rec');setView(view);if(leaveAfter){leaveAfter=0;toast(t(bad?'err.nosave':'rec.saved'));if(!bad)goOut();return}toast(t(bad?'err.nosave':'rec.saved'))};r.q.then(fin).catch(fin)};
 try{mr.start(5000)}catch(e){clearInterval(r.tm);ctx.close();rec=null;return toast(t('err.rec.browser'))}
 try{history.pushState({rec:1},'')}catch(e){}
 $('#bRec').addClass('rec');toast(t('rec.started'))});
});
