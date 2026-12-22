'use strict';
// Share in-flight requests; foreground chapters always jump ahead of queued prefetches.
class ChapterImageCache {
 constructor(limit=4){this.limit=limit;this.active=0;this.jobs=new Map();this.queue=[];this.listeners=new Set()}
 request(src,priority=0){
  let job=this.jobs.get(src);
  if(job){job.priority=Math.max(priority,job.priority);this.pump();return job.promise}
  job={src,priority,status:'queued'};job.promise=new Promise((resolve,reject)=>{job.resolve=resolve;job.reject=reject});
  this.jobs.set(src,job);this.queue.push(job);this.pump();return job.promise;
 }
 pump(){
  this.queue.sort((a,b)=>b.priority-a.priority);
  while(this.active<this.limit&&this.queue.length){
   const job=this.queue.shift();this.active++;job.status='loading';const img=new Image();img.fetchPriority=job.priority?'high':'low';
   let settled=false;const finish=error=>{if(settled)return;settled=true;clearTimeout(timeout);img.onload=img.onerror=null;this.active--;if(error){this.jobs.delete(job.src);job.reject(error)}else{job.status='loaded';job.resolve()}for(const listener of this.listeners)listener();this.pump()};
   const timeout=setTimeout(()=>{finish(Error('Image request timed out'));img.src=''},45000);
   img.onload=()=>finish();img.onerror=()=>finish(Error('Image could not load: '+job.src));img.src=job.src;
  }
 }
 count(paths){return paths.reduce((n,p)=>n+(this.jobs.get(p)?.status==='loaded'?1:0),0)}
 ready(paths){return this.count(paths)===paths.length}
 async group(paths,priority=0){const results=await Promise.allSettled(paths.map(p=>this.request(p,priority)));const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason}
}
window.ChapterImageCache=ChapterImageCache;
