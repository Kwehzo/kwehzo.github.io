'use strict';
const action = document.querySelector('#portable');
const caption = document.querySelector('#caption');
const statusLine = document.querySelector('#status');
let current = null;
let ready = false;
const release = {
  bytes: 42611884,
  count: 13,
  hash: '73259154159e8076a31c36fcead9df7366668817d7a35b805fb5b4d203ad9734'
};
async function part(i,signal) {
  const url = 'files/win64-' + String(i).padStart(2,'0') + '.bin?v=evan1';
  const expected = Math.min(3500000, release.bytes - i*3500000);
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
        bytes.set(data,i*3500000);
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
    action.download='EvanChan-Course-Win64.zip';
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
