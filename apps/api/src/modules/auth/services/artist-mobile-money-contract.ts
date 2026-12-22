export type MobileMoneyAction =
 {action:"READ"} |
 {action:"SAVE";provider:"ORANGE_MONEY_RCA";phoneE164:string;ownerAttested:true;expectedVersion:string|null} |
 {action:"REMOVE";expectedVersion:string};
export type MobileMoneySnapshot = {
 status:"NONE"|"UNVERIFIED";version:string|null;provider:"ORANGE_MONEY_RCA"|null;maskedPhone:string|null;
 currency:"XAF";verificationEnabled:false;payoutEnabled:false;
};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,...list:string[])=>Object.keys(v).length===list.length&&list.every(k=>Object.hasOwn(v,k));
export const validRcaPhone=(v:unknown):v is string=>typeof v==="string"&&/^\+236[0-9]{8}$/.test(v);
export function parseMobileMoneyAction(v:unknown):MobileMoneyAction|null{
 if(!rec(v))return null;
 if(v.action==="READ"&&keys(v,"action"))return {action:"READ"};
 if(v.action==="SAVE"&&keys(v,"action","provider","phoneE164","ownerAttested","expectedVersion")&&
    v.provider==="ORANGE_MONEY_RCA"&&validRcaPhone(v.phoneE164)&&v.ownerAttested===true&&
    (v.expectedVersion===null||uuid(v.expectedVersion)))
  return {action:"SAVE",provider:v.provider,phoneE164:v.phoneE164,ownerAttested:true,expectedVersion:v.expectedVersion};
 if(v.action==="REMOVE"&&keys(v,"action","expectedVersion")&&uuid(v.expectedVersion))
  return {action:"REMOVE",expectedVersion:v.expectedVersion};
 return null;
}
export function parseMobileMoneySnapshot(v:unknown):MobileMoneySnapshot|null{
 if(!rec(v)||v.currency!=="XAF"||v.verificationEnabled!==false||v.payoutEnabled!==false)return null;
 const base={currency:"XAF" as const,verificationEnabled:false as const,payoutEnabled:false as const};
 if(v.status==="NONE"&&v.version===null&&v.provider===null&&v.maskedPhone===null)
  return {...base,status:"NONE",version:null,provider:null,maskedPhone:null};
 if(v.status==="UNVERIFIED"&&uuid(v.version)&&v.provider==="ORANGE_MONEY_RCA"&&
    typeof v.maskedPhone==="string"&&/^\+236\*{4}[0-9]{4}$/.test(v.maskedPhone))
  return {...base,status:"UNVERIFIED",version:v.version,provider:v.provider,maskedPhone:v.maskedPhone};
 return null;
}
export function matchesMobileMoneyAction(v:MobileMoneySnapshot,action:MobileMoneyAction){
 return action.action==="READ"||(action.action==="REMOVE"?v.status==="NONE":
  v.status==="UNVERIFIED"&&v.maskedPhone==="+236****"+action.phoneE164.slice(-4));
}
