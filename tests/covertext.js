const {JSDOM,VirtualConsole}=require('jsdom'); const fs=require('fs'); const BASE='http://localhost:3000';
(async()=>{
  const t=(await (await fetch(BASE+'/api/designs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:'cover-check',design:{couple:{a:'ayan',b:'sara'}}})})).json());
  const html=await(await fetch(BASE+'/')).text();
  const vc=new VirtualConsole(); const errs=[]; vc.on('jsdomError',e=>{if(!/getContext/.test(e.message))errs.push(e.message)});
  const dom=new JSDOM(html,{url:'http://localhost:3000/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
  const {window}=dom,d=window.document;
  window.fetch=(u,o)=>fetch(new URL(u,BASE),o);
  window.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(a,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
  window.localStorage.setItem('ss_owner_token',t.token);
  window.eval(fs.readFileSync('/home/user/shaadi-studio/public/invite.js','utf8'));
  window.eval(fs.readFileSync('/home/user/shaadi-studio/public/app.js','utf8'));
  await new Promise(r=>setTimeout(r,700));
  window.location.hash='#/studio'; window.dispatchEvent(new window.Event('hashchange'));
  await new Promise(r=>setTimeout(r,1200));
  d.querySelector('[data-tab="design"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,300));
  console.log('cover text section:', [...d.querySelectorAll('#panel .sec-title')].map(x=>x.textContent).join(' / '));
  console.log('controls:', ['[data-ctcolor]','[data-ctfont]','[data-ctscale]','[data-ctpos]','[data-ctalign]','[data-cttint]','[data-ctreset]'].map(s=>s.slice(1,-1)+':'+!!d.querySelector(s)).join(' '));
  // change colour + size + position
  d.querySelector('[data-ctswatch="#c9a227"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,400));
  const range=d.querySelector('[data-ctscale]'); range.value='1.4'; range.dispatchEvent(new window.Event('input',{bubbles:true}));
  d.querySelector('[data-ctpos="middle"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,600));
  const out=window.eval("Invite.html({couple:{a:'ayan',b:'sara'},template:'royal',coverText:{color:'#c9a227',scale:1.4,pos:'middle',align:'left',font:'sans',tint:0.2,tintColor:'#7d1a14'}})");
  const styleLine=(out.match(/class="cover"[^>]*style="([^"]*)"/)||[])[1]||'';
  console.log('cover style vars:', styleLine.replace(/\s+/g,' '));
  console.log('data-pos:', (out.match(/data-pos="(\w+)"/)||[])[1], '| data-ink:', (out.match(/data-ink="(\w+)"/)||[])[1], '| tint div:', out.includes('class="tint"'));
  // persisted?
  await new Promise(r=>setTimeout(r,2500));
  const saved=await (await fetch(BASE+'/api/designs/cover-check')).json();
  console.log('saved coverText:', JSON.stringify(saved.design.coverText));
  console.log('S in page:', window.eval("JSON.stringify(typeof S!=='undefined' ? S.coverText : 'no S')"));
  console.log('errors:', errs.length?errs:'none');
  process.exit(0);
})();
