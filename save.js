import {Input,Output,Conversion,UrlSource,HLS_FORMATS,BufferTarget,Mp4OutputFormat} from './mediabunny.min.mjs';
const $=s=>document.querySelector(s);
const clip=$('#clip'), quality=$('#quality'), go=$('#go'), refresh=$('#refresh'),
 note=$('#note'), bar=$('progress'), again=$('#again');
const key='tab'+new URLSearchParams(location.search).get('tab');
let videos=[], variants=[], version=0;
function check(url){
  if(new URL(url).origin!=='https://video.twimg.com') throw Error('Unexpected media host.');
  return url;
}
const options={credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'};
async function playlist(url){
  const res=await fetch(check(url),options);
  if(!res.ok) throw Error('Playlist HTTP '+res.status+'. Replay the video in X and refresh.');
  const body=await res.text();
  if(!body.trimStart().startsWith('#EXTM3U')) throw Error('Invalid playlist.');
  if(/#EXT-X-(SESSION-)?KEY:METHOD=(?!NONE)/.test(body)) throw Error('Encrypted streams are unsupported.');
  return body;
}
function parse(body){
  const lines=body.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const out=[];
  for(const [i,line] of lines.entries()){
    if(!line.startsWith('#EXT-X-STREAM-INF:'))continue;
    const res=line.match(/RESOLUTION=(\d+)x(\d+)/);
    if(!res || !lines[i+1] || lines[i+1].startsWith('#'))continue;
    const group=line.match(/AUDIO="([^"]+)"/)?.[1];
    const audio=lines.find(l=>l.startsWith('#EXT-X-MEDIA:') && l.includes('TYPE=AUDIO') && l.includes('GROUP-ID="'+group+'"'));
    if(group && !audio)continue;
    const rate=group?.match(/^audio-(\d+)$/)?.[1];
    const title=res[1]+' × '+res[2]+(rate?'  ·  '+Number(rate)/1000+' kbps audio':'  ·  Audio');
    // Only expose the selected variant and its paired audio group to the demuxer.
    const text=['#EXTM3U',...lines.filter(l=>/^#EXT-X-(VERSION:|INDEPENDENT-SEGMENTS)/.test(l)),audio,line,lines[i+1],''].filter(l=>l!==undefined).join('\n');
    out.push({title,text,pixels:res[1]*res[2],video:lines[i+1],audio:audio?.match(/URI="([^"]+)"/)?.[1]});
  }
  return out.sort((a,b)=>b.pixels-a.pixels);
}
async function load(){
  const token=++version;
  go.disabled=quality.disabled=true;
  quality.replaceChildren();
  note.textContent='Reading available qualities…';
  try{
    const items=parse(await playlist(videos[clip.selectedIndex].url));
    if(token!==version)return;
    if(!items.length)throw Error('No supported qualities found. Try another video.');
    variants=items;
    for(const item of items)quality.add(new Option(item.title));
    go.disabled=quality.disabled=false;
    note.textContent='MP4 · Highest resolution selected by default.';
  }catch(e){if(token===version)note.textContent=e.message}
}
async function scan(){
  ++version;
  videos=(await chrome.storage.session.get(key))[key]||[];
  clip.replaceChildren();quality.replaceChildren();go.disabled=quality.disabled=clip.disabled=true;
  if(!videos.length){
    note.textContent='No video detected. Open the individual post on x.com, reload it and play the video. Then click the extension in that tab.';
    return;
  }
  videos.forEach((v,i)=>clip.add(new Option((i===0?'Most recent':'Video '+(i+1))+'  ·  '+v.id)));
  clip.disabled=false;
  await load();
}
refresh.onclick=scan;
clip.onchange=load;
go.onclick=async()=>{
  const {url,id}=videos[clip.selectedIndex], item=variants[quality.selectedIndex];
  let input;
  go.disabled=clip.disabled=refresh.disabled=quality.disabled=true;
  again.hidden=true;
  if(again.href) URL.revokeObjectURL(again.href);
  bar.hidden=false;bar.removeAttribute('value');
  note.textContent='Checking video and audio…';
  try{
    for(const path of [item.video,item.audio].filter(Boolean)){
      const body=await playlist(new URL(path,url).href);
      if(!body.includes('#EXT-X-ENDLIST'))throw Error('Only finished videos are supported.');
    }
    const data=new TextEncoder().encode(item.text);
    const fetchFn=async(resource,init)=>{
      const dest=check(resource instanceof Request?resource.url:String(resource));
      if(dest===url)return new Response(data,{headers:{'Content-Type':'application/vnd.apple.mpegurl','Content-Length':String(data.length)}});
      return fetch(resource,{...init,...options});
    };
    input=new Input({formats:HLS_FORMATS,source:new UrlSource(url,{fetchFn,getRetryDelay:n=>n<2?1:null})});
    const output=new Output({format:new Mp4OutputFormat(),target:new BufferTarget()});
    const job=await Conversion.init({input,output,tracks:'primary'});
    const tracks=job.utilizedTracks;
    if(!tracks.some(t=>t.isAudioTrack())||!tracks.some(t=>t.isVideoTrack()))
      throw Error('Missing audio or video. Try a different quality.');
    job.onProgress=p=>{
      bar.value=p;
      note.textContent='Preparing MP4 · '+Math.floor(100*p)+'%';
    };
    await job.execute();
    const file=new Blob([output.target.buffer],{type:'video/mp4'});
    again.href=URL.createObjectURL(file);
    again.download='X-'+id+'-'+item.title.split('  ')[0].replace(' × ','x')+'.mp4';
    again.hidden=false;
    again.click();
    note.textContent='MP4 ready · '+(file.size/1048576).toFixed(1)+' MB. If the download didn’t start, use the link below.';
  }catch(e){note.textContent='Couldn’t save video. '+e.message;console.error(e)}
  finally{input?.dispose();bar.hidden=true;go.disabled=clip.disabled=refresh.disabled=quality.disabled=false}
};
scan();
