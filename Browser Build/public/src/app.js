'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const PREFIX='aod.block01.', SCHEMA=1;
const CHAPTER_CARDS={
 '07':{image:'../assets/chapters/07-all-our-decembers.webp',title:'All Our Decembers',button:'Continue'},
 '01':{image:'../assets/chapters/01-coming-home.webp',title:'Coming Home',button:'Begin'},
 '02':{image:'../assets/chapters/02-somewhere-else.webp',title:'Somewhere Else',button:'Continue'},
 '03':{image:'../assets/chapters/03-old-acquaintances.webp',title:'Old Acquaintances',button:'Continue'},
 '04':{image:'../assets/chapters/04-the-missing-hours.webp',title:'The Missing Hours',button:'Continue'},
 '06':{image:'../assets/chapters/06-all-is-bright.webp',title:'All Is Bright',button:'Continue'},
 '05':{image:'../assets/chapters/05-christmas-eve.webp',title:'Christmas Eve',button:'Continue'}
};
function showChapterCard(key){audioCard();$('#end-title').hidden=true;$('#ending').classList.remove('final-credits');const card=CHAPTER_CARDS[key];$('#ending').classList.add('chapter-card');$('#ending').style.backgroundImage=`url('${card.image}')`;$('#ending').setAttribute('aria-label',card.title);$('#next-block').textContent=card.button;$('#next-block').hidden=false;$('#reading').hidden=true;$('#ending').hidden=false;$('#cast').replaceChildren();$('#foreground').hidden=true;}
let story,state=null,current=null,choice=null,busy=false,typing=false,auto=false,skip=false,mode='menu',timer,autoTimer,epoch=0,restoreFocus=null,backstack=[];
const prefs=Object.assign({speed:35,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,music:7,ambience:25,sfx:40,ui:15,master:100,mute:false},readStore('preferences')||{});
let readIDs=new Set(readStore('read')||[]);
function notice(text){$('#notice').textContent=text;$('#notice').hidden=false;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('#notice').hidden=true,6000)}
function readStore(key){try{return JSON.parse(localStorage.getItem(PREFIX+key)||'null')}catch(e){setTimeout(()=>notice('Saving is unavailable in this browser. You can still read this session.'),100);return null}}
function writeStore(key,value){try{localStorage.setItem(PREFIX+key,JSON.stringify(value));return true}catch(e){notice('Your browser could not save. Please allow local storage or try another browser.');return false}}
function clone(x){return JSON.parse(JSON.stringify(x))}
function applyPrefs(){document.body.classList.toggle('reduced',prefs.reduced);gameAudio.prefs(prefs)}
function stopTimers(){clearInterval(holdTimer);clearInterval(timer);clearTimeout(autoTimer);clearInterval(phoneDraftTimer);phoneDraftActive=false;typing=false}
function scene(){return story.scenes[state.si]}
function record(){return state.branch?story.choices[state.branch.key][state.branch.option].lines[state.branch.index]:scene().lines[state.li]}
function snapshot(){return {...clone(state),schema:SCHEMA,block:scene().id.match(/^B(0[234567])/)?.[1]||'01',sceneID:scene().id,lineID:current?.id||record()?.id,readIDs:[...readIDs],timestamp:Date.now(),rollback:clone(backstack)}}
function save(slot,quiet=false){if(!state||busy||(!current&&!choice&&!state.completed&&!state.introPending))return false;const ok=writeStore(slot,snapshot());if(ok&&!quiet)notice('Game saved.');return ok}
async function load(slot){if(loadingChapter)return;audioNavigate(false);const s=restoreStablePosition(readStore(slot));if(!s||s.schema!==SCHEMA||!['01','02','03','04','05','06','07'].includes(s.block)||!story.scenes[s.si])return notice('This save is unavailable or incompatible.');epoch++;stopTimers();auto=skip=false;closeModal();await ensureChapter(chapterKey(story.scenes[s.si].id));audioChapter(chapterKey(story.scenes[s.si].id));backstack=s.rollback||[];delete s.rollback;state=s;if(s.sceneID==='B06S08'&&(s.lineID==='B06_END'||s.completed||s.li>=scene().lines.length))state.completed=true;readIDs=new Set([...readIDs,...(s.readIDs||[])]);closeModal();$('#menu').hidden=true;$('#ending').hidden=true;$('#reading').hidden=false;$('#stage').classList.remove('ui-hidden');mode='game';busy=false;current=null;choice=null;$('#curtain').classList.remove('closed');paintWorld();if(s.introPending){mode='ending';showChapterCard('01')}else if(s.completed)finish();else renderStable();preloadOtherChapters(chapterKey(scene().id));}
function shownBackground(s=state){
 if(s.si===0){const r=s.branch?null:story.scenes[0].lines[s.li];return r?.speaker?.includes('(text)')?'BG01_phone':'BG01_seated'}
 return s.background;
}
function syncKeepsake(){const id=current&&state.visual?.objectOverlay;$('#keepsake').hidden=!id;$('#stage').classList.toggle('viewing-keepsake',!!id);if(id)$('#keepsake img').src=assetPath(id)}
function needsBeforeMorning(){return scene().id.startsWith('B06')&&!state.history.some(x=>x.id==='B06S09_048')}
function paintWorld(){ syncKeepsake();const cg=state.background?.startsWith('CG');$('#background').classList.toggle('cinematic',!!cg); $('#foreground').hidden=!state.visual?.foreground;if(state.visual?.foreground)$('#foreground').src=assetPath(state.visual.foreground); $('#background').style.backgroundImage=`url('../assets/backgrounds/${shownBackground()}.webp')`;paintCast(); }
function acting(){
 if(/^B0[234567]/.test(scene().id)){state.visual=clone(BLOCK02_PRESENTATION[current.id]);state.background=state.visual.background;return}

 if(!state.presentation)state.presentation={partner:null,emotions:{}};
 const who=current?.speaker?.toLowerCase();
 if(!who||who==='narrator'||who.includes('('))return;
 const outfit=state.si<=2?'out':'in';
 let token=who==='victor'?`victor_${outfit}`:(state.cast||[]).find(t=>t.startsWith(who+'_'));
 if(!token&&state.si===2&&['isla','julian'].includes(who))token=who+'_out';
 if(!token)return;
 let emotion=DIRECTION[current.id]||current.expression||'neutral';
 if(!EXPRESSIONS[token]?.includes(emotion))emotion='neutral';
 state.presentation.emotions[token]=emotion;
 if(who!=='victor')state.presentation.partner=token;
}
function paintCast(){
 if(/^B0[234567]/.test(scene().id))return paintBlock02();
 $('#cast').dataset.layout='standing';

 const host=$('#cast');let tokens=[];const speaker=current?.speaker?.toLowerCase();
 if(state.si>0){
  const victor=state.si<=2?'victor_out':'victor_in';
  const possible=state.si===2?['isla_out','julian_out']:(state.cast||[]);
  let partner=possible.includes(state.presentation?.partner)?state.presentation.partner:possible[0];
  if(speaker&&possible.some(t=>t.startsWith(speaker+'_')))partner=possible.find(t=>t.startsWith(speaker+'_'));
  if(partner)tokens=[victor,partner];else if(current?.speaker==='Victor')tokens=[victor];
 }
 $('#cast').dataset.count=tokens.length;
 const wanted=tokens.map((token,i)=>{const person=token.split('_')[0],speaking=speaker===person;let expression=state.presentation?.emotions?.[token]||'neutral';if(!EXPRESSIONS[token]?.includes(expression))expression='neutral';return {token,person,speaking,path:`../assets/characters/${person}/${token}_${expression}.png`,x:tokens.length===1?50:i===0?28:72}});
 for(const el of [...host.children])if(!tokens.includes(el.dataset.token))el.remove();
 for(const w of wanted){let img=host.querySelector(`[data-token="${w.token}"]`);if(!img){img=new Image();img.dataset.token=w.token;img.alt=w.person[0].toUpperCase()+w.person.slice(1);host.append(img)}img.className='character '+(w.speaking?'speaking':'listening');if(img.getAttribute('src')!==w.path)img.src=w.path;img.style.left=w.x+'%';}
}
function remember(){
 const {rollback,history,readIDs,...rest}=state;
 backstack.push({...clone(rest),sceneID:scene().id,lineID:record()?.id,historyLength:history.length});
 if(backstack.length>600)backstack.shift();
}
async function goBack(){
 if(busy||$('#modal').open||!backstack.length||!['game','ending'].includes(mode))return;
 audioNavigate(false);epoch++;stopTimers();auto=skip=false;const old=backstack.pop(),history=state.history.slice(0,old.historyLength);delete old.historyLength;
 state=restoreStablePosition({...old,history,completed:false});current=null;choice=null;busy=false;mode='game';
 $('#ending').hidden=true;$('#reading').hidden=false;$('#stage').classList.remove('ui-hidden');$('#curtain').classList.remove('closed');
 await ensureChapter(chapterKey(scene().id));renderStable();if(typing)renderStable.complete();save('autosave',true);
}
// Shared phone presentation for every chapter; story text and save schema stay intact.
let phoneDraftTimer,phoneDraftActive=false;
const PHONE_BEATS={
 B07S05_038:{owner:'Victor',contact:'Isla',date:'26 December',outgoing:true,message:"I'm safe. I'm coming back. I need some time. Please don't wait up."},
 B07S05_039:{owner:'Victor',contact:'Isla',date:'26 December',message:"Of course, sweetheart. The door is unlocked."},
 B07S07_005:{owner:'Victor',contact:'Eleanor',date:'27 December',image:'PHONE_JULIAN_SKETCH',imageAlt:'Eleanor’s terrible drawing of Julian on the plane',message:"Are you all right? Isla says you've had a difficult evening."},
 B07S07_006:{owner:'Victor',contact:'Eleanor',date:'27 December',draft:"I'm safe."},
 B07S07_008:{owner:'Victor',contact:'Eleanor',date:'27 December',outgoing:true,message:"I'm safe. I need a few days. Please don't come over yet. I'll explain when I can."},
 B07S07_009:{owner:'Victor',contact:'Eleanor',date:'27 December',message:"All right. I'm here. You don't have to explain today."},
 B07S12_019:{owner:'Victor',contact:'Isla',date:'29 December',outgoing:true,message:"Can we talk when I get back? Just you and me."},
 B07S12_020:{owner:'Victor',contact:'Isla',date:'29 December',message:"Of course. I'll be here."},
 B06S04_004:{owner:'Julian',contact:'Clara',message:"Happy Christmas, Dad. You can send me a letter when you get home. Thomas doesn't want one at the moment."},
 B06S04_010:{owner:'Julian',contact:'Clara',outgoing:true,message:"Happy Christmas, Clara. Thank you for yesterday. I'll write when I'm home. I understand about Thomas."},
 B06S06_026:{owner:'Victor',contact:'Isla',image:'CG60'},
 B06S08_020:{owner:'Victor',contact:'Julian',image:'CG60'},
 B04S03_020:{owner:'Isla',contact:'Julian',time:'14:20',outgoing:true,message:"We're heading to the station now. Are you on your way?"},
 B04S05_025:{owner:'Isla',contact:'Julian',message:"I'm safe. I'm sorry. I'll explain when I get back."},
 B04S05_026:{repeatOf:'B04S05_025',owner:'Isla',contact:'Julian',message:"I'm safe. I'm sorry. I'll explain when I get back."},
 B04S05_031:{repeatOf:'B04S05_025',owner:'Isla',contact:'Julian',message:"I'm safe. I'm sorry. I'll explain when I get back.",draft:"Four hours, Julian. I've been worried sick. Where are you?"},
 B04S05_040:{owner:'Isla',contact:'Ruth',outgoing:true,message:"Thank you. I'll meet you at the station. I could really use the company."},
 B05S01_047:{owner:'Victor',contact:'Isla',outgoing:true,message:"We've found Julian. We're getting a taxi back now. I'll explain when we get there."}
};
function animatePhoneDraft(text){
 const compose=$('.chat-compose span');let tick=0;const hold=24,end=text.length*2+hold;
 phoneDraftActive=true;compose.textContent='';compose.classList.add('draft-text');
 phoneDraftTimer=setInterval(()=>{
  if($('#modal').open||document.hidden||$('#stage').classList.contains('ui-hidden'))return;
  tick++;const count=tick<=text.length?tick:tick<=text.length+hold?text.length:Math.max(0,end-tick);
  compose.textContent=text.slice(0,count);
  if(tick>=end){clearInterval(phoneDraftTimer);phoneDraftActive=false;compose.classList.remove('draft-text');compose.textContent='Message';if(!typing)schedule()}
 },prefs.reduced?25:55);
}
function phoneName(s){return (s||'').replace(/\s*\(text\)/i,'').trim()}
function phoneMessages(owner,contact,lines){
 const rows=[],seen=new Set();
 // Run history contains only visited beats; current-scene prefix supplies older saves and the current beat.
 const candidates=[...state.history,...lines];
 for(const line of candidates){
  const b=PHONE_BEATS[line.id]||line.phone;
  if(b){
   if(b.owner!==owner||b.contact!==contact||(!b.message&&!b.image))continue;
   const id=b.repeatOf||line.id;if(seen.has(id))continue;seen.add(id);
   rows.push({id,speaker:b.outgoing?owner:contact,text:b.message||'',image:b.image,imageAlt:b.imageAlt,date:b.date,time:b.time});
  }else if(lines.some(x=>x.id===line.id)&&/\(text\)/i.test(line.speaker||'')&&[owner,contact].includes(phoneName(line.speaker))){
   if(seen.has(line.id))continue;seen.add(line.id);rows.push(line);
  }
 }
 return rows;
}
function syncPhone(){
 clearInterval(phoneDraftTimer);phoneDraftActive=false;$('.chat-compose span').textContent='Message';$('.chat-compose span').classList.remove('draft-text');
 const direct=/\(text\)/i.test(current?.speaker||''),beat=PHONE_BEATS[current?.id]||current?.phone;
 const texting=direct||!!beat;
 $('#stage').classList.toggle('texting',direct);$('#stage').classList.toggle('phone-with-dialogue',!!beat&&!direct);$('#phone').hidden=!texting;
 if(!texting)return;
 const owner=beat?.owner||'Victor';
 // Rebuild from the current scene and chosen branch so rollback/load cannot leak later messages.
 const lines=scene().lines.slice(0,state.li+(state.branch?0:1));
 if(state.branch)lines.push(...story.choices[state.branch.key][state.branch.option].lines.slice(0,state.branch.index+1));
 const textLines=lines.filter(x=>/\(text\)/i.test(x.speaker||''));
 const contact=beat?.contact||phoneName([...textLines].reverse().find(x=>phoneName(x.speaker)!==owner)?.speaker)||'Messages';
 const dates={'01':'21 December','02':'22 December','03':'23 December','04':'24 December','05':'24 December','06':'25 December'};
 const block=scene().id.match(/^B(\d+)/)?.[1]||'01',dateText=beat?.date||scene().date||dates[block]||'';
 const avatarPath=name=>name==='Clara'?'../assets/characters/clara/clara_d24_in_standing_neutral.webp':`../assets/characters/${name.toLowerCase()}/base.png`;
 const header=$('.chat-header .avatar');header.src=avatarPath(contact);header.alt=contact;header.onerror=()=>{header.hidden=true};header.onload=()=>{header.hidden=false};
 $('.chat-header strong').textContent=contact;$('#phone').setAttribute('aria-label',`${owner}'s conversation with ${contact}`);
 $('.phone-status span').textContent=beat?.time||(block==='01'?'16:42':'Messages');
 const log=$('#chat-log');log.replaceChildren();let lastMessageDate='';
 const texts=phoneMessages(owner,contact,lines);
 for(const line of texts){const messageDate=line.date||dates[line.id.match(/^B(\d+)/)?.[1]]||dateText;if(messageDate!==lastMessageDate){const date=document.createElement('span');date.className='chat-date';date.textContent=messageDate;log.append(date);lastMessageDate=messageDate;}const name=phoneName(line.speaker),outgoing=name===owner,row=document.createElement('div');row.className='message-row'+(outgoing?' outgoing':'')+(direct&&line.id===current.id?' new-message':'');row.dataset.id=line.id;
 const avatar=new Image();avatar.className='avatar';avatar.alt=name;avatar.src=avatarPath(name);avatar.onerror=()=>{avatar.hidden=true};
 const bubble=document.createElement('div');bubble.className='bubble';const label=document.createElement('span');label.className='bubble-name';label.textContent=name;const text=document.createElement('span');text.className='message-text';text.textContent=direct&&line.id===current.id&&!prefs.reduced&&!skip?'•••':line.text;const meta=document.createElement('small');meta.className='message-meta';meta.textContent=line.time||(block==='01'?'16:42':'');if(outgoing)meta.textContent+='  ✓✓';if(line.image){const photo=new Image();photo.src=assetPath(line.image);photo.alt=line.imageAlt||'Shared photograph';photo.className='chat-photo';bubble.append(label,photo);if(line.text)bubble.append(text);bubble.append(meta)}else bubble.append(label,text,meta);row.append(avatar,bubble);log.append(row);}

 $('#chat-status').textContent=direct&&!prefs.reduced?(phoneName(current.speaker)===owner?'Sending…':'typing…'):(beat?.status||'Messages');
 if(beat?.draft)animatePhoneDraft(beat.draft);
 requestAnimationFrame(()=>log.scrollTo({top:log.scrollHeight,behavior:prefs.reduced?'instant':'smooth'}));
}
async function fade(change,duration=650){busy=true;const ticket=epoch;$('#curtain').style.setProperty('--duration',(prefs.reduced?0:duration/2)+'ms');$('#curtain').classList.add('closed');await delay(prefs.reduced?0:duration/2);if(ticket!==epoch)return;change();$('#curtain').classList.remove('closed');await delay(prefs.reduced?0:duration/2);if(ticket===epoch)busy=false;}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function enterScene(initial=false){const sc=scene();audioChapter(chapterKey(sc.id));await ensureChapter(chapterKey(sc.id));preloadOtherChapters(chapterKey(sc.id));state.background=sc.background;state.cast=[...sc.cast];state.loops={music:sc.music,ambience:sc.ambience};state.presentation={partner:null,emotions:{}};state.visual=/^B0[234567]/.test(sc.id)?clone(BLOCK02_PRESENTATION[sc.lines[0].id]):null;current=null;await fade(paintWorld,initial?800:650);await resolve();save('autosave',true)}
function stepPointer(){if(state.branch){state.branch.index++;if(state.branch.index>=story.choices[state.branch.key][state.branch.option].lines.length){state.branch=null;state.li++}}else state.li++}
async function resolve(){const ticket=epoch;while(ticket===epoch){if(state.li>=scene().lines.length&&!state.branch){state.si++;state.li=0;if(state.si>=story.scenes.length)return finish();return enterScene()}
const r=record();if(!r.cue||r.cue==='visual:hold'){current=r;choice=null;const bg=shownBackground();if((state.si===0||/^B0[234567]/.test(scene().id))&&!$('#background').style.backgroundImage.includes((BLOCK02_PRESENTATION[r.id]?.background||bg)+'.webp'))await fade(renderStable,450);else renderStable();return}const [type,value]=r.cue.split(':');if(BLOCK02_PRESENTATION[r.id]){state.visual=clone(BLOCK02_PRESENTATION[r.id]);state.background=state.visual.background;}if(type==='choice'){current=null;choice=value;renderStable();save('autosave',true);return}if(type==='end')return finish();if(type==='background'){state.background=value;await fade(paintWorld)}else if(type==='cast'){state.cast=value==='none'?[]:value.split(',');paintCast()}else if(type==='music'||type==='ambience'){state.loops[type]=value}else if(type==='sfx'){state.lastAudioCue={id:r.id,name:value};audioCue(r.id);}stepPointer();}}
function renderStable(){stopTimers();const r=record();audioBeat(r);$('#choices').replaceChildren();$('#choices').hidden=true;$('#dialogue').hidden=false;syncBeatDecorations(r);if(r?.cue==='visual:hold'){renderHold(r);return}if(r?.cue?.startsWith('choice:')){current=null;choice=r.cue.slice(7);syncPhone();paintWorld();auto=skip=false;$('#choices').hidden=false;$('#text').textContent='';$('#speaker').hidden=true;$('#advance').hidden=true;story.choices[choice].forEach((option,i)=>{const b=document.createElement('button');b.textContent=option.label;b.onclick=e=>{e.stopPropagation();choose(i)};$('#choices').append(b)});$('#choices').tabIndex=-1;$('#choices').focus({preventScroll:true});updateControls();return}
current=r;choice=null;acting();paintWorld();syncPhone();const wasRead=readIDs.has(r.id);if(skip&&!wasRead)skip=false;const label=$('#speaker');label.hidden=r.speaker==='Narrator';label.textContent=r.speaker?.replace(' (text)','')||'';label.classList.toggle('phone',r.speaker?.includes('(text)'));$('#text').textContent='';$('#advance').hidden=true;updateControls();let i=0;typing=true;const full=()=>{clearInterval(timer);typing=false;$('#text').textContent=r.text;const message=$('#chat-log .new-message .message-text');if(message&&r.speaker?.includes('(text)')){message.textContent=r.text;$('#chat-status').textContent='Messages';requestAnimationFrame(()=>$('#chat-log').scrollTo({top:$('#chat-log').scrollHeight,behavior:prefs.reduced?'instant':'smooth'}))}$('#advance').hidden=false;readIDs.add(r.id);writeStore('read',[...readIDs]);if(state.history.at(-1)?.id!==r.id)state.history.push({id:r.id,speaker:r.speaker,text:r.text});schedule()};renderStable.complete=full;if(prefs.speed>=100||prefs.reduced||skip)full();else if(r.speaker?.includes('(text)'))timer=setTimeout(full,450);else timer=setInterval(()=>{if($('#modal').open)return;i++;$('#text').textContent=r.text.slice(0,i);if(i>=r.text.length)full()},1000/prefs.speed);}
function schedule(){clearTimeout(autoTimer);if(current?.cue==='visual:hold'){scheduleHold();return;}if(!auto&&!skip)return;if(phoneDraftActive)return;if($('#modal').open||document.hidden||mode!=='game'||choice)return;autoTimer=setTimeout(()=>advance(),skip?100:Math.max(1500,current.text.split(/\s+/).length/3*1000))}
function updateControls(){ $('#auto').setAttribute('aria-pressed',auto);$('#skip').setAttribute('aria-pressed',skip);$$('[data-action=back]').forEach(b=>b.disabled=!backstack.length); }
function advance(){if(mode==='ending'&&!busy&&!$('#next-block').hidden)return continueBlock();if(mode!=='game'||busy||$('#modal').open||choice)return;if($('#stage').classList.contains('ui-hidden')){$('#stage').classList.remove('ui-hidden');schedule();return}if(typing){renderStable.complete();return}if(phoneDraftActive)return;audioNavigate(true);stopTimers();remember();stepPointer();resolve()}
function choose(i){if(!choice||busy)return;audioNavigate(true);remember();const key=choice;Object.assign(state.flags,story.choices[key][i].flag);state.branch={key,option:i,index:0};choice=null;resolve();save('autosave',true)}
async function start(){epoch++;stopTimers();backstack=[];auto=skip=false;state={si:0,li:0,branch:null,flags:{},history:[],background:'BG01',cast:[],loops:{},completed:false,introPending:true};mode='ending';current=null;choice=null;$('#menu').hidden=true;$('#ending').hidden=true;$('#reading').hidden=true;$('#stage').classList.remove('ui-hidden','texting');$('#phone').hidden=true;save('autosave',true);await fade(()=>showChapterCard('01'),800)}
async function finish(){$('#keepsake').hidden=true;$('#phone').hidden=true;$('#stage').classList.remove('viewing-keepsake','texting','phone-with-dialogue');const next=scene().id.startsWith('B07')?null:scene().id.startsWith('B06')?'07':scene().id.startsWith('B05')?'06':scene().id.startsWith('B04')?'05':scene().id.startsWith('B03')?'04':scene().id.startsWith('B02')?'03':'02';$('#foreground').hidden=true;stopTimers();auto=skip=false;state.completed=true;current=null;choice=null;busy=false;save('autosave',true);mode='ending';await fade(()=>{if(scene().id.startsWith('B07')){showFinalCredits()}else if(next&&!needsBeforeMorning())showChapterCard(next);else{$('#ending').classList.remove('chapter-card');$('#ending').style.backgroundImage='none';$('#ending').removeAttribute('aria-label');$('#ending p').textContent='26 December';$('#ending h2').textContent='To be continued';$('#next-block').hidden=!needsBeforeMorning();$('#next-block').textContent='Continue';$('#reading').hidden=true;$('#ending').hidden=false;$('#cast').replaceChildren()}},800)}
function menu(){audioMenu();$('#end-title').hidden=true;clearInterval(holdTimer);$('#stage').classList.remove('visual-hold');$('#date-label').hidden=true;$('#keepsake').hidden=true;$('#stage').classList.remove('viewing-keepsake');$('#background').classList.remove('cinematic');$('#foreground').hidden=true;epoch++;stopTimers();auto=skip=false;mode='menu';busy=false;$('#curtain').classList.remove('closed');$('#reading').hidden=true;$('#phone').hidden=true;$('#stage').classList.remove('texting');$('#ending').hidden=true;$('#menu').hidden=false;$('#cast').replaceChildren();$('#background').style.backgroundImage="url('../assets/backgrounds/HOME-ensemble.webp')";$('#continue').disabled=!readStore('autosave');}
function openModal(title){restoreFocus=document.activeElement;clearTimeout(autoTimer);$('#modal').dataset.kind='';$('#modal-title').textContent=title;$('#modal-body').replaceChildren();if(!$('#modal').open)$('#modal').showModal();$('#close-modal').focus();return $('#modal-body')}
function closeModal(){if($('#modal').open)$('#modal').close();restoreFocus?.focus?.();schedule()}
function button(text,fn){const b=document.createElement('button');b.className='action';b.textContent=text;b.onclick=fn;return b}
function confirmNew(){if(readStore('autosave')){const body=openModal('Begin again?');const p=document.createElement('p');p.textContent='Your autosave will be replaced. Manual saves will stay.';body.append(p,button('Begin a new game',()=>{closeModal();start()}),button('Cancel',closeModal))}else start()}
function slots(saving,page=0){
 const body=openModal(saving?'Keep this moment':'Return to a moment');$('#modal').dataset.kind='saves';
 const stamp=s=>new Date(s.timestamp).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const perform=key=>{const previous=readStore(key);if(!saving)return load(key);if(previous){const c=openModal('Replace this memory?');c.append(button('Replace save',()=>{if(save(key))slots(true,page)}),button('Keep the old save',()=>slots(true,page)))}else if(save(key))slots(true,page)};
 const as=readStore('autosave'),a=document.createElement('button');a.className='autosave-card';a.disabled=saving||!as;a.onclick=()=>load('autosave');
 if(as){const im=new Image();im.src=`../assets/backgrounds/${shownBackground(as)}.webp`;im.alt='';a.append(im)}
 const ad=document.createElement('span'),at=document.createElement('strong');at.textContent='Autosave';ad.append(at);const am=document.createElement('small');am.textContent=as?`${story.scenes[as.si]?.title} · ${stamp(as)}`:'No autosave yet';ad.append(am);a.append(ad);body.append(a);
 const tabs=document.createElement('div');tabs.className='save-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Save pages');for(let i=0;i<3;i++){const t=document.createElement('button');t.textContent=`${i*6+1}–${i*6+6}`;t.setAttribute('role','tab');t.setAttribute('aria-selected',i===page);t.onclick=()=>slots(saving,i);tabs.append(t)}body.append(tabs);
 const grid=document.createElement('div');grid.className='save-grid';for(let n=page*6+1;n<=page*6+6;n++){
 const key='slot'+n,s=readStore(key),b=document.createElement('button');b.className='save-card';b.setAttribute('aria-label',`Slot ${n}${s?' · '+story.scenes[s.si]?.title:' · Empty'}`);b.disabled=saving?(!state||busy):!s;b.onclick=()=>perform(key);
 const photo=document.createElement('div');photo.className='save-photo';if(s){const im=new Image();im.src=`../assets/backgrounds/${shownBackground(s)}.webp`;im.alt='';photo.append(im)}else{const empty=document.createElement('span');empty.className='empty-slot';empty.textContent='❧';photo.append(empty)}
 const label=document.createElement('span');label.className='save-label';const title=document.createElement('strong');title.textContent=s?(s.completed?(s.block==='07'?'All Our Decembers':'Chapter complete'):story.scenes[s.si]?.title):'An unwritten page';const detail=document.createElement('small');detail.textContent=s?stamp(s):'Save a moment here';label.append(title,detail);const num=document.createElement('span');num.className='slot-number';num.textContent=String(n).padStart(2,'0');b.append(photo,label,num);grid.append(b)}body.append(grid);
 const count=document.createElement('p');count.className='slot-count';count.textContent='Eighteen places to keep your story.';body.append(count);
}
function preferences(){const body=openModal('Preferences');const slider=(name,key,min,max,parent=body)=>{const label=document.createElement('label');label.className='pref';const txt=document.createElement('span');txt.textContent=name;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=prefs[key];input.style.setProperty('--fill',((prefs[key]-min)/(max-min)*100)+'%');input.setAttribute('aria-label',name);input.oninput=()=>{prefs[key]=+input.value;input.style.setProperty('--fill',((prefs[key]-min)/(max-min)*100)+'%');writeStore('preferences',prefs);applyPrefs()};label.append(txt,input);parent.append(label)};const check=(name,key,parent=body)=>{const l=document.createElement('label');l.className='pref';l.textContent=name;const i=document.createElement('input');i.type='checkbox';i.checked=prefs[key];i.onchange=()=>{prefs[key]=i.checked;writeStore('preferences',prefs);applyPrefs()};l.append(i);parent.append(l)};slider('Text speed', 'speed',15,100);check('Reduced motion / instant text','reduced');const f=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent='Audio';f.append(legend);slider('Master volume','master',0,100,f);slider('Music','music',0,100,f);slider('Ambience','ambience',0,100,f);slider('Sound effects','sfx',0,100,f);slider('Interface sounds','ui',0,100,f);check('Mute','mute',f);body.append(f);const help=document.createElement('p');help.innerHTML='<small>Click, Right Arrow, Space or Enter to read. Left Arrow goes back. H hides the interface. Escape opens preferences. F toggles fullscreen.</small>';body.append(help)}
function history(){const body=openModal('Previously');for(const line of state?.history||[]){const div=document.createElement('div');div.className='history-entry';if(line.speaker!=='Narrator'){const b=document.createElement('b');b.textContent=line.speaker;div.append(b)}div.append(document.createTextNode(line.text));body.append(div)}setTimeout(()=>$('#modal-body').scrollTop=$('#modal-body').scrollHeight,0)}
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>notice('Fullscreen is unavailable in this browser.'))}
function action(name){if(busy)return;if(name==='back')goBack();if(name==='prefs')preferences();if(name==='save')slots(true);if(name==='load')slots(false);if(name==='history')history();if(name==='hide'){$('#stage').classList.toggle('ui-hidden');schedule()}if(name==='fullscreen')fullscreen();if(name==='menu'){if(state)save('autosave',true);menu()}if(name==='auto'){auto=!auto;skip=false;updateControls();if(!typing)schedule()}if(name==='skip'){gameAudio.stopEffects();skip=!skip;auto=false;if(current&&!readIDs.has(current.id))skip=false;updateControls();if(skip&&typing)renderStable.complete();else schedule()}}
$$('[data-action]').forEach(b=>b.onclick=e=>{e.stopPropagation();action(b.dataset.action)});$('#stage').onclick=e=>{if(e.target.closest('button'))return;advance()};$('#advance').onclick=advance;$('#chat-log').onclick=e=>e.stopPropagation();$('#new').onclick=confirmNew;$('#continue').onclick=()=>load('autosave');$('#end-menu').onclick=menu;$('#next-block').onclick=continueBlock;$('#close-modal').onclick=closeModal;$('#modal').addEventListener('cancel',e=>{e.preventDefault();closeModal()});document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(autoTimer);else schedule()});document.addEventListener('keydown',e=>{if(loadingChapter)return;if($('#modal').open)return;if(e.key==='ArrowRight'){e.preventDefault();advance();return}if(e.key==='ArrowLeft'){e.preventDefault();goBack();return}if(e.key==='Escape'){e.preventDefault();preferences();return}if(e.target.closest('button,input'))return;if([' ','Enter'].includes(e.key)){e.preventDefault();advance()}if(e.key.toLowerCase()==='h')action('hide');if(e.key.toLowerCase()==='f')fullscreen()});

