// Offline fixtures and stdio tests. No network access or file writes.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {auditPaper,printAudit} from './audit-sniper-paper.mjs';

const asOf=Date.UTC(2026,11,30),secret='this-value-must-not-be-printed';
const lane=(extra={})=>({chain:'base',style:'flip',closed:0,wins:0,flags:0,missed:0,costs:0,cash:50000,recent:[],...extra});
const book=lanes=>({mode:'paper-only',version:2,seed:50000,asOf,lanes});
const recent=[
 {exitReason:'Stop',checked:true,returnPct:-6,symbol:secret},
 {exitReason:'Stop',checked:false,returnPct:-4},
 {exitReason:'Trailing stop',returnPct:-12},
 {exitReason:'Target',checked:false,returnPct:11}
];
const open={debit:4000,basis:2000,plan:{remaining:500000,received:2500,fees:18},fee:20,until:asOf-3600000};
const a=lane({closed:9,wins:4,flags:14,missed:4,costs:314,cash:49500,realized:1500,open,recent,
 stats:{proven:false,n:9,tokens:5,days:2,train:.4,test:-1,note:secret}});
const b=lane({chain:'solana',cash:49400,closed:3,wins:1,flags:3,missed:0,costs:120});
const input={trader:book([a,b]),privateField:secret};
const audit=auditPaper(input),summary=audit.books[0],strategy=summary.strategies[0];
assert.equal(summary.closedNet,400); // 1000 settled Base, -600 settled Solana
assert.equal(summary.costs,434);
assert.equal(summary.unsettledCosts,38);
assert.equal(summary.partial,500);
assert.equal(summary.net,900);
assert.equal(summary.unresolvedBasis,2000);
assert.equal(summary.unresolvedZeroNet,-1100);
assert.equal(summary.pastDue,1);
assert.equal(summary.maxHoursLate,1);
assert.equal(summary.flags,17);
assert.equal(summary.missed,4);
assert.equal(summary.lanesReviewed,1);
assert.equal(summary.proven,0);
assert.deepEqual(summary.sample,{n:4,missing:8,checked:1,unchecked:2,unknown:1,stops:2,overshoots:1,
 medianStopPct:-5,worstStopPct:-6});
assert.equal(strategy.bestChain,'base');
assert.equal(strategy.withoutBestChainClosedNet,-600);
assert.equal(summary.lanes[1].sample.medianStopPct,null);
assert(!JSON.stringify(audit).includes(secret));
assert(!printAudit(audit).includes(secret));
assert.match(printAudit(audit),/4 of 12 closes/);

// Moving an unresolved lot to reserves changes reported book net, without
// a second loss, a second fee charge, a synthetic close, or a refund.
const reserve={debit:4000,basis:2000,received:2500,fees:38};
const pinned={...a,open:null,realized:-500,reserved:[reserve],reserve:2000};
const next=auditPaper(book([pinned,b])).books[0];
for(const k of ['closedNet','partial','unresolvedZeroNet','unresolvedBasis','unsettledCosts','costs','closed']){
 assert.equal(next[k],summary[k],k);
}
assert.equal(next.net,-1100);
assert.equal(next.reserved,1);
assert.equal(next.unpriced,0);
const priced=markAt=>auditPaper(book([{...a,open:{...open,quote:{markAt,net:1900}}}])).books[0];
assert.equal(priced(asOf-120000).markedZeroNet,1400);
assert.equal(priced(asOf-120000).unpriced,0);
assert.equal(priced(asOf-120001).markedZeroNet,-500);
assert.equal(priced(asOf+1000).unpriced,1);

// Raw lab files use results instead of recent, a fixed seed and plan parts
// instead of the public basis. Research is never pooled with controls.
const raw={...a,open:{...open,basis:undefined},results:recent,recent:undefined,stats:undefined,realized:undefined};
const study={version:'sniper-1',asOf,lanes:[lane({style:'dip',closed:1,cash:49964,flags:1,
 recent:[{exitReason:'Stop',returnPct:-3.6}]})]};
const both=auditPaper({version:2,asOf,lanes:[raw],study}).books;
assert.equal(both.length,2);
assert.equal(both[0].closedNet,1000);
assert.equal(both[0].sample.n,4);
assert.equal(both[1].sample.overshoots,1);
assert.equal(both[1].closedNet,-36);
assert.equal(auditPaper(study).books[0].book,'study');
assert.equal(auditPaper(book([lane()])).books[0].winPct,null);
for(const invalid of [{},book([a,a]),book([{...a,realized:1}]),book([{...pinned,reserve:1}]),
 book([lane({style:secret})]),book([lane({chain:secret})]),book([lane({wins:1})]),{...book([a]),mode:'live'}]){
 assert.throws(()=>auditPaper(invalid));
}

const script=fileURLToPath(new URL('./audit-sniper-paper.mjs',import.meta.url));
const run=(args,input='')=>spawnSync(process.execPath,[script,...args],{encoding:'utf8',input});
const cli=run(['--json','-'],JSON.stringify(input));
assert.equal(cli.status,0,cli.stderr);
assert.deepEqual(JSON.parse(cli.stdout),audit);
for(const src of ['https://'+secret+'@localhost/api','https://localhost/api?key='+secret,'http://example.org/'+secret,'-']){
 const error=run([src],secret);
 assert.equal(error.status,1);
 assert.equal(error.stdout,'');
 assert(!error.stderr.includes(secret));
}
console.log('Paper audit passed · reserves, partial exits, retained samples, concentration, study isolation and private output.');
