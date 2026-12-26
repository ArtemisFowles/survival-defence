// Plays with bots on a phone: chips, damage meter, holding and tapping the ping button. Needs `npx vite --port 5199`, and Playwright.
// S=<folder> node tools/look-phone.cjs 839x345 2   (size, and how many bots)
const {chromium}=require('playwright');const S=process.env.S;const [W,H]=process.argv[2].split('x').map(Number),n=+process.argv[3];(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:W,height:H},hasTouch:true,isMobile:true});p.setDefaultTimeout(20000);p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,300)));
await p.goto('http://localhost:5199/?touch');await p.waitForFunction(()=>window.game&&document.getElementById('loading').classList.contains('done'));await p.evaluate(()=>{game.renderer.pace.automatic=false;game.renderer.pace.step=4;game.renderer.setQuality()});
await p.getByRole('button',{name:'Single player'}).click();for(let i=0;i<n;i++)await p.locator('.seats .add').click();
await p.locator('.details .play').click();await p.waitForFunction(()=>document.getElementById('choose').hidden);
await p.evaluate(()=>{const w=game.world();for(const h of w.heroes){h.level=8;h.dealt=1000*h.id}w.heroes[1].health=40});await p.waitForTimeout(700);
const tag=S+`/ph-${W}-${n}-`;await p.screenshot({path:tag+'a.png'});
const vis=()=>p.evaluate(()=>['#team .mate.about','#meter > div','#read'].map(s=>{const e=document.querySelector(s);return !!e&&!e.hidden&&getComputedStyle(e).visibility==='visible'}));
const box=()=>p.evaluate(()=>{const q=[...document.querySelectorAll('#team .chip,#touch-ping button,#abilities .cast,#abilities .learn,#minimap,#meter .head,#touch button,#corner button,#test .open,header,#bars')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible').map(e=>[e.id||e.className||e.textContent,e.getBoundingClientRect()]);const o=[];q.forEach(([a,r],i)=>q.slice(i+1).forEach(([c,s])=>{if(r.left<s.right&&s.left<r.right&&r.top<s.bottom&&s.top<r.bottom)o.push(a+' x '+c)}));return o});
console.log('overlaps',await box());
await p.locator('.chip').first().tap();await p.locator('#meter .head').tap();await p.waitForTimeout(400);console.log('open',await vis());await p.screenshot({path:tag+'b.png'});await p.waitForTimeout(6900);console.log('later',await vis());
const c=await p.locator('#touch-ping button').boundingBox();const x=c.x+20,y=c.y+20;const cd=await p.context().newCDPSession(p);await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await p.waitForTimeout(900);console.log('held',await vis());await p.screenshot({path:tag+'c.png'});await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
const co=()=>p.evaluate(()=>[document.getElementById('touch-ping').className,document.querySelectorAll('.chip.picked').length,document.getElementById('hint').textContent]);console.log('let go',await co());
await p.locator('#touch-ping button').tap();await p.waitForTimeout(300);console.log('tapped',await co());if(n>1){await p.locator('#touch-ping button').tap();await p.waitForTimeout(300);console.log('again',await co())}
await p.touchscreen.tap(W/2,H*.4);await p.waitForTimeout(900);console.log('sent',await co(),await p.evaluate(()=>[...document.querySelectorAll('.mate small')].map(e=>e.textContent)));
await b.close()})().catch(e=>{console.log(String(e).slice(0,500));process.exit(1)})