function assetPath(id){return '../'+BLOCK02_ASSETS[id].path.replace(/\.png$/,'.webp')}
function paintBlock02(){
 const visual=state.visual||{},host=$('#cast'),cast=visual.cast||[];host.dataset.layout=visual.layout||'cinematic';
 host.dataset.count=cast.length;const positions=/^B0[4567]/.test(scene().id)&&cast.length>=3?{left:25,center:50,right:75,'far-left':14,'mid-left':38,'mid-right':62,'far-right':86}:visual.layout==='seated'?{left:61,right:83}:{left:28,right:72,'far-left':17,'mid-left':39,'mid-right':61,'far-right':83};
 const wanted=new Set(cast.map(c=>c.character));
 for(const img of [...host.children])if(!wanted.has(img.dataset.person))img.remove();
 for(const c of cast){let img=host.querySelector(`[data-person="${c.character}"]`);if(!img){img=new Image();img.dataset.person=c.character;img.alt=c.character;host.append(img)}
 img.className='character '+(c.speaking?'speaking':'listening');const path=assetPath(c.asset);if(img.getAttribute('src')!==path)img.src=path;img.style.left=positions[c.slot]+'%';}
}
async function continueBlock(){
 if(busy||$('#modal').open)return;
 if(state?.introPending){audioNavigate(true);epoch++;state.introPending=false;mode='game';$('#ending').hidden=true;$('#reading').hidden=false;await enterScene(true);return}
 if(state?.completed&&needsBeforeMorning()){
 epoch++;stopTimers();auto=skip=false;const previous=story.scenes.findIndex(s=>s.id==='B06S08');state.si=previous;state.li=story.scenes[previous].lines.length-1;state.branch=null;remember();state.completed=false;state.si=story.scenes.findIndex(s=>s.id==='B06S09');state.li=0;mode='game';current=null;choice=null;$('#ending').hidden=true;$('#reading').hidden=false;await enterScene();return;
 }
 if(!state?.completed||scene().id.startsWith('B07'))return;
 audioNavigate(true);epoch++;state.completed=false;state.si++;state.li=0;state.branch=null;mode='game';current=null;choice=null;
 $('#ending').hidden=true;$('#reading').hidden=false;await enterScene();
}


