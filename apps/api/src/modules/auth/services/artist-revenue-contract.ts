export type RevenueStatus="PENDING"|"AVAILABLE"|"REVERSED";
export type RevenueItem={id:string;title:string;releaseType:"SINGLE"|"EP"|"ALBUM";gross:number;fee:number;tax:number;commission:number;artistNet:number;status:RevenueStatus;confirmedAt:string};
export type RevenueSnapshot={currency:"XAF";pending:string;available:string;reversed:string;threshold:5000;thresholdReached:boolean;payoutEnabled:false;items:RevenueItem[];nextCursor:string|null};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const total=(v:unknown):v is string=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v);
const money=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=1_000_000;
const date=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString()===v;
export function parseRevenueRequest(v:unknown):{before:string|null}|null{
 return record(v)&&Object.keys(v).length===1&&Object.hasOwn(v,"before")&&(v.before===null||uuid(v.before))?{before:v.before}:null;
}
export function parseRevenueSnapshot(v:unknown):RevenueSnapshot|null{
 if(!record(v)||v.currency!=="XAF"||v.threshold!==5000||v.payoutEnabled!==false||
 !total(v.pending)||!total(v.available)||!total(v.reversed)||
 v.thresholdReached!==(BigInt(v.available)>=BigInt(5000))||!Array.isArray(v.items)||v.items.length>30||
 (v.nextCursor!==null&&!uuid(v.nextCursor)))return null;
 const items:RevenueItem[]=[],seen=new Set<string>();
 const visible={PENDING:BigInt(0),AVAILABLE:BigInt(0),REVERSED:BigInt(0)};
 for(const row of v.items){
  if(!record(row)||!uuid(row.id)||seen.has(row.id)||typeof row.title!=="string"||!row.title.trim()||Array.from(row.title).length>250||
   /[\u0000-\u001f\u007f-\u009f]/.test(row.title)||
   (row.releaseType!=="SINGLE"&&row.releaseType!=="EP"&&row.releaseType!=="ALBUM")||
   !money(row.gross)||row.gross<1||!money(row.fee)||!money(row.tax)||!money(row.commission)||!money(row.artistNet)||
   row.fee+row.tax>row.gross||row.commission!==Math.floor((row.gross-row.fee-row.tax)/5)||
   row.artistNet!==row.gross-row.fee-row.tax-row.commission||
   (row.status!=="PENDING"&&row.status!=="AVAILABLE"&&row.status!=="REVERSED")||!date(row.confirmedAt))return null;
  seen.add(row.id);visible[row.status]+=BigInt(row.artistNet);
  items.push({id:row.id,title:row.title,releaseType:row.releaseType,gross:row.gross,fee:row.fee,tax:row.tax,
   commission:row.commission,artistNet:row.artistNet,status:row.status,confirmedAt:row.confirmedAt});
 }
 if(visible.PENDING>BigInt(v.pending)||visible.AVAILABLE>BigInt(v.available)||visible.REVERSED>BigInt(v.reversed))return null;
 if(v.nextCursor!==null&&(items.length!==30||items[29]?.id!==v.nextCursor))return null;
 // This is an accounting snapshot, never a spendable balance or payment instruction.
 return {currency:"XAF",pending:v.pending,available:v.available,reversed:v.reversed,threshold:5000,
  thresholdReached:BigInt(v.available)>=BigInt(5000),payoutEnabled:false,items,nextCursor:v.nextCursor};
}
