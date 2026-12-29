// Private per-player standings. Never copy rival keys into a player, a
// room message or a public row. Weekly state is replaced on the next duel.
import {randomBytes} from 'node:crypto';
import {day,formOf} from './axo-pet-battle.mjs';

const dailyLimit=3,shown=25,weekMs=7*86400000;
function monday(t){
 const date=new Date(t);
 return Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()-(date.getUTCDay()+6)%7);
}
function alias(){
 const prefix=['Reef','Tide','Coral','Moon','Rush','Fin','Wave','Deep','Orb','Kelp','Salt','Pearl','Ray','Surf','Cove','Bay'];
 const bytes=randomBytes(5);
 return prefix[bytes[0]%prefix.length]+' '+bytes.readUInt32BE(1).toString(36).padStart(6,'0').toUpperCase();
}
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const valid=s=>s&&integer(s.games)&&integer(s.wins)&&s.wins<=s.games&&integer(s.correct)&&s.correct<=3*s.games;
const empty=()=>({games:0,wins:0,correct:0});
function register(data,owner,pet,current){
 const records=data.rushRanks??={};
 if(Object.hasOwn(records,owner))return records[owner];
 const career=empty(),r=pet.rush;
 // Older versions kept aggregates only, with no dates or rival history.
 // A game may arrive during startup before prepareRushRanks has finished.
 if(valid(r)&&r.games){
  const included=current&&r.last===current.gameId;
  const prior={games:r.games-Number(!!included),wins:r.wins-(included&&current.won?1:0),
   correct:r.correct-(included?current.correct:0)};
  if(valid(prior))Object.assign(career,prior);
 }
 return records[owner]={alias:alias(),career,today:{day:'',rivals:[]}};
}

export async function prepareRushRanks(db){
 const needs=(d,owner)=>!Object.hasOwn(d.rushRanks||{},owner)&&valid(d.players[owner].rush)&&d.players[owner].rush.games>0;
 const prior=await db.read();
 if(!Object.keys(prior.players).some(k=>needs(prior,k)))return;
 await db.update(data=>{
  let changed=false;
  for(const [owner,pet] of Object.entries(data.players)){
   if(needs(data,owner)){register(data,owner,pet);changed=true;}
  }
  return changed;
 });
}

// This runs in the same store transaction as p.rush, after the room has
// validated both players. Standings never grant rewards or change XP.
export function recordRushRank(data,owner,opponent,pet,game){
 const {now,correct,gameId,won}=game;
 if(!owner||!opponent||owner===opponent||!gameId||!integer(correct)||correct>3||!integer(now)||typeof won!=='boolean')return false;
 const record=register(data,owner,pet,game),date=day(now),week=monday(now);
 if(record.last===gameId)return false;
 record.last=gameId;
 if(record.today.day!==date)record.today={day:date,rivals:[]};
 const rivals=record.today.rivals;
 if(rivals.length>=dailyLimit||rivals.includes(opponent))return false;
 rivals.push(opponent);
 if(record.week?.start!==week)record.week={...empty(),start:week};
 for(const score of [record.week,record.career]){
  score.games++;
  score.correct+=correct;
  if(won)score.wins++;
 }
 return true;
}

function order(a,b){
 return b.points-a.points||b.correct*a.games-a.correct*b.games||b.wins-a.wins;
}
function board(data,owner,week){
 const rows=[];
 let mine;
 for(const [wallet,record] of Object.entries(data.rushRanks||{})){
  const pet=data.players[wallet],s=week===null?record.career:record.week;
  if(!pet||!valid(s)||s.games===0||week!==null&&s.start!==week)continue;
  const {wins,games,correct}=s;
  const row={alias:record.alias,form:formOf(pet.gear),games,wins,correct,points:correct+wins};
  if(owner===wallet){mine=row;row.me=true;}
  rows.push(row);
 }
 rows.sort((a,b)=>order(a,b)||a.alias.localeCompare(b.alias,'en'));
 for(let i=0;i<rows.length;i++){
  rows[i].rank=i&&order(rows[i-1],rows[i])===0?rows[i-1].rank:i+1;
 }
 return {total:rows.length,rows:rows.slice(0,shown),mine:mine??null};
}

// Keep this response private and uncacheable. Even a public row contains
// an extra marker when viewed by the wallet which earned that rank.
export function rushRanks(data,owner,now){
 const week=monday(now),record=owner&&data.rushRanks?.[owner];
 const played=record?.today.day===day(now)?record.today.rivals.length:0;
 return {now,weekStart:week,weekEnd:week+weekMs,dailyLimit,played:owner?played:null,
  weekly:board(data,owner,week),career:board(data,owner,null)};
}
