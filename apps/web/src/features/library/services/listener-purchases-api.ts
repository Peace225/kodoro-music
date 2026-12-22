import {parsePurchasesPage} from "./listener-purchases-contract";

export class PurchasesError extends Error {
  constructor(readonly status: number) { super("Achats indisponibles"); }
}

export async function loadPurchases(before: string | null, signal: AbortSignal) {
  const res = await fetch("/api/local-listener/purchases", {
    method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",
    cache:"no-store",redirect:"error",signal,body:JSON.stringify({before}),
  });
  if (!res.ok) throw new PurchasesError(res.status);
  const result = parsePurchasesPage(await res.json());
  if (!result || (before && (result.nextCursor === before || result.items.some(v => v.id === before))))
    throw new PurchasesError(502);
  return result;
}
