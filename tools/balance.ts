import { ABILITIES, type Ability } from '../src/data/abilities';
import { HEROES, MONSTERS } from '../src/data/units';
import { WAVES } from '../src/data/waves';
import { ITEMS } from '../src/data/items';
import { createWorld, goalOf } from '../src/rules/world';
import { step } from '../src/rules/step';
import { abilityIn, whyNotCast, whyNotLearn } from '../src/rules/abilities';
import { whyNotHelp } from '../src/rules/helper';
import { buy, priceFor, whyNotBuy, sell, useItem } from '../src/rules/items';
import { heroStats } from '../src/rules/stats';
// A simple player that plays whole games. Used through balance.sh.
const [part, mode, seed, last='50'] = process.argv.slice(2);
for(const m of Object.values(MONSTERS) as any[]){m.health=Math.round(m.health*+(process.env.HP??1));m.damage=m.damage*+(process.env.DMG??1);if(m.boss){m.health=Math.round(m.health*+(process.env.BOSSHP??1));m.damage*=+(process.env.BOSSDMG??1);}}
const d=(a:any,b:any)=>Math.hypot(a.x-b.x,a.y-b.y);
const t0=Date.now(),LIMIT=1000*+(process.env.SECONDS_EACH??56);
const BASIC:any={str:['giantHammer','stoneHeart','thirstingBlade'],agi:['hawkCloak','thirstingBlade','splitter'],int:process.env.NOORB?['deepRobe','sageBand','deepRobe']:['deepRobe','sageBand','kindledOrb']};
const GRAND:any={str:['titanHammer','mountainHeart','vampireBlade','worldSplitter','titanHammer','crownOfThree'],agi:['eagleMantle','vampireBlade','worldSplitter','doomKnife','mountainHeart','eagleMantle'],int:process.env.NOORB?['archmageRobe','timelessCrown','archmageRobe','timelessCrown','archmageRobe','mountainHeart']:['archmageRobe','timelessCrown','sunheartOrb','timelessCrown','sunheartOrb','mountainHeart']};
const TANK=['wyrmsworn'];
BASIC.tank=['towerShield','thornMail','stoneHeart'];GRAND.tank=['mailOfSpikes','mountainHeart','castleShield','titanHammer','vampireBlade','mailOfSpikes'];
/* BUILD="three basic ids" and GRANDBUILD="grand ids" try another set of items, for every hero. */
for(const k of Object.keys(BASIC)){if(process.env.BUILD)BASIC[k]=process.env.BUILD.split(' ');if(process.env.GRANDBUILD)GRAND[k]=process.env.GRANDBUILD.split(' ');}
const PLAN:any=Object.fromEntries(Object.entries(GRAND).map(([k,l]:any)=>[k,l.flatMap((id:string)=>[...(ITEMS as any)[id].parts.filter((p:string)=>(ITEMS as any)[p].stock==='grand'),id])]));
function shopFor(w:any,h:any,type:string){
  const k=TANK.includes(type)?'tank':({strength:'str',agility:'agi',intellect:'int'} as any)[(HEROES as any)[type].primary];
  const {x,y}=h; const at=(i:number)=>Object.assign(h,{x:w.level.shops[i].x,y:w.level.shops[i].y});
  h.basic??=0;h.grand??=0;h.middle??=0;
  /* The middle shop's version of each basic item in turn. NOMIDDLE=1 leaves it out. */
  const better=process.env.NOMIDDLE||mode==='tomes'?[]:BASIC[k].map((id:string)=>Object.keys(ITEMS).find((i)=>(ITEMS as any)[i].stock==='middle'&&(ITEMS as any)[i].parts?.[0]===id));
  if(mode==='tomes'){}
  else if(h.basic<3){at(0);const id=BASIC[k][h.basic]; if(!whyNotBuy(w,h,id)){buy(w,h,id);h.basic++;}}
  else if(h.middle<better.length){at(2);const id=better[h.middle];if(!whyNotBuy(w,h,id)){buy(w,h,id);h.middle++;}}
  else if(h.grand<PLAN[k].length){const id=PLAN[k][h.grand]; if(h.gold>=priceFor(h,id)){ at(1); if(h.items.indexOf(null)<0&&!(ITEMS as any)[id].parts){const s=h.items.findIndex((i:any)=>i&&(ITEMS as any)[i.id].stock!=='grand'); if(s>=0) sell(w,h,s);} if(!whyNotBuy(w,h,id)){buy(w,h,id);h.grand++;}}}
  /* Tomes with whatever is left, or from the start with mode tomes. */
  if(mode==='tomes'||(h.basic>=3&&h.grand>=PLAN[k].length)){at(0);const n=(HEROES as any)[type].primary;const id:any=(h.gold>=1600?'greatTomeOf':'tomeOf')+n[0].toUpperCase()+n.slice(1);if(!whyNotBuy(w,h,id))buy(w,h,id);}
  Object.assign(h,{x,y});
}
function play(types:any[]){
  const w=createWorld(+seed,undefined,undefined,types); const h1:any=w.heroes[0]!; const goal=goalOf(w.level); let t=0; const at10:number[]=[]; const bosses:string[]=[]; let boss:any=null;
  while(w.status==='playing'&&w.wave<=+last&&!(w.wave===+last&&!w.spawning.length&&!w.monsters.length)&&Date.now()-t0<LIMIT){
    const cmds:any[]=[];t++;
    if(w.wave%5===0&&w.wave&&at10[w.wave/5]===undefined) at10[w.wave/5]=w.lives;
    for(const h of w.heroes as any[]){const type=h.type;
    for(const s of type==='berserker'?[3,1,2,0]:[3,0,2,1]) if(!whyNotLearn(h,s)){cmds.push({type:'learn',heroId:h.id,slot:s});break;}
    if(h.respawnIn===0){
      const st=heroStats(h); const live=w.monsters.filter(m=>m.health>0);
      if(mode!=='plain'&&t%60===0) shopFor(w,h,type);
      /* A mana potion when nearly dry, as a stopgap, at most every 12 seconds. */
      if(mode==='items'&&t%360===0&&!st.fury&&h.mana<st.mana*0.2){const {x,y}=h;const big=h.gold>=420&&st.mana>700;const id:any=big?'greatManaPotion':'manaPotion';const at=w.level.shops[big?1:0]!;Object.assign(h,{x:at.x,y:at.y});if(!whyNotBuy(w,h,id)){buy(w,h,id);const s=h.items.findIndex((i:any)=>i?.id===id);useItem(h,s);h.drunk=(h.drunk??0)+1;}Object.assign(h,{x,y});}
      h.seconds=(h.seconds??0)+1;if(st.mana&&h.mana<st.mana*0.25&&!st.fury)h.dry=(h.dry??0)+1;
      if(t%6===0){
        if(h.health<st.health*0.5&&!whyNotHelp(h,0)) cmds.push({type:'helperCast',heroId:h.id,slot:0,x:0,y:0});
        const near=live.filter(m=>d(m,h)<440).sort((a,b)=>d(a,h)-d(b,h));
        if(near.length>=6&&h.health<st.health*0.6&&!whyNotHelp(h,1)) cmds.push({type:'helperCast',heroId:h.id,slot:1,x:near[0]!.x,y:near[0]!.y});
        /* A beam goes to the closest, and is given up when nobody is left. */
        if(h.holding?.beam){ const m=near[0]; if(m&&d(m,h)<440) cmds.push({type:'aim',heroId:h.id,x:m.x,y:m.y}); else cmds.push({type:'letGo',heroId:h.id}); }
        else if(h.holding){ if(!live.some(m=>d(m,h)<115)) cmds.push({type:'letGo',heroId:h.id}); }
        if(near.length&&!h.holding?.beam) for(let s=3;s>=0;s--){
          if(mode==='attack'||whyNotCast(h,s)||h.holding&&h.holding.slot===s) continue; const {ability:a0,id}=abilityIn(h,s)!; const a:Ability=a0;
          const range=a.castRange??(a.radius??250); const reach=near.filter(m=>d(m,h)<range*0.9);
          if(a.shared){ if(h.health<st.health*0.65){cmds.push({type:'cast',heroId:h.id,slot:s,x:h.x,y:h.y});break;} continue;}
          if(a.hold&&(h.mana<40||reach.length<2)) continue;
          // Fury is for spinning. Rage is only worth it with plenty in hand, or part way through a spin.
          if(id==='bloodrage'&&(h.mana<60||reach.length<3)) continue;
          if(a.shield&&!a.damage&&!a.taunt&&h.health>st.health*0.7) continue;
          if(a.dash==='blink') continue;
          if(a.levelNeeded[0]===6&&a.cooldownSeconds>20&&reach.length<4) continue;
          if(!reach.length) continue;
          /* Tailwind first, so that Storm ride sweeps. */
          if(id==='stormride'&&!whyNotCast(h,1)&&h.mana>=125){cmds.push({type:'cast',heroId:h.id,slot:1,x:h.x,y:h.y});break;}
          let best:any=reach[0]??h,n=-1;for(const c of reach){const k=near.filter(m=>d(m,c)<(a.radius??80)).length;if(k>n){n=k;best=c;}}
          cmds.push({type:'cast',heroId:h.id,slot:s,x:best.x,y:best.y});break;
        }
      }
      if(t%30===1&&h.order.type!=='cast'&&!h.holding?.beam){const left=(m:any)=>{const r=w.level.routes[m.route]!;let n=d(m,r[m.nextPoint]);for(let i=m.nextPoint;i<r.length-1;i++)n+=d(r[i],r[i+1]);return n;};
        /* A boss is met as early as may be. */const big=live.find(m=>(MONSTERS as any)[m.type].boss);
        const next=live.map(m=>({m,n:left(m)})).filter(q=>q.n<750).sort((a,b)=>a.n-b.n)[0]; const hold={x:goal.x,y:goal.y+260};
        const to=next?next.m:big??hold; cmds.push({type:'attackMove',heroId:h.id,x:to.x,y:to.y});}
    }
    }
    step(w,cmds);
    // How far along its way each boss fell, how long it took, and how many deaths.
    const now=w.monsters.find(m=>(MONSTERS as any)[m.type].boss);
    if(now){boss=boss?.id===now.id?boss:{id:now.id,wave:now.wave,from:t,deaths:w.heroes.reduce((n,h)=>n+h.deaths,0)};const r=w.level.routes[now.route]!;const whole=r.slice(1).reduce((n,p,i)=>n+d(p,r[i]),0);let to=d(now,r[now.nextPoint]);for(let i=now.nextPoint;i<r.length-1;i++)to+=d(r[i],r[i+1]);boss.at=1-to/whole;}
    else if(boss){bosses.push(`${boss.wave}:${Math.round(boss.at*100)}%/${Math.round((t-boss.from)/30)}s/${w.heroes.reduce((n,h)=>n+h.deaths,0)-boss.deaths}d`);boss=null;}
  }
  const h=h1;console.log(types.join('+').padEnd(12),mode,'s'+seed,w.status==='lost'?'LOST':Date.now()-t0>=LIMIT?'time':w.status==='won'?'WON':'stop','wave',String(w.wave).padStart(2),'lives',String(w.lives).padStart(2),'lvl',h.level,'deaths',h.deaths,'gold',Math.round(h.gold),'low',Math.round(100*((h as any).dry??0)/((h as any).seconds||1))+'%','drunk',(h as any).drunk??0,'items',h.items.filter(Boolean).length,'lives@5s',at10.slice(1).join(','),'bosses',bosses.join(' ')||(boss?`${boss.wave}: alive at ${Math.round(boss.at*100)}%`:'none'));
}
play(part!.split(',').map((n)=>Object.keys(HEROES)[+n]));
