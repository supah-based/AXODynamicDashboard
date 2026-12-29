import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import AxoTradingDesk from './axo-trading-desk-model.cjs';
import AxoForYouModel from './axo-for-you-model.cjs';
import AxoStreamSchema from './axo-stream-schema.cjs';
import {default as Stable} from './axo-stablecoins.cjs';

const code=['private-storage','markets','today-data'].map(n=>readFileSync(new URL('./axo-'+n+'.js',import.meta.url),'utf8'));
let now=1763000000000;
const address=n=>'0x'+String(n).padStart(40,'0');
function fixture(n,chain='base'){
 const project={chain,address:address(n),pair:address(100+n),symbol:'TEST'+n,seenAt:now-1000,provider:'Dex',quote:'ETH',
  price:20,liquidity:1e5,volume1:22000,transactions:{m5:{buys:8,sells:4}},changes:{m5:1},change1:3,change24:5};
 return {project,quality:'current',activity:{pace:2,trades5:12},risk:{status:'screened',fresh:true,observedAt:now-5000},
  entry:{observedAt:project.seenAt,provider:'Dex',expiresAt:now+60000,conviction:69}};
}
function page(rows=[],watch=[],storage=new Map()){
 const noop=()=>{},listeners={};
 class Storage{
  getItem(key){return storage.get(key)??null;}
  setItem(key,v){storage.set(key,v);}
  removeItem(key){storage.delete(key);}
 }
 const c={AxoTradingDesk,AxoForYouModel,AxoStreamSchema,Date:{now:()=>now},document:{addEventListener:noop},
  localStorage:new Storage(),Storage,Event,dispatchEvent:event=>listeners[event.type]?.(),addEventListener:(key,f)=>{listeners[key]=f;},
  watchOverviewMarkup:noop,axoDiscoveryRows:noop,lpCompactRow:noop,axoProjectRow:noop,axoResearchIntakeRow:noop,axoProjectCard:noop,axoDeskShowPage:noop,
  axoRowModel:p=>({p,seen:p.seenAt,fresh:true,h:{}}),axoSuggestedProject:Stable.isSuggestedProject,
  watchOverviewState:()=>({fresh:true}),axoScoreData:()=>({score:55}),axoOpenProjectStream:p=>{c.opened=p;},
  axoWatch:watch,axoPersonal:{owner:null},axoHolderMatches:()=>!!c.axoHolderAccess,axoFeedback:{},
  AxoForYou:{settings:()=>({chains:['arc']}),active:()=>false},axoDeskSnapshot:()=>({sample:{rows}})};
 c.window=c;
 vm.createContext(c);
 for(const js of code)vm.runInContext(js,c);
 c.read=c.AxoTodayData.read;
 return c;
}
{
 const rows=[fixture(1),fixture(2),fixture(3),fixture(4,'arc'),fixture(5,'bsc')];
 const c=page(rows,[rows[4].project]);
 const items=c.read().setups;
 assert.equal(items.length,3);
 assert.equal(items[0].personal,'Watchlist');
 assert.equal(items[1].personal,'Preferred chain');
 assert.equal(items[0].title,'Momentum');
 assert.equal(items[0].conviction,69);
 assert.equal(c.read('base').setups.every(r=>r.project.chain==='base'),true);
 c.axoFeedback.dislikes=[{project:rows[4].project}];
 assert.equal(c.read().setups[0].project.chain,'arc');
 assert.equal(c.AxoTodayData.open(items[0]),true);
 assert.equal(c.opened.pair,rows[4].project.pair);
 assert.equal(c.AxoTodayData.open({...items[0],project:rows[2].project}),false);
}
for(const mutate of [
 r=>r.risk.status='warning', r=>r.risk.observedAt=now-301000, r=>r.risk.excluded=true,
 r=>r.execution={status:'restriction'}, r=>r.quality='stale', r=>r.promoted=true,
 r=>r.entry.expiresAt=now,r=>r.entry.provider='Mismatched source',r=>r.project.seenAt=now+1,
 r=>r.project.address='bad',r=>r.project.address=Stable.canonical.base.stable[0],
 r=>r.activity.trades5=1,r=>r.activity.liquidityChange=-30
]){
 const row=fixture(1);mutate(row);assert.equal(page([row]).read().setups.length,0,String(mutate));
}
{
 const store=new Map(),initial=fixture(1),watch=[initial.project],at=now;
 const c=page([initial],watch,store);
 let dirty=false;
 c.addEventListener('axo:personal-dirty',()=>{dirty=true;});
 assert.equal(c.read().since,null);
 assert.equal(c.read().changes.length,0);
 assert.equal(dirty,false);
 now+=60000;
 const current=fixture(1);
 current.project.price=23;
 current.project.liquidity=80000;
 c.axoDeskSnapshot=()=>({sample:{rows:[current]}});
 assert.equal(c.read().since,null,'a refresh does not advance this page’s baseline');
 now+=60000;
 const next=fixture(1);
 next.project.price=34.5;
 const d=page([next],watch,store);
 assert.equal(d.read().since,at+60000);
 assert.equal(d.read().changes[0].pricePct,50);
 assert.equal(d.read().changes[0].liquidityPct,25);
 assert.equal(d.read().changes[0].pricePct,50,'refresh does not erase the move');
 next.project.provider='Other source';
 assert.equal(d.read().changes.length,0);
 next.project.provider='Dex';next.project.pair=address(505);
 assert.equal(d.read().changes.length,0);
 next.project.pair=initial.project.pair;
 d.axoPersonal={owner:address(56),ready:true};
 d.axoHolderAccess={wallet:address(56)};
 d.AxoPrivateStorage.switchOwner(address(56));
 assert.equal(d.read().since,null,'new signed user cannot inherit guest observations');
 assert.equal(store.size,2);
 d.axoHolderAccess={wallet:address(57)};
 assert.equal(d.read().watched,0);
 d.AxoPrivateStorage.clearOwner(address(56));
 assert.equal(store.size,1);
 assert.ok(store.has('axo-today-baseline-v1'));
 const missing=page([next],watch,new Map([['axo-today-baseline-v1','invalid']]));
 assert.equal(missing.read().changes.length,0);
}
console.log('AXO Today data · screened personal picks, exact navigation, frozen per-visit comparisons, owner isolation and deletion passed.');
