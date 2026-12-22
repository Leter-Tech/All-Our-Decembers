'use strict';
// YouTube is contacted only after the visitor asks to play a video.
document.querySelectorAll('.film').forEach(film=>{
 film.querySelector('button').addEventListener('click',()=>{
  const iframe=document.createElement('iframe');
  iframe.referrerPolicy='strict-origin-when-cross-origin';
  const params=new URLSearchParams({autoplay:'1',rel:'0',playsinline:'1'});
  if(/^https?:$/.test(location.protocol)) params.set('origin',location.origin);
  iframe.src=`https://www.youtube-nocookie.com/embed/${film.dataset.video}?${params}`;
  iframe.title=film.dataset.title;
  iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframe.allowFullscreen=true;
  iframe.referrerPolicy='strict-origin-when-cross-origin';
  film.replaceChildren(iframe);
 });
});
const shots=[...document.querySelectorAll('.gallery-shot')],dialog=document.querySelector('#gallery-dialog'),largeImage=document.querySelector('#large-image');
let current=0;
function showImage(index){current=(index+shots.length)%shots.length;const img=shots[current].querySelector('img');largeImage.src=img.src;largeImage.alt=img.alt;document.querySelector('#image-count').textContent=`${current+1} / ${shots.length}`;}
shots.forEach((shot,i)=>shot.addEventListener('click',()=>{showImage(i);dialog.showModal();}));
document.querySelector('#close-gallery').addEventListener('click',()=>dialog.close());
document.querySelector('#previous').addEventListener('click',()=>showImage(current-1));
document.querySelector('#next').addEventListener('click',()=>showImage(current+1));
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();showImage(current+1);}if(e.key==='ArrowLeft'){e.preventDefault();showImage(current-1);}});
// Snow is always enabled. Pause rendering only while the tab is hidden.
const canvas=document.querySelector('#snow'),ctx=canvas.getContext('2d');
let raf=0,last=0,flakes=[],width=0,height=0;
function resize(){width=innerWidth;height=innerHeight;const ratio=Math.min(devicePixelRatio||1,2);canvas.width=width*ratio;canvas.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);flakes=Array.from({length:width<760?24:55},()=>({x:Math.random()*width,y:Math.random()*height,r:.7+Math.random()*1.7,s:8+Math.random()*18,a:.2+Math.random()*.5,p:Math.random()*Math.PI*2}));}
function draw(time){const dt=Math.min((time-last)/1000,.05);last=time;ctx.clearRect(0,0,width,height);for(const f of flakes){f.y+=f.s*dt;f.x+=Math.sin(time*.0003+f.p)*5*dt;if(f.y>height+5){f.y=-5;f.x=Math.random()*width;}ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fillStyle=`rgba(248,244,228,${f.a})`;ctx.fill();}raf=requestAnimationFrame(draw);}
function sync(){cancelAnimationFrame(raf);ctx.clearRect(0,0,width,height);if(!document.hidden){last=performance.now();raf=requestAnimationFrame(draw);}}
window.addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);resize();sync();
