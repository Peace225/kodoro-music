export const previewId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
export type PreviewAction={action:"READ"|"DISABLE";publicationId:string}|{action:"ENABLE";publicationId:string;rightsAttested:true;rightsReference:string};
export type PreviewStatus={publicationId:string;enabled:boolean;totalTracks:number;readyTracks:number};
export function parsePreviewAction(v:unknown):PreviewAction|null{
 if(!v||typeof v!=="object"||Array.isArray(v))return null;
 const x=v as Record<string,unknown>,n=Object.keys(x).length;
 if(!previewId(x.publicationId))return null;
 if((x.action==="READ"||x.action==="DISABLE")&&n===2)return {action:x.action,publicationId:x.publicationId};
 if(x.action==="ENABLE"&&n===4&&x.rightsAttested===true&&typeof x.rightsReference==="string"&&x.rightsReference.trim().length>=3&&x.rightsReference.trim().length<=160&&!/[\x00-\x1f\x7f]/.test(x.rightsReference))return {action:"ENABLE",publicationId:x.publicationId,rightsAttested:true,rightsReference:x.rightsReference.trim()};
 return null;
}
export function parsePreviewStatus(v:unknown,input:PreviewAction):PreviewStatus|null{
 if(!v||typeof v!=="object"||Array.isArray(v))return null;
 const x=v as Record<string,unknown>;
 if(x.publicationId!==input.publicationId||typeof x.enabled!=="boolean"||typeof x.totalTracks!=="number"||!Number.isInteger(x.totalTracks)||x.totalTracks<1||x.totalTracks>30||
 typeof x.readyTracks!=="number"||!Number.isInteger(x.readyTracks)||x.readyTracks<0||x.readyTracks>x.totalTracks||(!x.enabled&&x.readyTracks!==0)||
 (input.action==="ENABLE"&&!x.enabled)||(input.action==="DISABLE"&&x.enabled))return null;
 return {publicationId:input.publicationId,enabled:x.enabled,totalTracks:x.totalTracks,readyTracks:x.readyTracks};
}
