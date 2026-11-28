// Audio analysis: lightweight onset/energy analysis using Web Audio OfflineAudioContext.
// This produces candidate "impact moments"; later versions can add more advanced beat tracking.
export async function analyzeAudioFile(file, options={}) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) throw new Error("Web Audio API is not supported in this browser.");
  const ctx = new AudioCtx();
  try {
    const buffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    const sampleRate = decoded.sampleRate;
    const channel = decoded.getChannelData(0);
    const hop = Math.max(256, Math.floor(sampleRate * 0.05)); // 50 ms analysis windows
    const frames = [];
    let previousEnergy = 0;
    for (let start=0; start<channel.length; start+=hop) {
      const end=Math.min(channel.length,start+hop);
      let sum=0, low=0, high=0;
      for(let i=start;i<end;i++){
        const x=channel[i], sq=x*x;
        sum+=sq;
        // Approximate bass energy from local low-frequency trend, not a full FFT band split.
        if(i>start) low+=Math.abs(x-channel[i-1]);
      }
      const rms=Math.sqrt(sum/Math.max(1,end-start));
      const flux=Math.max(0,rms-previousEnergy);
      previousEnergy=rms;
      frames.push({t:start/sampleRate,rms,flux,low:low/Math.max(1,end-start)});
    }
    const mean=frames.reduce((s,f)=>s+f.rms,0)/Math.max(1,frames.length);
    const variance=frames.reduce((s,f)=>s+(f.rms-mean)**2,0)/Math.max(1,frames.length);
    const std=Math.sqrt(variance);
    const threshold=mean+std*0.48;
    const candidates=[];
    for(let i=2;i<frames.length-2;i++){
      const f=frames[i];
      const score=(f.rms/(mean+0.0001))*0.42+(f.flux/(std+0.0001))*0.58;
      const localMax=f.flux>=frames[i-1].flux && f.flux>=frames[i+1].flux;
      if(localMax && f.rms>threshold*0.48 && score>1.15){
        candidates.push({time:f.t,score,energy:f.rms});
      }
    }
    // Enforce spacing so a single drum hit does not create multiple escapes.
    candidates.sort((a,b)=>b.score-a.score);
    const chosen=[];
    const minGap=options.minGap ?? 0.85;
    for(const c of candidates){
      if(chosen.every(x=>Math.abs(x.time-c.time)>=minGap)) chosen.push(c);
    }
    chosen.sort((a,b)=>a.time-b.time);
    const duration=decoded.duration;
    const bpm=estimateBpm(chosen.map(x=>x.time));
    return {duration,bpm,meanEnergy:mean,peaks:chosen, sampleCount:frames.length};
  } finally { await ctx.close(); }
}
function estimateBpm(times){
  if(times.length<3)return null;
  const diffs=[];
  for(let i=1;i<times.length;i++){const d=times[i]-times[i-1];if(d>.25&&d<1.5)diffs.push(d);}
  if(!diffs.length)return null;
  diffs.sort((a,b)=>a-b);
  const median=diffs[Math.floor(diffs.length/2)];
  let bpm=60/median;
  while(bpm<70)bpm*=2;
  while(bpm>180)bpm/=2;
  return Math.round(bpm);
}
export function makeEscapeSchedule(analysis,count,sensitivity=65){
  const duration=analysis.duration;
  if(!analysis.peaks.length){
    return Array.from({length:count},(_,i)=>({time:duration*(i+1)/(count+1),score:0}));
  }
  // Rank candidates by intensity; sensitivity controls how strongly we favor top peaks.
  const sorted=[...analysis.peaks].sort((a,b)=>b.score-a.score);
  const poolSize=Math.max(count,Math.ceil(sorted.length*(1.15-sensitivity/120)));
  const pool=sorted.slice(0,poolSize);
  const selected=[];
  // Greedy spread: choose strong moments while keeping escapes distributed through the track.
  for(let slot=0;slot<count;slot++){
    const lo=duration*(slot/count), hi=duration*((slot+1)/count);
    const inSlot=pool.filter(p=>p.time>=lo&&p.time<hi);
    const candidates=inSlot.length?inSlot:pool.filter(p=>p.time>=Math.max(0,lo-1.2)&&p.time<Math.min(duration,hi+1.2));
    const best=candidates.sort((a,b)=>b.score-a.score)[0];
    if(best){selected.push({...best});pool.splice(pool.indexOf(best),1);}
    else selected.push({time:(lo+hi)/2,score:0});
  }
  return selected.sort((a,b)=>a.time-b.time);
}
