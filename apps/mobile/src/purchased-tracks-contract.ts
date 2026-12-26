const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
export const purchaseIdValid=uuid;
export type PurchasedTrack={recordingId:string;title:string;trackNumber:number;durationSeconds:number|null};
export type PurchasedTracks={purchaseId:string;simulation:true;items:PurchasedTrack[]};
export function parsePurchasedTracks(value:unknown,expected:string):PurchasedTracks|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if(v.purchaseId!==expected||!uuid(v.purchaseId)||v.simulation!==true||!Array.isArray(v.items)||v.items.length<1||v.items.length>100)return null;
 const items:PurchasedTrack[]=[];
 for(const row of v.items){
  if(!row||typeof row!=="object"||!uuid(row.recordingId)||typeof row.title!=="string"||row.title.length<1||row.title.length>250||
   !Number.isInteger(row.trackNumber)||row.trackNumber<1||row.trackNumber>100||
   (row.durationSeconds!==null&&(!Number.isInteger(row.durationSeconds)||row.durationSeconds<1||row.durationSeconds>86400))||
   items.some(t=>t.recordingId===row.recordingId))return null;
  items.push({recordingId:row.recordingId,title:row.title,trackNumber:row.trackNumber,durationSeconds:row.durationSeconds});
 }
 return {purchaseId:expected,simulation:true,items};
}
