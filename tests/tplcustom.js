const {JSDOM,VirtualConsole}=require('jsdom'); const fs=require('fs'); const BASE='http://localhost:3000';
(async()=>{
  const t=(await (await fetch(BASE+'/api/designs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:'tpl-custom',design:{couple:{a:'a',b:'b'}}})})).json());
  // pre-seed a custom template in localStorage via a first throwaway DOM
  const html=await(await fetch(BASE+'/')).text();
  const vc=new VirtualConsole(); const errs=[]; vc.on('jsdomError',e=>{if(!/getContext/.test(e.message))errs.push(e.message)});
  const mk=(seed)=>{
    const dom=new JSDOM(html,{url:'http://localhost:3000/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
    const {window}=dom; const d=window.document;
    window.fetch=(u,o)=>fetch(new URL(u,BASE),o);
    window.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(a,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
    window.localStorage.setItem('ss_owner_token',t.token);
    if (seed) window.localStorage.setItem('ss_custom_templates', JSON.stringify(seed));
    window.eval(fs.readFileSync('/home/user/shaadi-studio/public/invite.js','utf8'));
    window.eval(fs.readFileSync('/home/user/shaadi-studio/public/app.js','utf8'));
    return {window,d};
  };
  const a=mk(null);
  await new Promise(r=>setTimeout(r,600));
  a.window.eval("Invite.addCustom('Meri photo', '/img/templates/roses.jpg')");
  console.log('stored:', a.window.localStorage.getItem('ss_custom_templates').slice(0,90));
  console.log('allTemplates now:', a.window.eval('Invite.allTemplates({}).length'));
  const b=mk(JSON.parse(a.window.localStorage.getItem('ss_custom_templates')));
  await new Promise(r=>setTimeout(r,600));
  b.window.location.hash='#/studio'; b.window.dispatchEvent(new b.window.Event('hashchange'));
  await new Promise(r=>setTimeout(r,1000));
  b.d.querySelector('[data-tab="design"]').dispatchEvent(new b.window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,300));
  console.log('cards:', b.d.querySelectorAll('.tpl').length,
    '| MINE:', [...b.d.querySelectorAll('.pill-free')].filter(x=>x.textContent==='MINE').length,
    '| add button:', !!b.d.querySelector('[data-tpladd]'));
  const htmlTop=b.window.eval("Invite.html({couple:{a:'a',b:'b'},template:'peacock'})");
  const htmlBot=b.window.eval("Invite.html({couple:{a:'a',b:'b'},template:'royal'})");
  console.log('peacock cover home:', (htmlTop.match(/data-home="(\w+)"/)||[])[1],
              '| royal cover home:', (htmlBot.match(/data-home="(\w+)"/)||[])[1]);
  const mineHtml=b.window.eval("Invite.html({couple:{a:'a',b:'b'},template:Invite.getCustom()[0].id})");
  console.log('custom template renders its own art:', mineHtml.includes('/img/templates/roses.jpg'));
  console.log('errors:', errs.length?errs:'none');
  process.exit(0);
})();
