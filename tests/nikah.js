const {JSDOM,VirtualConsole}=require('jsdom'); const fs=require('fs'); const BASE='http://localhost:3000';
(async()=>{
  const t=(await (await fetch(BASE+'/api/designs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:'nikah-check',design:{couple:{a:'imran',b:'aisha'}}})})).json());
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
  const cards=[...d.querySelectorAll('.tpl')];
  console.log('templates:', cards.length);
  console.log('nikah ones:', cards.filter(c=>/Nikah|Masjid|Geometry|Crescent|Arabesque|Oud/.test(c.querySelector('.nm').textContent)).map(c=>c.querySelector('.nm').textContent).join(' | '));
  const srcs=cards.map(c=>c.querySelector('img').getAttribute('src'));
  let bad=[]; for(const s of srcs){const r=await fetch(BASE+s); if(r.status!==200) bad.push(s);}
  console.log('missing art:', bad.length?bad:'none');
  // ceremony chips
  console.log('ceremony chips:', [...d.querySelectorAll('[data-ceremony]')].map(x=>x.textContent).join(' | '));
  // pick nikah
  d.querySelector('[data-ceremony="nikah"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,600));
  const sel=d.querySelector('.tpl.sel');
  console.log('selected template:', sel && sel.querySelector('.nm').textContent);
  const screen=d.querySelector('#screenScroll').innerHTML;
  console.log('nikah wording in preview:', /Nikah Ceremony/.test(screen), '| bismillah on cover:', /بِسْمِ/.test(screen));
  console.log('cover home:', (screen.match(/data-home="(\w+)"/)||[])[1]);
  // walima too
  d.querySelector('[data-ceremony="walima"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,500));
  console.log('walima wording:', /Nikah &amp; Walima|Nikah & Walima/.test(d.querySelector('#screenScroll').innerHTML));
  console.log('errors:', errs.length?errs:'none');
  process.exit(0);
})();
