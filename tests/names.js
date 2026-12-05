const {JSDOM,VirtualConsole}=require('jsdom'); const fs=require('fs'); const BASE='http://localhost:3000';
(async()=>{
  const t=(await (await fetch(BASE+'/api/designs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:'name-check',design:{couple:{a:'Ayan',b:'Sara'}}})})).json());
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
  await new Promise(r=>setTimeout(r,1000));
  // type new names in Content tab
  d.querySelector('[data-tab="content"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,300));
  const a=d.querySelector('[data-couple="a"]'), b=d.querySelector('[data-couple="b"]');
  a.value='Rahul'; a.dispatchEvent(new window.Event('input',{bubbles:true}));
  b.value='Priya'; b.dispatchEvent(new window.Event('input',{bubbles:true}));
  await new Promise(r=>setTimeout(r,500));
  const screen=d.querySelector('#screenScroll').innerHTML;
  console.log('preview shows Rahul:', screen.includes('Rahul'), '| Priya:', screen.includes('Priya'), '| old Aarav gone:', !screen.includes('Aarav'));
  // thumbnails must be art-only (no baked names in the image files)
  d.querySelector('[data-tab="design"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,300));
  const arts=[...d.querySelectorAll('.tpl img')].map(i=>i.getAttribute('src'));
  console.log('art thumbs:', arts.length, arts.slice(0,3).join(' '));
  // the cover itself must print the live names
  const coverHtml=window.eval("Invite.html({couple:{a:'Rahul',b:'Priya'},template:'royal'})");
  const coverTxt=((coverHtml.match(/class="nm">([^<]*(?:<em>[^<]*<\/em>)?[^<]*)/)||[])[1]||'').replace(/<[^>]+>/g,' ');
  console.log('cover name text:', coverTxt.replace(/\s+/g,' ').trim());
  console.log('errors:', errs.length?errs:'none');
  process.exit(0);
})();
