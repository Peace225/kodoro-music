const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const kinds = ["SINGLE", "EP", "ALBUM"] as const;
type ReleaseType = typeof kinds[number];
export type Purchase = { id: string; title: string; releaseType: ReleaseType; acquiredAt: string; simulation:boolean; simulatedAmount:500|1000|2000|null };
export type PurchasesPage = { items: Purchase[]; nextCursor: string | null; playbackEnabled: false };
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const uuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const date = (v: unknown): v is string => typeof v === "string" && ISO.test(v) &&
  !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;
export function parsePurchasesRequest(v: unknown): { before: string | null } | null {
  if (!record(v) || Object.keys(v).length !== 1 || !Object.prototype.hasOwnProperty.call(v, "before")) return null;
  return v.before === null || uuid(v.before) ? { before: v.before } : null;
}
export function parsePurchasesPage(v: unknown): PurchasesPage | null {
  if (!record(v) || v.playbackEnabled !== false || !Array.isArray(v.items) || v.items.length > 30 ||
      (v.nextCursor !== null && !uuid(v.nextCursor))) return null;
  const items: Purchase[] = [];
  const seen = new Set<string>();
  for (const item of v.items) {
    if (!record(item) || !uuid(item.id) || seen.has(item.id) || typeof item.title !== "string" ||
        !item.title.trim() || Array.from(item.title).length > 250 || /[\u0000-\u001f\u007f-\u009f]/.test(item.title) ||
        !kinds.some(k => k === item.releaseType) || !date(item.acquiredAt) || typeof item.simulation!=="boolean" || (item.simulation? ![500,1000,2000].some(v=>v===item.simulatedAmount):item.simulatedAmount!==null)) return null;
    seen.add(item.id);
    items.push({id:item.id,title:item.title,releaseType:item.releaseType as ReleaseType,acquiredAt:item.acquiredAt,simulation:item.simulation,simulatedAmount:item.simulatedAmount as Purchase["simulatedAmount"]});
  }
  if (v.nextCursor !== null && (items.length !== 30 || items[29]?.id !== v.nextCursor)) return null;
  return { items, nextCursor:v.nextCursor, playbackEnabled:false };
}
