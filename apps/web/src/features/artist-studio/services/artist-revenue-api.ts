import {parseRevenueSnapshot} from "./artist-revenue-contract";
export class RevenueError extends Error{constructor(readonly status:number){super("Relevé artiste indisponible");}}
export async function artistRevenue(before:string|null,signal:AbortSignal){
 let res:Response;
 try{res=await fetch("/api/local-listener/artist-revenue",{
  method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",
  headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({before}),signal,
 });}catch{throw new RevenueError(503);}
 if(!res.ok)throw new RevenueError(res.status);
 try{const page=parseRevenueSnapshot(await res.json());if(page&&(!before||!page.items.some(v=>v.id===before)))return page;}catch{/* fail closed */}
 throw new RevenueError(502);
}
