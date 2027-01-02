import fs from 'node:fs/promises';
import path from 'node:path';
import Stream from './axo-stream-schema.cjs';
import Registry from './axo-action-registry.cjs';
import {createPersonalStore} from './axo-personal-store.mjs';
import {createPersonalApi} from './axo-personal-api.mjs';
import {createEvidenceService} from './axo-evidence-service.mjs';
import {createCommunityApi} from './axo-community-api.mjs';
import {createCommunityLab} from './axo-community-lab.mjs';
import {createHatcheryHeat} from './axo-hatchery-heat.mjs';
import {createAccountingApi} from './axo-accounting-api.mjs';
import {createAccountHistory} from './axo-account-history.mjs';
import {createSignalInbox} from './axo-signal-inbox.mjs';
import {createQualityMetrics} from './axo-quality-metrics.mjs';
export function createIntelligenceRuntime({root,store,auth,scouts,rushAwards,getProject,getCachedProject,profiles,security,development,origin,attention,sectors,changes,bounces,positions,review,hatchery,coordination,positionMonitor,tradingDesk,sentinel,telegram}){
 const session=req=>auth.verifiedSession(req),authorize=(req,feature)=>auth.checkFeature(req,feature),repository=createPersonalStore(store);
 const communityLab=createCommunityLab({store,session,authorize,personal:repository});
 const hatcheryHeat=createHatcheryHeat({session,scouts,rushAwards});
 const community=createCommunityApi({store,session,authorize,personal:repository,positions,onWithdraw:communityLab.withdraw});
 const evidence=createEvidenceService({store,getProject,getProfile:p=>profiles.profile(p.chain,p.address),getSecurity:p=>security.security(p),getDevelopment:development,getCommunity:p=>{const d=hatchery?.(),source=d?.sources?.find(s=>s.id==='community'&&s.status==='available'),row=d?.community?.projects?.find(x=>x.chain===p.chain&&x.address===p.address),at=source?.observedAt||source?.fetchedAt;if(!row||!Number.isFinite(at))return null;return {chain:p.chain,address:p.address,heat:row.heat??null,fidelity:row.fidelity??null,receipts:row.receiptCount??null,source:source.url,observedAt:at,meaning:'Hatchery participation and peer agreement; neither market activity nor safety or investment quality.'};},getOrigin:origin,getAttention:attention,getSectors:sectors,authorize});
 const personal=createPersonalApi({repository,session,authorize,onRead:async(req,address,value)=>{try{await authorize(req,'ask');for(const p of value.watchlist.slice(0,20))evidence.enqueue(p,'followed');}catch{}},onSave:async(address,before,after)=>{if(before.preferences.communitySharing&&!after.preferences.communitySharing)await community.withdraw(address);for(const p of after.watchlist.slice(0,20))try{evidence.enqueue(p,'followed');}catch{}},forget:async address=>{await community.withdraw(address);await bounces.forgetOwner(address);await positionMonitor?.forgetOwner(address);await sentinel?.forgetOwner(address);}});
 const accounting=createAccountingApi({store,session,authorize,positions,history:createAccountHistory({directory:process.env.AXO_ACCOUNT_HISTORY_DIR})});
 const inbox=createSignalInbox({store,personal:repository,session,authorize,projects:getCachedProject,changes,positionAlerts:address=>positionMonitor?.list(address),bounces:address=>bounces.list(address),evidence});
 const quality=createQualityMetrics({store,review});
 const files={'/hatchery-networks.js':'axo-hatchery-networks.cjs','/hatchery-scout.js':'axo-hatchery-scout.js','/signal-board.js':'axo-signal-board.js','/trading-desk-model.js':'axo-trading-desk-model.cjs','/trading-desk.css':'axo-trading-desk.css','/realtime-voice.js':'axo-realtime-ui.js','/stream-catalog.js':'axo-stream-catalog.cjs','/stream-assistant.js':'axo-stream-assistant-ui.js','/paper-opportunities.js':'axo-paper-opportunity-ui.js','/volume-lens-model.js':'axo-volume-lens.cjs','/volume-lens.js':'axo-volume-lens-ui.js','/workspace-ux.js':'axo-workspace-ux.js','/usability.js':'axo-usability.js','/discovery-filters.js':'axo-discovery-filters.cjs','/data-brief-ui.js':'axo-data-brief-ui.js','/card-motion.js':'axo-card-motion.js','/action-desk.js':'axo-action-desk.js','/project-links.js':'axo-project-links.cjs','/progress-ui.js':'axo-progress-ui.js','/discovery-ribbon.js':'axo-discovery-ribbon.js','/reading-layout.js':'axo-reading-layout.js','/release-ui.js':'axo-release-ui.js','/action-registry.js':'axo-action-registry.cjs','/community-model.js':'axo-community-model.cjs','/personal-ui.js':'axo-personal-ui.js','/intelligence-ui.js':'axo-intelligence-ui.js','/private-storage.js':'axo-private-storage.js'};
 const retention=setInterval(async()=>{for(const [table,condition]of [['axo_project_evidence',"observed_at<now()-interval '180 days'"],['axo_personal_signals',"at<now()-interval '30 days'"],['axo_portfolio_history',"observed_at<now()-interval '90 days'"],['axo_quality_metrics',"at<now()-interval '30 days'"],['axo_intelligence_outcomes',"issued_at<now()-interval '180 days'"],['axo_signal_baselines',"updated_at<now()-interval '90 days'"],['axo_community_contributions',"updated_at<now()-interval '7 days'"],['axo_community_requests',"updated_at<now()-interval '7 days'"],['axo_community_findings',"updated_at<now()-interval '7 days'"],['axo_community_reviews',"updated_at<now()-interval '7 days'"],['axo_community_reports',"created_at<now()-interval '30 days'"]])await store.query(`DELETE FROM ${table} WHERE ${condition}`).catch(()=>{});},6*3600000);retention.unref();
 Object.assign(files,{'/community-lab.js':'axo-community-lab-ui.js','/community-lab-model.js':'axo-community-lab-model.cjs','/community-lab.css':'axo-community-lab.css','/hatchery-heat.js':'axo-hatchery-heat-ui.js','/hatchery-heat.css':'axo-hatchery-heat.css','/stream-links.js':'axo-stream-links.js'});
 Object.assign(files,{'/axo-products.js':'axo-products.js'});
 Object.assign(files,{'/stream-shell.css':'axo-stream-shell.css','/stream-guide.js':'axo-stream-guide.js','/stream-guide.css':'axo-stream-guide.css','/stream-paths.js':'axo-stream-paths.js'});
 Object.assign(files,{'/trader-ui.js':'axo-trader-ui.js','/trader.css':'axo-trader.css'});
 Object.assign(files,{'/terminal.js':'axo-terminal.js','/terminal.css':'axo-terminal.css'});
 Object.assign(files,{'/sentinel.js':'axo-sentinel-ui.js','/sentinel-model.js':'axo-sentinel-model.cjs','/sentinel.css':'axo-sentinel.css','/sentinel-sw.js':'axo-sentinel-sw.js'});
 Object.assign(files,{'/markets.js':'axo-markets.js','/markets.css':'axo-markets.css','/positions-model.js':'axo-positions-model.cjs','/positions.js':'axo-positions-ui.js'});
 Object.assign(files,{'/for-you-model.js':'axo-for-you-model.cjs','/for-you.js':'axo-for-you.js','/for-you.css':'axo-for-you.css',
  '/report-landing.js':'axo-report-landing.js'});
 async function handle(req,res,u){
  if(req.method==='GET'&&/^\/type\/(?:geist|geist-mono|space-grotesk)-latin-wght-normal\.woff2$/.test(u.pathname)){
   const body=await fs.readFile(path.join(root,'outputs','assets',path.basename(u.pathname)));
   res.writeHead(200,{'content-type':'font/woff2','cache-control':'public, max-age=604800','content-length':body.length});
   res.end(body);return true;
  }
  if(req.method==='GET'&&files[u.pathname]){res.writeHead(200,{'content-type':u.pathname.endsWith('.css')?'text/css':'text/javascript','cache-control':'no-store'});res.end(await fs.readFile(path.join(root,'work',files[u.pathname])));return true;}
 if(telegram?.handle(req,res,u))return true;
 if(await tradingDesk?.handle(req,res,u))return true;
 if(await sentinel?.handle(req,res,u))return true;
 if(u.pathname==='/api/intelligence-quality'&&req.method==='GET'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({...await quality.snapshot(),database:store.status().state,evidenceQueue:evidence.status(),coordination:coordination?.status()||{configured:false,connected:false},capabilities:Registry.actions,streamSchema:Stream.version}));return true;}
 for(const api of [personal,evidence,inbox,community,communityLab,hatcheryHeat,accounting])if(await api.handle(req,res,u))return true;return false;}
 return {handle,personal,repository,evidence,inbox,community,communityLab,accounting,quality,cachedPetXP:hatcheryHeat.cachedPetXP,stop(){evidence.stop();clearInterval(retention);}};
}
