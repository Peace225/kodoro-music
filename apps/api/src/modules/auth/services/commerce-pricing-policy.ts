// Draft policy for RCA. No payment, balance credit or withdrawal is triggered here.
export const PRICING_XAF = Object.freeze({ SINGLE:500, EP:1000, ALBUM:2000 } as const);
export type ReleaseKind = keyof typeof PRICING_XAF;
export const PAYOUT_MIN_XAF = 5000;
export const isReleaseKind=(v:unknown):v is ReleaseKind=>v==="SINGLE"||v==="EP"||v==="ALBUM";
const money=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;

export function estimateSale(kind:ReleaseKind,fee:number,tax:number){
 if(!isReleaseKind(kind)||!money(fee)||!money(tax))return null;
 const gross=PRICING_XAF[kind];
 if(fee>gross||tax>gross-fee)return null;
 const net=gross-fee-tax,platform=Math.floor(net/5);
 return {currency:"XAF" as const,gross,fee,tax,net,platform,artist:net-platform};
}
export function canRequestPayout(balance:unknown,amount:unknown):boolean{
 return money(balance)&&money(amount)&&amount>=PAYOUT_MIN_XAF&&amount<=balance;
}
