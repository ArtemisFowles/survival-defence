// A game between a computer and a phone: hosting, joining, a ping, the panels and leaving. Needs Playwright and a local introducer, both started from outside:
// npx peerjs --port 9000 --host 127.0.0.1   and   VITE_INTRODUCER=127.0.0.1:9000 npx vite --port 5198
// S=<folder> node tools/look-coop.cjs
const {chromium}=require('playwright');const S=process.env.S;(async()=>{const t0=Date.now(),L=x=>console.log(((Date.now()-t0)/1000).toFixed(1),x);const b=await chromium.launch();const url='http://localhost:5198/';
const open=async(w,h,q='',o={})=>{const c=await b.newContext({viewport:{width:w,height:h},...o});const p=await c.newPage();p.setDefaultTimeout(110000);p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,300)));await p.goto(url+q);await p.waitForFunction(()=>window.game&&document.getElementById('loading').classList.contains('done'));await p.evaluate(()=>{game.renderer.pace.automatic=false;game.renderer.pace.step=document.body.classList.contains('touch')?4:6;game.renderer.setQuality()});return p};
const [h,g]=await Promise.all([open(1000,700),open(740,340,'?touch',{hasTouch:true,isMobile:true})]);
L('loaded');await h.getByRole('button',{name:'Multiplayer'}).click();await h.locator('#start input').first().fill('Ann');await h.getByText('Host a game').click();await h.waitForSelector('#lobby:not([hidden])');const code=await h.locator('.coded b').textContent();
await g.getByRole('button',{name:'Multiplayer'}).click();await g.locator('#start input').first().fill('Bo');await g.locator('input.code').fill(code);await g.getByText('Join the game').click();await g.waitForSelector('#lobby:not([hidden])');
L('lobby');await h.locator('.face').filter({hasText:'Duskhunter'}).click();await g.locator('.face').filter({hasText:'Wyrmsworn'}).click();
L('picked');await h.waitForFunction(()=>!document.querySelector('#lobby .play').disabled);await h.locator('#lobby .play').click();await g.waitForFunction(()=>document.getElementById('choose').hidden);await g.waitForTimeout(800);
L('in game');console.log('tip',await g.evaluate(()=>document.querySelector('#touch-ping .tip').textContent));
await g.locator('#touch-ping button').tap();await g.locator('#minimap').tap({position:{x:56,y:12}});await h.waitForTimeout(700);console.log('Bo pings',await h.evaluate(()=>game.renderer.pings.map(x=>x.name)));
console.log('desktop shows',await h.evaluate(()=>['.chips','#touch-ping','#team .mate','#team .help','#team > .plain','#meter .row'].map(s=>s+' '+(document.querySelector(s).getClientRects().length>0&&getComputedStyle(document.querySelector(s)).visibility))));
await g.locator('.chip').tap();await g.waitForTimeout(300);await Promise.all([h.screenshot({path:S+'/c1.png'}),g.screenshot({path:S+'/c2.png'})]);
await g.locator('#team > .plain').tap();await g.waitForTimeout(200);console.log(await g.locator('#team > .plain').textContent());
await h.close();await g.waitForTimeout(1500);console.log('host gone',await g.evaluate(()=>document.getElementById('start').hidden));
await b.close()})().catch(e=>{console.log(String(e).slice(0,500));process.exit(1)})
