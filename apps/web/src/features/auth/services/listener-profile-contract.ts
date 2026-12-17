import { isRecord,isUuid } from "./listener-express-contract";

export interface ListenerProfile {
  userId:string;
  username:string;
  displayName:string|null;
  countryCode:string|null;
  biography:string|null;
  phoneE164:string;
  preferredLanguage:string;
  isPublic:boolean;
  hasAvatar:boolean;
}
export type ListenerProfilePatch=Pick<ListenerProfile,"username"|"displayName"|"countryCode"|"biography">;
export const MAX_AVATAR_BYTES=3*1024*1024;
export const AVATAR_MIME_TYPES=["image/jpeg","image/png","image/webp"] as const;
export function allowedAvatarMime(value:string){
  return (AVATAR_MIME_TYPES as readonly string[]).includes(value);
}
export function parseListenerProfile(value:unknown):ListenerProfile|null{
  if(!isRecord(value)||!isUuid(value.userId)||typeof value.username!=="string"||
    !/^[a-z0-9_.-]{3,50}$/.test(value.username)||
    !(value.displayName===null||typeof value.displayName==="string"&&value.displayName.length<=120)||
    !(value.countryCode===null||typeof value.countryCode==="string"&&/^[A-Z]{2}$/.test(value.countryCode))||
    !(value.biography===null||typeof value.biography==="string"&&value.biography.length<=500)||
    typeof value.phoneE164!=="string"||!/^\+[1-9][0-9]{1,14}$/.test(value.phoneE164)||
    typeof value.preferredLanguage!=="string"||typeof value.isPublic!=="boolean"||typeof value.hasAvatar!=="boolean")return null;
  return {userId:value.userId,username:value.username,displayName:value.displayName,countryCode:value.countryCode,
    biography:value.biography,phoneE164:value.phoneE164,preferredLanguage:value.preferredLanguage,
    isPublic:value.isPublic,hasAvatar:value.hasAvatar};
}
