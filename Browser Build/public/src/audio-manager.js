'use strict';
// Media elements deliberately support both file:// PLAY.html and HTTP without fetch/decode CORS.
// All audible sources belong to this manager. No audio callback changes story state.
class StoryAudio {
 constructor(manifest){
  this.manifest=manifest;this.voices=[];this.slots=new Map();this.failed=new Set();this.wanted=null;this.unlocked=false;this.hidden=document.hidden;this.final=false;this.settings={music:7,ambience:25,sfx:40,ui:15,master:100,mute:false};this.serial=0;this.preloaded=new Map();this.preloadQueue=[];this.preloadActive=0;this.debug={starts:[],effects:[],failures:[],transitions:0,loops:0};
  this.timer=setInterval(()=>this.tick(),40);
  document.addEventListener('visibilitychange',()=>{this.hidden=document.hidden;for(const v of this.voices){if(this.hidden)v.el.pause();else if(v.started&&!v.dead)this.play(v)}this.lastTick=performance.now()});
 }
 prefs(p){Object.assign(this.settings,p);this.mix()}
 async unlock(){if(this.unlocked)return;this.unlocked=true;this.apply(this.wanted||AUDIO_CUES.menu,true)}
 valid(id){return !!this.manifest[id]&&!this.failed.has(id)}
 play(v){if(v.dead||this.hidden)return;const p=v.el.play();p?.catch(err=>{if(v.dead||err.name==='AbortError')return;if(err.name==='NotAllowedError'){this.unlocked=false;v.started=false;return}this.fail(v.id,err);this.dispose(v)})}
 fail(id,error){if(!this.failed.has(id)){console.warn('[Audio]',id,error?.message||error);this.failed.add(id);this.debug.failures.push(id)}}
 voice(id,bus,gain=1,loop=false){
  if(!this.valid(id))return null;
  const meta=this.manifest[id],el=new Audio('../'+meta.path);el.preload='auto';el.volume=0;
  const v={id,bus,gain,el,loop,level:0,target:0,remaining:0,started:false,dead:false,slot:null};this.voices.push(v);
  el.addEventListener('error',()=>{this.fail(id,el.error);this.dispose(v)});
  el.addEventListener('ended',()=>{if(v.dead)return;if(v.loop&&!this.final&&this.slots.get(v.slot)===v&&!this.hidden)this.replace(v.slot,id,bus,gain,1,true);else this.dispose(v)});
  return v;
 }
 begin(v,onReady){if(!v)return;v.started=true;const ready=()=>{if(v.dead)return;onReady?.();this.mix()};v.el.addEventListener('playing',ready,{once:true});this.play(v);this.debug.starts.push(v.id);if(this.debug.starts.length>80)this.debug.starts.shift()}
 fade(v,target,seconds){if(!v||v.dead)return;v.target=target;v.remaining=seconds; if(seconds<=0){v.level=target;if(!target)this.dispose(v)}}
 dispose(v){if(!v||v.dead)return;v.dead=true;v.el.pause();v.el.removeAttribute('src');v.el.load();if(this.slots.get(v.slot)===v)this.slots.delete(v.slot);this.voices=this.voices.filter(x=>x!==v)}
 replace(slot,id,bus,gain,seconds=2.8,loopSeam=false){
  const old=this.slots.get(slot);
  if(old?.id===id&&!loopSeam){old.gain=gain;return}
  // Rapid navigation never leaves a stack of outgoing tracks.
  for(const v of [...this.voices])if(v.slot===slot&&v!==old)this.dispose(v);
  if(!id||!this.valid(id)){if(old){this.slots.delete(slot);this.fade(old,0,id?seconds:.9)}return}
  const incoming=this.voice(id,bus,gain,true);incoming.slot=slot;this.slots.set(slot,incoming);
  this.begin(incoming,()=>{if(this.slots.get(slot)!==incoming){this.dispose(incoming);return}this.fade(incoming,1,seconds);if(old)this.fade(old,0,seconds)});
  this.debug.transitions++;if(loopSeam)this.debug.loops++;
 }
 apply(state,force=false){
  this.wanted=state;if(!this.unlocked||!state)return;
  this.replace('music',state.music,'music',state.musicGain??.8,state.music?2.8:.9);
  const beds=(state.ambience||[]).slice(0,2),wantedSlots=new Set(beds.map(b=>'ambience:'+b.id));
  for(const [slot,v]of this.slots)if(slot.startsWith('ambience:')&&!wantedSlots.has(slot)){this.slots.delete(slot);this.fade(v,0,1)}
  for(const b of beds)this.replace('ambience:'+b.id,b.id,'ambience',b.gain??.5,1);
 }
 set(state,{skip=false,final=false}={}){
  this.final=final;this.wanted=state;clearTimeout(this.settleTimer);
  if(skip){this.stopEffects();this.settleTimer=setTimeout(()=>this.apply(this.wanted),220)}else this.apply(state);
 }
 stopEffects(){for(const v of [...this.voices])if(!v.loop)this.fade(v,0,.08)}
 cancel(stopEffects=true){clearTimeout(this.settleTimer);if(stopEffects)this.stopEffects();this.serial++}
 effect(id){
  if(!this.unlocked||this.hidden||!this.valid(id))return;
  const meta=this.manifest[id];if(meta.channel==='music'||meta.channel==='ambience')return;
  if(this.voices.some(v=>v.id===id&&!v.dead))return;
  if(this.voices.filter(v=>!v.loop).length>=3)return;
  const v=this.voice(id,meta.channel,1,false);this.begin(v,()=>this.fade(v,1,.01));this.debug.effects.push(id);if(this.debug.effects.length>100)this.debug.effects.shift();
 }
 mix(){const s=this.settings,duck=document.querySelector('#modal')?.open?.valueOf()? .7:1;
  for(const v of this.voices){const bus=s[v.bus]??40;v.el.volume=Math.max(0,Math.min(1,(s.mute?0:1)*(s.master/100)*(bus/100)*v.gain*v.level*.8*(v.loop?duck:1)))}
 }
 tick(){
  const now=performance.now(),dt=Math.min(.2,(now-(this.lastTick||now))/1000);this.lastTick=now;if(this.hidden)return;
  for(const v of [...this.voices]){
   if(v.remaining>0){const f=Math.min(1,dt/v.remaining);v.level+=(v.target-v.level)*f;v.remaining=Math.max(0,v.remaining-dt);if(!v.remaining&&v.target===0){this.dispose(v);continue}}
   if(v.loop&&!this.final&&v.started&&!v.el.paused&&this.slots.get(v.slot)===v){const m=this.manifest[v.id],end=Number.isFinite(v.el.duration)?v.el.duration:m.duration,cross=Math.min(m.crossfade||1,end/4);if(end>0&&v.el.currentTime>=end-cross)this.replace(v.slot,v.id,v.bus,v.gain,cross,true)}
  }this.mix();
 }
 retryFailures(){for(const id of this.failed)this.preloaded.delete(id);this.failed.clear()}
 preload(ids){for(const id of ids)if(this.manifest[id]&&!this.preloaded.has(id)&&!this.failed.has(id)&&!this.preloadQueue.includes(id))this.preloadQueue.push(id);this.pump()}
 pump(){while(this.preloadActive<2&&this.preloadQueue.length){const id=this.preloadQueue.shift(),el=new Audio();this.preloaded.set(id,el);this.preloadActive++;let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timeout);this.preloadActive--;this.pump()};const timeout=setTimeout(finish,12000);el.preload='metadata';el.onloadedmetadata=finish;el.onerror=()=>{this.fail(id,el.error);finish()};el.src='../'+this.manifest[id].path;el.load()}}
}
window.gameAudio=new StoryAudio(window.AUDIO_MANIFEST);
