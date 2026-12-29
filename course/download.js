'use strict';
const action = document.querySelector('#portable');
const caption = document.querySelector('#caption');
const statusLine = document.querySelector('#status');
let current = null;
let ready = false;
const release = {
  bytes: 39640953,
  count: 13,
  sizes: [3500000, 3500000, 532437, 3500000, 3500000, 3500000, 3500000, 3500000, 3500000, 3500000, 3500000, 3500000, 608516],
  hash: '729f53afe7d1043c8bba03bdf8a578eeca31482f8a9ec1d5bdc526c223310d60'
};
async function part(i,signal) {
  const url = 'files/win64-' + String(i).padStart(2,'0') + '.bin?v=v1.0.0';
  const expected = release.sizes[i];
  for (let attempt=0;attempt<3;attempt++) {
    try {
      const res = await fetch(url,{signal,cache:attempt?'reload':'default'});
      if (!res.ok) throw Error('HTTP ' + res.status);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length !== expected) throw Error('下载不完整');
      return bytes;
    } catch(error) {
      if (signal.aborted || attempt === 2) throw error;
      await new Promise(resolve=>setTimeout(resolve,700*(attempt+1)));
    }
  }
}
action.addEventListener('click',async event=>{
  if (ready) return;
  event.preventDefault();
  if (current) return;
  current = new AbortController();
  action.setAttribute('aria-busy','true');
  statusLine.hidden=false;
  statusLine.textContent='正在获取便携包，请保持页面开启。';
  caption.textContent='正在下载 0%';
  const signal=current.signal;
  try {
    const bytes = new Uint8Array(release.bytes);
    let next=0,done=0;
    async function load() {
      while(next<release.count){
        const i=next++;
        const data=await part(i,signal);
        if (signal.aborted) return;
        bytes.set(data,release.sizes.slice(0,i).reduce((a,b)=>a+b,0));
        done+=data.length;
        caption.textContent='正在下载 '+ Math.floor(100*done/bytes.length)+'%';
      }
    }
    await Promise.all([load(),load(),load()]);
    caption.textContent='正在校验';
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
    if(hash!==release.hash) throw Error('文件校验失败');
    action.href=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
    action.download='JNU-Course-Win64-v1.0.0.zip';
    ready=true;
    caption.textContent='再次保存便携版';
    statusLine.textContent='文件校验通过。如果浏览器没有开始保存，请再点一次。';
    action.click();
  } catch (error) {
    current.abort();
    caption.textContent='重试下载';
    statusLine.textContent='下载未完成，请检查网络并使用新版 Edge 或 Chrome 重试。';
  } finally {
    current=null;
    action.removeAttribute('aria-busy');
  }
});
