export const MAX_AUDIO_BYTES = 24 * 1024 * 1024;
export const MIN_AUDIO_BYTES = 256;
export type ArtistAudioRequest =
  | { action: "READ" | "REMOVE"; draftId: string }
  | { action: "ATTACH"; draftId: string; rights: "1" };
export type AudioVerdict = "TECHNICAL_PASSED" | "TECHNICAL_FAILED" | "CORRECTION_REQUIRED" | "MANUAL_REVIEW";
export type AudioAnalysis = {
  verdict: AudioVerdict;
  analyzedAt: string;
  issues: { code: string; severity: "INFO" | "WARNING" | "CORRECTION" | "BLOCKING" }[];
};
export type DraftAudio = { format: "WAV" | "FLAC" | "MP3"; sizeBytes: number; uploadedAt: string; rightsAttestedAt: string; analysis?: AudioAnalysis | null; previewAvailable?: boolean };
export type DraftAudioSnapshot = { draftId: string; audio: DraftAudio | null };
const record = (x:unknown): x is Record<string,unknown> => typeof x==="object" && x!==null && !Array.isArray(x);
const uuid = (x:unknown): x is string => typeof x==="string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x);
const exact = (x:Record<string,unknown>,...keys:string[]) => Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const date = (x:unknown):x is string => typeof x==="string"&&x.length<=40&&Number.isFinite(Date.parse(x));

export function parseArtistAudioRequest(x:unknown): ArtistAudioRequest | null {
  if (!record(x) || !uuid(x.draftId)) return null;
  const draftId=x.draftId.toLowerCase();
  if ((x.action==="READ" || x.action==="REMOVE") && exact(x,"action","draftId")) return {action:x.action,draftId};
  if (x.action==="ATTACH" && x.rights==="1" && exact(x,"action","draftId","rights")) return {action:"ATTACH",draftId,rights:"1"};
  return null;
}

export function parseArtistAudioResponse(input:ArtistAudioRequest,value:unknown): DraftAudioSnapshot|null {
  if (!record(value)||!uuid(value.draftId)||value.draftId.toLowerCase()!==input.draftId.toLowerCase()) return null;
  const draftId=value.draftId;
  const audio=value.audio;
  if (audio===null) return input.action==="ATTACH"?null:{draftId,audio:null};
  if (!record(audio)||input.action==="REMOVE"||!date(audio.uploadedAt)||!date(audio.rightsAttestedAt)
      ||(audio.format!=="WAV"&&audio.format!=="FLAC"&&audio.format!=="MP3")
      ||typeof audio.sizeBytes!=="number"||!Number.isSafeInteger(audio.sizeBytes)
      ||audio.sizeBytes<MIN_AUDIO_BYTES||audio.sizeBytes>MAX_AUDIO_BYTES) return null;
  let analysis: AudioAnalysis | null | undefined;
  if (audio.analysis === null) analysis = null;
  else if (audio.analysis !== undefined) {
    const value=audio.analysis;
    if (!record(value)||!date(value.analyzedAt)||!Array.isArray(value.issues)||value.issues.length>24
        ||(value.verdict!=="TECHNICAL_PASSED"&&value.verdict!=="TECHNICAL_FAILED"&&value.verdict!=="CORRECTION_REQUIRED"&&value.verdict!=="MANUAL_REVIEW")) return null;
    const issues: AudioAnalysis["issues"] = [];
    for (const issue of value.issues) {
      if (!record(issue)||typeof issue.code!=="string"||!/^[A-Z][A-Z0-9_]{0,63}$/.test(issue.code)
          ||(issue.severity!=="INFO"&&issue.severity!=="WARNING"&&issue.severity!=="CORRECTION"&&issue.severity!=="BLOCKING")) return null;
      issues.push({code:issue.code,severity:issue.severity});
    }
    analysis={verdict:value.verdict,analyzedAt:value.analyzedAt,issues};
  }
  const previewAvailable=audio.previewAvailable;
  if (previewAvailable!==undefined&&typeof previewAvailable!=="boolean")return null;
  if (previewAvailable===true&&analysis?.verdict!=="TECHNICAL_PASSED")return null;
  return {draftId,audio:{format:audio.format,sizeBytes:audio.sizeBytes,uploadedAt:audio.uploadedAt,rightsAttestedAt:audio.rightsAttestedAt,...(analysis===undefined?{}:{analysis}),...(previewAvailable===undefined?{}:{previewAvailable})}};
}
