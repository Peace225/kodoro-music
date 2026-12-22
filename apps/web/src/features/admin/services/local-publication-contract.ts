const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,...k:string[])=>Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const hash=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);
const text=(v:unknown,min:number,max:number):v is string=>typeof v==="string"&&[...v].length>=min&&[...v].length<=max&&!/[\u0000-\u001f\u007f-\u009f]/.test(v);
type SourceKind="ARTIST_RELEASE"|"OFFICIAL_TRACK";
const kind=(v:unknown):v is SourceKind=>v==="ARTIST_RELEASE"||v==="OFFICIAL_TRACK";
export type LocalPublicationAction={action:"LIST";query:string;offset:number}|{action:"PUBLISH_LOCAL";sourceKind:SourceKind;sourceId:string;revision:string;sourceHash:string;confirm:"PUBLIER-LOCAL"}|{action:"WITHDRAW";publicationId:string};
export function parseLocalPublicationAction(v:unknown):LocalPublicationAction|null{
 if(!rec(v))return null;
 if(v.action==="LIST"&&exact(v,"action","query","offset")&&text(v.query,0,80)&&typeof v.offset==="number"&&Number.isInteger(v.offset)&&v.offset>=0&&v.offset<=10000)return {action:v.action,query:v.query.trim(),offset:v.offset};
 if(v.action==="PUBLISH_LOCAL"&&exact(v,"action","sourceKind","sourceId","revision","sourceHash","confirm")&&kind(v.sourceKind)&&id(v.sourceId)&&id(v.revision)&&hash(v.sourceHash)&&v.confirm==="PUBLIER-LOCAL")return {action:v.action,sourceKind:v.sourceKind,sourceId:v.sourceId,revision:v.revision,sourceHash:v.sourceHash,confirm:v.confirm};
 if(v.action==="WITHDRAW"&&exact(v,"action","publicationId")&&id(v.publicationId))return {action:v.action,publicationId:v.publicationId};
 return null;
}
export type LocalPublicationItem={sourceKind:SourceKind;sourceId:string;title:string;artist:string|null;publisher:string|null;revision:string|null;sourceHash:string|null;publicationId:string|null;releaseId:string|null;status:"READY"|"ACTIVE"|"STALE"};
export type LocalPublicationPage={kind:"LIST";items:LocalPublicationItem[];offset:number;hasMore:boolean;localOnly:true;playbackEnabled:false;paymentEnabled:false};
export function parseLocalPublicationResponse(a:LocalPublicationAction,v:unknown):LocalPublicationPage|{action:string;publicationId:string;done:true;localOnly:true}|null{
 if(!rec(v)||v.localOnly!==true)return null;
 if(a.action!=="LIST")return v.action===a.action&&id(v.publicationId)&&v.done===true&&(a.action!=="WITHDRAW"||v.publicationId===a.publicationId)?{action:a.action,publicationId:v.publicationId,done:true,localOnly:true}:null;
 if(v.kind!=="LIST"||v.offset!==a.offset||typeof v.hasMore!=="boolean"||v.playbackEnabled!==false||v.paymentEnabled!==false||!Array.isArray(v.items)||v.items.length>50)return null;
 const items:LocalPublicationItem[]=[];
 for(const i of v.items){
  if(!rec(i)||!kind(i.sourceKind)||!id(i.sourceId)||items.some(t=>t.sourceKind===i.sourceKind&&t.sourceId===i.sourceId)||!text(i.title,2,250)||
   !(i.artist===null||text(i.artist,2,160))||!(i.publisher===null||text(i.publisher,2,160))||!(i.revision===null||id(i.revision))||!(i.sourceHash===null||hash(i.sourceHash))||
   !(i.publicationId===null||id(i.publicationId))||!(i.releaseId===null||id(i.releaseId))||(i.status!=="READY"&&i.status!=="ACTIVE"&&i.status!=="STALE"))return null;
  if(i.status!=="STALE"&&(!i.artist||!i.publisher||!i.revision||!i.sourceHash))return null;
  if(i.status==="READY"?(i.publicationId!==null||i.releaseId!==null):(!i.publicationId||!i.releaseId))return null;
  items.push({sourceKind:i.sourceKind,sourceId:i.sourceId,title:i.title,artist:i.artist,publisher:i.publisher,revision:i.revision,sourceHash:i.sourceHash,publicationId:i.publicationId,releaseId:i.releaseId,status:i.status});
 }
 return {kind:"LIST",items,offset:a.offset,hasMore:v.hasMore,localOnly:true,playbackEnabled:false,paymentEnabled:false};
}
