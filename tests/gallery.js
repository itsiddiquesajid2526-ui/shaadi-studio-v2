// home = gallery of every template (art only), click → details form
const {JSDOM,VirtualConsole}=require('jsdom'); const fs=require('fs'); const BASE='http://localhost:3000';
(async()=>{
  const html=await(await fetch(BASE+'/')).text();
  const vc=new VirtualConsole(); const errs=[]; vc.on('jsdomError',e=>{if(!/getContext/.test(e.message))errs.push(e.message)});
  const dom=new JSDOM(html,{url:'http://localhost:3000/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
  const {window}=dom,d=window.document;
  window.fetch=(u,o)=>fetch(new URL(u,BASE),o);
  window.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(a,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
  window.eval(fs.readFileSync('/home/user/shaadi-studio/public/invite.js','utf8'));
  window.eval(fs.readFileSync('/home/user/shaadi-studio/public/app.js','utf8'));
  await new Promise(r=>setTimeout(r,800));
  const cards=[...d.querySelectorAll('.gcard')];
  console.log('home gallery cards:', cards.length);
  console.log('first 6:', cards.slice(0,6).map(c=>c.querySelector('.gnm').textContent).join(' | '));
  // no name text baked into the art files themselves (they are photos of paper only)
  const srcs=[...new Set(cards.map(c=>c.querySelector('img').getAttribute('src')))];
  let bad=[]; for (const s of srcs){ const r=await fetch(BASE+s); if(r.status!==200) bad.push(s); }
  console.log('unique arts:', srcs.length, '| broken:', bad.length?bad:'none');
  // filter: Muslim
  d.querySelector('[data-cat="nikah"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,400));
  console.log('Muslim filter cards:', d.querySelectorAll('.gcard').length,
    '→', [...d.querySelectorAll('.gcard .gnm')].map(x=>x.textContent).join(', '));
  // pick one → details form
  d.querySelector('[data-cat="all"]').dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,400));
  const nikahCard=[...d.querySelectorAll('.gcard')].find(c=>c.dataset.pick==='nikah-nama');
  nikahCard.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  await new Promise(r=>setTimeout(r,500));
  console.log('hash after click:', window.location.hash);
  console.log('details form has name inputs:', !!d.querySelector('#createForm [name="a"]'), !!d.querySelector('#createForm [name="b"]'));
  console.log('selected design label:', (d.querySelector('.land-card h2')||{}).textContent);
  console.log('errors:', errs.length?errs:'none');
  process.exit(0);
})();
