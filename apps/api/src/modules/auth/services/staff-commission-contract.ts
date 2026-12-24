const obj=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:string[])=>Object.keys(v).length===names.length&&names.every(k=>Object.hasOwn(v,k));
export const validPolicyValues=(p:unknown,t:unknown):boolean=>typeof p==="number"&&Number.isInteger(p)&&p>=0&&p<=99&&typeof t==="number"&&Number.isInteger(t)&&t>=5000&&t<=1000000;
export type PolicyAction={action:"READ"}|{action:"SAVE";expectedVersion:number;platformPercent:number;withdrawalThreshold:number;confirmed:true};
const version=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=2147483647;
export function parsePolicyAction(v:unknown):PolicyAction|null{
 if(!obj(v))return null;
 if(v.action==="READ"&&keys(v,["action"]))return{action:"READ"};
 if(v.action==="SAVE"&&keys(v,["action","expectedVersion","platformPercent","withdrawalThreshold","confirmed"])&&v.confirmed===true&&version(v.expectedVersion)&&validPolicyValues(v.platformPercent,v.withdrawalThreshold))
 return{action:"SAVE",expectedVersion:v.expectedVersion,platformPercent:v.platformPercent as number,withdrawalThreshold:v.withdrawalThreshold as number,confirmed:true};
 return null;
}
export type PolicyVersion={version:number;platformPercent:number;artistPercent:number;withdrawalThreshold:number;recordedAt:string;recordedBy:string};
export type CommissionPolicy={currency:"XAF";mode:"LOCAL_PLANNING";paymentEnabled:false;payoutEnabled:false;history:PolicyVersion[]};
export function parseCommissionPolicy(v:unknown):CommissionPolicy|null{
 if(!obj(v)||v.currency!=="XAF"||v.mode!=="LOCAL_PLANNING"||v.paymentEnabled!==false||v.payoutEnabled!==false||!Array.isArray(v.history)||!v.history.length||v.history.length>20)return null;
 const history:PolicyVersion[]=[];
 for(const x of v.history){
  if(!obj(x)||!version(x.version)||!validPolicyValues(x.platformPercent,x.withdrawalThreshold)||x.artistPercent!==100-(x.platformPercent as number)||
   typeof x.recordedAt!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x.recordedAt)||!Number.isFinite(Date.parse(x.recordedAt))||
   typeof x.recordedBy!=="string"||!(/^[A-Za-z0-9_.-]{3,50}$/.test(x.recordedBy)||x.recordedBy==="Initialisation"))return null;
  if(history.length&&history[history.length-1]!.version!==x.version+1)return null;
  history.push({version:x.version,platformPercent:x.platformPercent as number,artistPercent:x.artistPercent as number,withdrawalThreshold:x.withdrawalThreshold as number,recordedAt:x.recordedAt,recordedBy:x.recordedBy});
 }
 if(history.length<20&&history[history.length-1]!.version!==1)return null;
 return{currency:"XAF",mode:"LOCAL_PLANNING",paymentEnabled:false,payoutEnabled:false,history};
}
export function confirmsSave(policy:CommissionPolicy,action:PolicyAction):boolean{
 if(action.action==="READ")return true;
 const v=policy.history[0];
 return !!v&&(v.version===action.expectedVersion||v.version===action.expectedVersion+1)&&v.platformPercent===action.platformPercent&&v.withdrawalThreshold===action.withdrawalThreshold;
}
