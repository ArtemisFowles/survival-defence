import {LEVEL} from '../src/data/level';import {createWorld} from '../src/rules/world';import {step} from '../src/rules/step';
// Whole waves with nobody fighting: every monster must reach the goal. Used through crowd.sh.
const [,,seed,first,last]=process.argv;const w:any=createWorld(+seed!,LEVEL,undefined,Array(+(process.env.PLAYERS??1)).fill('bulwark'));const t0=Date.now();
for(const h of w.heroes)h.respawnIn=Infinity;w.lives=1e6;w.wave=+first!-1;
const was=new Map<number,any>();let worst=0,most=0;
while(w.wave<+last!||w.spawning.length||w.monsters.length){if(w.wave>=+last!)w.nextWaveIn=1e9;step(w,[]);for(const h of w.heroes)h.respawnIn=1e9;most=Math.max(most,w.monsters.length);
 if(w.tick%300===0){let still=0,where='';for(const m of w.monsters){const p=was.get(m.id);if(p&&Math.hypot(p.x-m.x,p.y-m.y)<20){still++;where=m.type+' r'+m.route+' n'+m.nextPoint+' '+Math.round(m.x)+','+Math.round(m.y)}was.set(m.id,{x:m.x,y:m.y})}
  if(still>worst){worst=still;console.log('seed',seed,'wave',w.wave,'still for 10 s:',still,'of',w.monsters.length,where)}}
 if(Date.now()-t0>48000||w.status!=='playing'){console.log('stopped',w.status);break}}
console.log('seed',seed,'ended wave',w.wave,'left',w.monsters.length,'leaks',w.leaks,'most at once',most,((Date.now()-t0)/w.tick).toFixed(2),'ms a tick');