let holdTimer,holdRemaining=0;
function restoreStablePosition(s){
 if(!s)return s;const si=story.scenes.findIndex(sc=>sc.id===s.sceneID);if(si<0)return s;s.si=si;
 if(s.branch){const options=story.choices[s.branch.key],lines=options?.[s.branch.option]?.lines;const i=lines?.findIndex(l=>l.id===s.lineID);if(i>=0)s.branch.index=i;}
 else {const li=story.scenes[si].lines.findIndex(l=>l.id===s.lineID);if(li>=0)s.li=li;}
 return s;
}
function syncBeatDecorations(r){
 const v=BLOCK02_PRESENTATION[r?.id],hold=r?.cue==='visual:hold';$('#stage').classList.toggle('visual-hold',hold);
 $('#end-title').hidden=!v?.endTitle;const label=$('#date-label');label.textContent=(v?.dateLabel||'').replace(/25 December\s*[—·]\s*One year later/i,'25 December (One year later)');label.hidden=!v?.dateLabel;
}
function renderHold(r){
 if(r.id==='B07S26_030'||state.visual?.endTitle||r.id==='B07_THE_END')auto=skip=false;
 current=r;choice=null;acting();state.cast=[];state.visual.cast=[];delete state.visual.foreground;delete state.visual.objectOverlay;paintWorld();syncPhone();
 $('#text').textContent='';$('#speaker').hidden=true;$('#advance').hidden=true;
 const wasRead=readIDs.has(r.id);if(skip&&!wasRead)skip=false;
 holdRemaining=state.visual.holdMs||r.holdMs||4000;
 if(state.history.at(-1)?.id!==r.id)state.history.push({id:r.id,speaker:'Narrator',text:'['+(state.visual.historyLabel||r.description)+']'});
 readIDs.add(r.id);writeStore('read',[...readIDs]);updateControls();schedule();
}
function scheduleHold(){
 clearInterval(holdTimer);if(!auto&&!skip)return;let last=performance.now();
 holdTimer=setInterval(()=>{const now=performance.now(),elapsed=now-last;last=now;
  if(busy||loadingChapter||document.hidden||$('#modal').open||$('#stage').classList.contains('ui-hidden')||mode!=='game')return;
  holdRemaining-=elapsed;if(skip||holdRemaining<=0){clearInterval(holdTimer);advance();}
 },100);
}
function showFinalCredits(){audioEnding();
 $('#end-title').hidden=true;
 $('#date-label').hidden=true;$('#stage').classList.remove('visual-hold');$('#reading').hidden=true;
 $('#ending').classList.remove('chapter-card');$('#ending').classList.add('final-credits');$('#ending').style.backgroundImage="url('../assets/ui/ending-ensemble.webp')";$('#ending').removeAttribute('aria-label');
 $('#ending h2').textContent='All Our Decembers';$('#ending p').textContent='Thank you for spending Christmas with us.';
 $('#next-block').hidden=true;$('#ending').hidden=false;$('#cast').replaceChildren();updateControls();
}

