const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,...keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const cartId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
export const cartAmount=(v:unknown):v is 500|1000|2000=>v===500||v===1000||v===2000;
export const CART_MAX=10;
export type CartLine={releaseId:string;expectedAmount:500|1000|2000};
export type CartRequest={items:CartLine[];expectedTotal:number;confirm:"PANIER-SIMULE"};
export type CartReceipt={items:Array<{releaseId:string;purchaseId:string;amount:500|1000|2000}>;total:number;currency:"XAF";chargedAmount:0;simulation:true};
export function parseCartRequest(v:unknown):CartRequest|null{
 if(!record(v)||!exact(v,"items","expectedTotal","confirm")||!Array.isArray(v.items)||v.items.length===0||v.items.length>CART_MAX||v.confirm!=="PANIER-SIMULE")return null;
 const items:CartLine[]=[];const ids=new Set<string>();
 for(const item of v.items){
  if(!record(item)||!exact(item,"releaseId","expectedAmount")||!cartId(item.releaseId)||!cartAmount(item.expectedAmount)||ids.has(item.releaseId))return null;
  ids.add(item.releaseId);items.push({releaseId:item.releaseId,expectedAmount:item.expectedAmount});
 }
 const expectedTotal=items.reduce((sum,item)=>sum+item.expectedAmount,0);
 return v.expectedTotal===expectedTotal?{items:items.sort((a,b)=>a.releaseId<b.releaseId?-1:1),expectedTotal,confirm:"PANIER-SIMULE"}:null;
}
export function parseCartReceipt(v:unknown,input:CartRequest):CartReceipt|null{
 if(!record(v)||!exact(v,"items","total","currency","chargedAmount","simulation")||!Array.isArray(v.items)||v.items.length!==input.items.length||
   v.total!==input.expectedTotal||v.currency!=="XAF"||v.chargedAmount!==0||v.simulation!==true)return null;
 const expected=new Map(input.items.map(i=>[i.releaseId,i.expectedAmount])),seen=new Set<string>(),purchases=new Set<string>();
 const items:CartReceipt["items"]=[];
 for(const item of v.items){
  if(!record(item)||!exact(item,"releaseId","purchaseId","amount")||!cartId(item.releaseId)||!cartId(item.purchaseId)||!cartAmount(item.amount)||expected.get(item.releaseId)!==item.amount||seen.has(item.releaseId)||purchases.has(item.purchaseId))return null;
  seen.add(item.releaseId);purchases.add(item.purchaseId);items.push({releaseId:item.releaseId,purchaseId:item.purchaseId,amount:item.amount});
 }
 return {items,total:input.expectedTotal,currency:"XAF",chargedAmount:0,simulation:true};
}
