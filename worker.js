let queue = Promise.resolve();
function enqueue(fn) { queue = queue.then(fn).catch(console.error); }
const key = id => 'tab'+id;
chrome.webRequest.onBeforeRequest.addListener(({tabId,initiator,url})=>{
  if(tabId<0 || !/^https:\/\/([\w-]+\.)*x\.com$/.test(initiator)) return;
  const path = new URL(url).pathname;
  const match = path.match(/^\/(?:amplify_video|ext_tw_video|tweet_video)\/(\d+)\//);
  if(!match) return;
  const master = /\/pl\/[^/]+\.m3u8$/i.test(path);
  const segment = /\/vid\/.*\.m4s$/i.test(path);
  if(!master && !segment) return;
  enqueue(async()=>{
    const k=key(tabId), list=(await chrome.storage.session.get(k))[k]||[];
    const id=match[1], found=list.find(x=>x.id===id);
    if(!master && (!found || list[0]===found)) return;
    const next=[{id,url:master?url:found.url},...list.filter(x=>x.id!==id)].slice(0,10);
    await chrome.storage.session.set({[k]:next});
    await chrome.action.setBadgeText({tabId,text:String(next.length)});
  });
},{urls:['https://video.twimg.com/*']});
chrome.tabs.onRemoved.addListener(id=>enqueue(()=>chrome.storage.session.remove(key(id))));
chrome.tabs.onUpdated.addListener((id,change)=>{
  if(change.url && !/^https:\/\/([\w-]+\.)*x\.com\//.test(change.url))
    enqueue(()=>chrome.storage.session.remove(key(id)));
});
chrome.action.onClicked.addListener(tab=>enqueue(()=>chrome.tabs.create({
  url:chrome.runtime.getURL('save.html?tab='+tab.id)
})));