const imageCache=new ChapterImageCache(4),chapterAssets={};
let loadingChapter=false;
const chapterKey=id=>id?.match(/^B(0[2-9])/)?.[1]||'01';
function collectChapterAssets(){
 const shared=['../assets/backgrounds/HOME-ensemble.webp','../assets/ui/christmas-header.png','../assets/ui/chapter-loading.webp',...Object.values(CHAPTER_CARDS).map(c=>c.image)];
 chapterAssets['01']=[...shared,...Array.from({length:7},(_,i)=>`../assets/backgrounds/BG0${i+1}.webp`),'../assets/backgrounds/BG01_seated.webp','../assets/backgrounds/BG01_phone.webp'];
 for(const [token,expressions] of Object.entries(EXPRESSIONS))for(const expression of expressions)chapterAssets['01'].push(`../assets/characters/${token.split('_')[0]}/${token}_${expression}.png`);
 for(const key of Object.keys(CHAPTER_CARDS)){
  chapterAssets[key]||=[...shared];if(key==='07')chapterAssets[key].push('../assets/ui/ending-ensemble.webp');
  for(const sc of story.scenes.filter(sc=>chapterKey(sc.id)===key)){if(sc.background)chapterAssets[key].push(`../assets/backgrounds/${sc.background}.webp`);for(const line of sc.lines)if(line.cue?.startsWith('background:'))chapterAssets[key].push(`../assets/backgrounds/${line.cue.slice(11)}.webp`)}
  for(const [id,v] of Object.entries(BLOCK02_PRESENTATION))if(id.startsWith('B'+key))for(const asset of [v.background,v.foreground,v.objectOverlay,...(v.cast||[]).map(c=>c.asset)].filter(Boolean))chapterAssets[key].push(assetPath(asset));
  for(const name of ['victor','isla','julian','eleanor'])chapterAssets[key].push(`../assets/characters/${name}/base.png`);
 }
 for(const [id,beat]of Object.entries(PHONE_BEATS)){const paths=chapterAssets[chapterKey(id)];for(const name of [beat.owner,beat.contact])paths.push(name==='Clara'?'../assets/characters/clara/clara_d24_in_standing_neutral.webp':`../assets/characters/${name.toLowerCase()}/base.png`);if(beat.image)paths.push(assetPath(beat.image))}
 for(const key of Object.keys(chapterAssets))chapterAssets[key]=[...new Set(chapterAssets[key])];
}
function paintLoading(paths){const fraction=paths.length?imageCache.count(paths)/paths.length:1;$('#loading-hearts').setAttribute('aria-valuenow',Math.round(fraction*100));$$('.loading-heart').forEach((heart,i)=>heart.style.setProperty('--fill',Math.max(0,Math.min(1,fraction*5-i))*100+'%'))}
async function ensureChapter(key){
 const paths=chapterAssets[key];if(imageCache.ready(paths))return;
 loadingChapter=true;busy=true;$('#loading').hidden=false;$('#loading-error').hidden=true;$('#loading-retry').hidden=true;
 const update=()=>paintLoading(paths);imageCache.listeners.add(update);update();
 try{for(;;){try{await imageCache.group(paths,1);break}catch(error){console.warn(error);$('#loading-error').hidden=false;$('#loading-retry').hidden=false;await new Promise(resolve=>$('#loading-retry').onclick=e=>{e.stopPropagation();$('#loading-retry').hidden=true;$('#loading-error').hidden=true;resolve()})}}}
 finally{imageCache.listeners.delete(update);$('#loading').hidden=true;loadingChapter=false;busy=false}
}
function preloadOtherChapters(key){const keys=Object.keys(chapterAssets).sort();const i=keys.indexOf(key);const ordered=[...keys.slice(i+1),...keys.slice(0,i)];for(const k of ordered)imageCache.group(chapterAssets[k]).catch(()=>{/* Retry failed requests only when this chapter is needed. */})}
async function boot(){applyPrefs();try{
 const blocks=[window.STORY,window.BLOCK02,window.BLOCK03,window.BLOCK04,window.BLOCK05,window.BLOCK06,window.BLOCK07];
 story={...blocks[0],scenes:blocks.flatMap(b=>b.scenes),choices:Object.assign({},...blocks.map(b=>b.choices))};
 collectChapterAssets();await ensureChapter('01');$('#loading').hidden=true;menu();
 }catch(error){console.error(error);$('#loading').hidden=false;$('#loading-error').hidden=false;$('#loading-error').textContent='The story could not load. Please reload the page.'}}
boot();
