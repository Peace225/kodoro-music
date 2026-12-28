const AUDIO=["artistFiles","officialFiles","pending","stale","passed","review","duplicateGroups","duplicateFiles"] as const;
const FRAUD=["simulations","chargedRows","invalidAmountRows","offerMismatchRows","receiptLinkedRows","revokedRights"] as const;
type Counts<K extends string>=Record<K,string>;
export type IntelligenceSnapshot={
 mode:"RULES_ONLY";audio:Counts<typeof AUDIO[number]>;fraud:Counts<typeof FRAUD[number]>;
 checkedAt:string;audioModelEnabled:false;fraudModelEnabled:false;paymentEnabled:false;payoutEnabled:false;automaticSanctions:false;
};
const obj=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const count=(v:unknown):v is string=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v)&&BigInt(v)<=9223372036854775807n;
function counts<K extends string>(v:unknown,keys:readonly K[]):Counts<K>|null{
 if(!obj(v))return null;
 const result={} as Counts<K>;
 for(const k of keys){const n=v[k];if(!count(n))return null;result[k]=n;}
 return result;
}
export const intelligenceRead=(v:unknown):v is {action:"READ"}=>obj(v)&&Object.keys(v).length===1&&v.action==="READ";
export function parseIntelligenceSnapshot(v:unknown):IntelligenceSnapshot|null{
 if(!obj(v)||v.mode!=="RULES_ONLY"||v.audioModelEnabled!==false||v.fraudModelEnabled!==false||v.paymentEnabled!==false||v.payoutEnabled!==false||v.automaticSanctions!==false||
  typeof v.checkedAt!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T/.test(v.checkedAt)||v.checkedAt.length>40||!Number.isFinite(Date.parse(v.checkedAt)))return null;
 const audio=counts(v.audio,AUDIO),fraud=counts(v.fraud,FRAUD);
 if(!audio||!fraud)return null;
 const total=BigInt(audio.artistFiles)+BigInt(audio.officialFiles);
 if(BigInt(audio.pending)+BigInt(audio.passed)+BigInt(audio.review)!==total||
  BigInt(audio.stale)>BigInt(audio.pending)||BigInt(audio.duplicateFiles)>total||
  BigInt(audio.duplicateGroups)*2n>BigInt(audio.duplicateFiles)||
  (audio.duplicateGroups==="0")!==(audio.duplicateFiles==="0"))return null;
 if(FRAUD.some(k=>BigInt(fraud[k])>BigInt(fraud.simulations)))return null;
 return {mode:"RULES_ONLY",audio,fraud,checkedAt:v.checkedAt,audioModelEnabled:false,fraudModelEnabled:false,paymentEnabled:false,payoutEnabled:false,automaticSanctions:false};
}
