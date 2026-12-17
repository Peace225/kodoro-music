import { isRecord,parseChallenge,type ExpressOtpChallenge } from "./listener-express-contract";
export const LISTENER_LANGUAGES=[
  {value:"fr",label:"Français"},
  {value:"en",label:"English"},
  {value:"sg",label:"Sängö"}
] as const;
export type ListenerLanguage=(typeof LISTENER_LANGUAGES)[number]["value"];
export type DeletionChallenge=ExpressOtpChallenge;
export type DeletionResult={deleted:true;avatarCleanupPending:boolean};
export type LanguageResult={preferredLanguage:ListenerLanguage};
export type RevokeOthersResult={revoked:number};

export function isListenerLanguage(value:unknown):value is ListenerLanguage{
  return LISTENER_LANGUAGES.some(language=>language.value===value);
}
export function isDeletionChallengeId(value:unknown):value is string{
  return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function parseLanguageResult(value:unknown):LanguageResult|null{
  return isRecord(value)&&isListenerLanguage(value.preferredLanguage)?{preferredLanguage:value.preferredLanguage}:null;
}
export function parseRevokeOthersResult(value:unknown):RevokeOthersResult|null{
  return isRecord(value)&&typeof value.revoked==="number"&&Number.isSafeInteger(value.revoked)&&value.revoked>=0
    ?{revoked:value.revoked}:null;
}
export function parseDeletionChallenge(value:unknown):DeletionChallenge|null{
  const parsed=parseChallenge(value);
  return parsed&&isDeletionChallengeId(parsed.challengeId)?parsed:null;
}
export function parseDeletionResult(value:unknown):DeletionResult|null{
  return isRecord(value)&&value.deleted===true&&typeof value.avatarCleanupPending==="boolean"
    ?{deleted:true,avatarCleanupPending:value.avatarCleanupPending}:null;
}
