'use strict';
// Reconstruct persistent state from authored stable IDs. Never mutate narrative history/saves.
let audioForward=false,audioLastBeat=null,audioPending=[],audioPreloadTimer,audioScene=null,audioPreloadChapter=null;
function audioNavigate(forward=false){audioForward=forward;audioLastBeat=null;audioPending=[];gameAudio.cancel(!forward)}
function audioCue(id){if(audioForward&&!skip)for(const name of AUDIO_CUES.effects[id]||[])audioPending.push(name)}
function audioBeat(r){
 if(!r)return;
 if(audioScene!==scene().id){gameAudio.stopEffects();audioScene=scene().id;}
 const settledSkip=skip&&readIDs.has(r.id)&&!r.cue?.startsWith('choice:');
 const intended=AUDIO_CUES.states[r.id]||AUDIO_CUES.sceneDefaults[scene().id];
 if(intended)gameAudio.set(intended,{skip:settledSkip});
 if(audioForward&&!settledSkip&&audioLastBeat!==r.id){for(const id of new Set([...audioPending,...(AUDIO_CUES.effects[r.id]||[])]))gameAudio.effect(id)}
 audioPending=[];audioLastBeat=r.id;audioForward=false;
}
function audioChapter(key){
 if(audioPreloadChapter!==key){gameAudio.retryFailures();audioPreloadChapter=key;}
 clearTimeout(audioPreloadTimer);audioPreloadTimer=setTimeout(()=>{
  const prefix=key==='01'?'S':'B'+key,ids=new Set();
  for(const [id,s]of Object.entries(AUDIO_CUES.states))if(id.startsWith(prefix)){if(s.music)ids.add(s.music);for(const a of s.ambience)ids.add(a.id)}
  for(const [id,sounds]of Object.entries(AUDIO_CUES.effects))if(id.startsWith(prefix))for(const sound of sounds)ids.add(sound);
  const next=String(+key+1).padStart(2,'0'),sc=AUDIO_CUES.sceneDefaults['B'+next+'S01'];if(sc?.music)ids.add(sc.music);
  gameAudio.preload([...ids]);
 },1800);
}
function audioMenu(){clearTimeout(audioPreloadTimer);audioNavigate(false);gameAudio.set(AUDIO_CUES.menu);gameAudio.preload(['BGM01','button']);}
function audioCard(){audioNavigate(false);gameAudio.set({...gameAudio.wanted||AUDIO_CUES.menu,ambience:[]});}
function audioEnding(){audioNavigate(false);gameAudio.set(AUDIO_CUES.ending,{final:true});}
document.addEventListener('pointerdown',()=>gameAudio.unlock(),{capture:true});
document.addEventListener('keydown',()=>gameAudio.unlock(),{capture:true});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled&&b.id!=='advance'&&b.id!=='loading-retry')gameAudio.effect('button')},{capture:true});
