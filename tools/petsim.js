const E=require("/home/claude/kenney/games/pets/engine.js");
function run(seed){ const rng=E.mulberry(seed); let team=[], lives=E.LIVES, wins=0, round=0;
  while(lives>0 && wins<E.WINS && round<40){ round++; let coins=E.COINS; let shop=E.rollShop(round,rng); let rerolls=0;
    const value=p=>p.atk+p.hp;
    for(let k=0;k<12 && coins>=E.PRICE;k++){
      // prefer merging, then empty slots, then replace weakest if shop pet better
      let idx=shop.findIndex(id=>id && team.some(p=>p.id===id)); 
      if(idx<0) { let best=-1,bv=-1; shop.forEach((id,i)=>{ if(!id) return; const v=E.PETS[id].atk+E.PETS[id].hp+E.PETS[id].tier*2; if(v>bv){bv=v;best=i;} }); idx=best; }
      if(idx<0){ if(coins>=E.PRICE+E.REROLL && rerolls<2){coins-=E.REROLL; rerolls++; shop=E.rollShop(round,rng); continue;} break; }
      const id=shop[idx]; const same=team.find(p=>p.id===id);
      if(same){ E.merge(same); coins-=E.PRICE; shop[idx]=null; continue; }
      if(team.length<E.TEAM){ const p=E.make(id); team.push(p); E.onBuy(team,p); coins-=E.PRICE; shop[idx]=null; continue; }
      const weakest=team.reduce((a,b)=>value(a)<value(b)?a:b); if(E.PETS[id].atk+E.PETS[id].hp > value(weakest)){ team.splice(team.indexOf(weakest),1); coins+=1; const p=E.make(id); team.push(p); E.onBuy(team,p); coins-=E.PRICE; shop[idx]=null; continue; }
      shop[idx]=null;
    }
    team.sort((x,y)=>(y.hp-y.atk*0.5)-(x.hp-x.atk*0.5));
    const r=E.battle(team,E.enemyTeam(round,seed*100+round),seed+round).result;
    if(r==="win") wins++; else if(r==="lose") lives--;
  }
  return {wins,lives,round};
}
let champ=0, tw=0, rounds=0; const N=400;
for(let s=1;s<=N;s++){ const r=run(s); if(r.wins>=E.WINS) champ++; tw+=r.wins; rounds+=r.round; }
console.log({champRate:(champ/N).toFixed(2), avgWins:(tw/N).toFixed(1), avgRounds:(rounds/N).toFixed(1)});
const ex=E.battle([E.make("chick"),E.make("bunny"),E.make("bee")],E.enemyTeam(2,5),3); console.log(ex.result, ex.log.length, ex.log.map(l=>l.kind+(l.text?":"+l.text:"")).slice(0,12).join(" | "));
