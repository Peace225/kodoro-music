export type Currency="XAF"|"XOF";
export type PayRequest={action:"READ"}|{action:"QUOTE";currency:Currency;amount:number};
type Totals={purchases:string;gross:string;commission:string;net:string};
type Line=Totals&{title:string;releaseType:"SINGLE"|"EP"|"ALBUM"};
export type Quote={currency:Currency;amount:number;threshold:5000;eligible:boolean;reason:"CURRENCY_NOT_AVAILABLE"|"BELOW_MINIMUM"|"INSUFFICIENT_SIMULATION"|"ELIGIBLE_SIMULATION";simulatedDebit:0;realDebit:0;providerFee:null;transferEnabled:false};
export type PaySnapshot={simulation:true;paymentEnabled:false;payoutEnabled:false;threshold:5000;illustrativeCommissionPercent:20;xaf:Totals&{items:Line[]};xof:Totals&{enabled:false};quote:Quote|null};
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,...keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const total=(v:unknown):v is string=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v);
const amount=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=1&&v<=1_000_000;
const currency=(v:unknown):v is Currency=>v==="XAF"||v==="XOF";
const title=(v:unknown):v is string=>typeof v==="string"&&v.trim().length>0&&[...v].length<=250&&!/[\x00-\x1f\x7f-\x9f]/.test(v);
export function parsePayRequest(v:unknown):PayRequest|null{
 if(!obj(v))return null;
 if(v.action==="READ"&&exact(v,"action"))return{action:"READ"};
 if(v.action==="QUOTE"&&exact(v,"action","currency","amount")&&currency(v.currency)&&amount(v.amount))return{action:"QUOTE",currency:v.currency,amount:v.amount};
 return null;
}
const keys=["purchases","gross","commission","net"] as const;
function totals(v:unknown):Totals|null{
 if(!obj(v))return null;
 const a=v as Record<string,unknown>;
 if(!keys.every(k=>total(a[k])))return null;
 const t={purchases:a.purchases as string,gross:a.gross as string,commission:a.commission as string,net:a.net as string};
 const p=BigInt(t.purchases),g=BigInt(t.gross),m=BigInt(t.commission);
 if(g<p*500n||g>p*2000n||g%500n!==0n||m!==g/5n||BigInt(t.net)!==g-m)return null;
 return t;
}
export function parsePaySnapshot(req:PayRequest,v:unknown):PaySnapshot|null{
 if(!obj(v)||v.simulation!==true||v.paymentEnabled!==false||v.payoutEnabled!==false||v.threshold!==5000||v.illustrativeCommissionPercent!==20||!obj(v.xaf)||!obj(v.xof)||!Array.isArray(v.xaf.items)||v.xaf.items.length>30||v.xof.enabled!==false)return null;
 const x=totals(v.xaf),o=totals(v.xof);if(!x||!o||keys.some(k=>o[k]!=="0"))return null;
 const items:Line[]=[],seen=new Set<string>(),sum=[0n,0n,0n,0n];
 for(const row of v.xaf.items){
  if(!obj(row)||!title(row.title)||!["SINGLE","EP","ALBUM"].includes(String(row.releaseType)))return null;
  const t=totals(row),key=JSON.stringify([row.title,row.releaseType]);if(!t||t.purchases==="0"||seen.has(key))return null;
  seen.add(key);keys.forEach((k,i)=>{sum[i]=(sum[i]??0n)+BigInt(t[k]);});
  items.push({...t,title:row.title,releaseType:row.releaseType as Line["releaseType"]});
 }
 if(keys.some((k,i)=>(sum[i]??0n)>BigInt(x[k])||(items.length<30&&sum[i]!==BigInt(x[k]))))return null;
 let quote:Quote|null=null;
 if(req.action==="READ"){if(v.quote!==null)return null;}
 else{
  const q=v.quote,reason=req.currency==="XOF"?"CURRENCY_NOT_AVAILABLE":req.amount<5000?"BELOW_MINIMUM":BigInt(req.amount)>BigInt(x.net)?"INSUFFICIENT_SIMULATION":"ELIGIBLE_SIMULATION";
  if(!obj(q)||q.currency!==req.currency||q.amount!==req.amount||q.threshold!==5000||q.eligible!==(reason==="ELIGIBLE_SIMULATION")||q.reason!==reason||q.simulatedDebit!==0||q.realDebit!==0||q.providerFee!==null||q.transferEnabled!==false)return null;
  quote={currency:req.currency,amount:req.amount,threshold:5000,eligible:reason==="ELIGIBLE_SIMULATION",reason,simulatedDebit:0,realDebit:0,providerFee:null,transferEnabled:false};
 }
 return{simulation:true,paymentEnabled:false,payoutEnabled:false,threshold:5000,illustrativeCommissionPercent:20,xaf:{...x,items},xof:{...o,enabled:false},quote};
}
