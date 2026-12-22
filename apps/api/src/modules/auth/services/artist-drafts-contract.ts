export type ArtistDraftRequest = { action: "LIST" } | { action: "CREATE"; title: string } | { action: "DISCARD"; draftId: string };
export type ArtistDraft = { id: string; title: string; createdAt: string };
export type ArtistDraftResult<T extends ArtistDraftRequest> = T extends { action: "LIST" } ? { items: ArtistDraft[] } : { id: string };
const record = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x);
const exact = (x: Record<string, unknown>, ...keys: string[]) => Object.keys(x).length === keys.length && keys.every(key => Object.hasOwn(x,key));

function titleOf(value: unknown) {
  if (typeof value !== "string" || value.length > 400) return null;
  const title = value.trim(), symbols = [...title];
  if (symbols.length < 2 || symbols.length > 160 || /[\x00-\x1f\x7f-\x9f]/.test(title)
    || symbols.some(char => char.length === 1 && /[\ud800-\udfff]/.test(char))) return null;
  return title;
}

export function parseDraftRequest(input: unknown): ArtistDraftRequest | null {
  if (!record(input)) return null;
  if (input.action === "LIST" && exact(input,"action")) return { action: "LIST" };
  if (input.action === "CREATE" && exact(input,"action","title")) {
    const title=titleOf(input.title);
    return title ? {action:"CREATE",title} : null;
  }
  if (input.action === "DISCARD" && exact(input,"action","draftId") && uuid(input.draftId)) {
    return {action:"DISCARD",draftId:input.draftId.toLowerCase()};
  }
  return null;
}

export function parseDraftResponse<T extends ArtistDraftRequest>(request:T,value: unknown): ArtistDraftResult<T> | null;
export function parseDraftResponse(request:ArtistDraftRequest,value:unknown): {items:ArtistDraft[]} | {id:string} | null {
  if (!record(value)) return null;
  if (request.action !== "LIST") {
    if (!uuid(value.id) || (request.action === "DISCARD" && request.draftId.toLowerCase() !== value.id.toLowerCase())) return null;
    return { id:value.id };
  }
  if (!Array.isArray(value.items) || value.items.length > 30) return null;
  const items:ArtistDraft[]=[], seen=new Set<string>();
  for (const item of value.items) {
    if (!record(item) || !uuid(item.id) || seen.has(item.id.toLowerCase()) ||
        typeof item.title !== "string" || titleOf(item.title) !== item.title ||
        typeof item.createdAt !== "string" || item.createdAt.length > 40 || !Number.isFinite(Date.parse(item.createdAt))) return null;
    seen.add(item.id.toLowerCase());items.push({id:item.id,title:item.title,createdAt:item.createdAt});
  }
  return {items};
}
