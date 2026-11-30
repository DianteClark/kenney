global.window={}; require("/home/claude/kenney/games/islands/islands.js"); const ISL=window.ISLANDS[0];
const B=Object.fromEntries(ISL.buildings.map(b=>[b.id,b])); const tier=Object.fromEntries(ISL.buildings.map((b,i)=>[b.id,i]));
const GROW=+process.argv[2], UP=+process.argv[3];
let coins=ISL.start, earned=0, t=0; const bs=[];
const slots={grass:24, sand:18, stone:4, hill:2};
const cnt=id=>bs.filter(b=>b.id===id).length;
const unl=b=>!b.unlock||((b.unlock.earned==null||earned>=b.unlock.earned)&&(!b.unlock.have||cnt(b.unlock.have[0])>=b.unlock.have[1]));
const inc=()=>bs.reduce((a,b)=>a+B[b.id].income*2**(b.lv-1),0);
const used=on=>bs.filter(b=>b.on===on).length;
const marks=[];
while(t<3600*24){ const i=inc(); coins+=i; earned+=i; t++;
  if(t%5) continue;
  let best=null;
  for(const b of ISL.buildings){ if(!unl(b)) continue; if(b.max&&cnt(b.id)>=b.max) continue;
    const c=Math.round(b.cost*GROW**cnt(b.id));
    let on=b.on.find(o=>used(o)<slots[o]), rep=null;
    if(!on){ rep=bs.filter(x=>b.on.includes(x.on)&&tier[x.id]<tier[b.id]).sort((a,c)=>B[a.id].income*2**(a.lv-1)-B[c.id].income*2**(c.lv-1))[0]; if(!rep) continue; on=rep.on; }
    const gain=b.income-(rep?B[rep.id].income*2**(rep.lv-1):0); if(gain<=0) continue;
    const roi=gain/c*(b.id===ISL.goal?1e3:1); if(!best||roi>best.roi) best={roi,kind:"b",b,on,cost:c,rep}; }
  for(const x of bs){ if(x.lv>=5) continue; const c=Math.round(B[x.id].cost*UP**x.lv); const roi=B[x.id].income*2**(x.lv-1)/c; if(!best||roi>best.roi) best={roi,kind:"u",x,cost:c}; }
  if(best&&coins>=best.cost){ coins-=best.cost; if(best.kind==="b"){ if(best.rep) bs.splice(bs.indexOf(best.rep),1); bs.push({id:best.b.id,lv:1,on:best.on}); if(!marks.includes(best.b.id)){marks.push(best.b.id); console.log("t="+Math.round(t/60)+"m first "+best.b.id+" inc="+Math.round(inc()));} if(best.b.id===ISL.goal){console.log("CASTLE at",Math.round(t/60),"min"); break;} } else best.x.lv++; }
}
console.log("end t(min)",Math.round(t/60),"inc",inc(),"buildings",bs.length);
