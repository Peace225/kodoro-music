"use client";
import {useSyncExternalStore} from "react";
import {CART_MAX,cartId,cartAmount} from "./local-cart-contract";
const KEY="kodoro:local-cart:v1";
export type CartItem={releaseId:string;slug:string;title:string;amount:500|1000|2000;currency:"XAF"};
const empty:readonly CartItem[]=Object.freeze([]);
let current:readonly CartItem[]=empty,loaded=false;
const listeners=new Set<()=>void>();
function parseItem(v:unknown):CartItem|null{
 if(!v||typeof v!=="object"||Array.isArray(v))return null;
 const x=v as Record<string,unknown>;
 if(!cartId(x.releaseId)||typeof x.slug!=="string"||x.slug.length>180||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x.slug)||typeof x.title!=="string"||!x.title.trim()||x.title.length>180||!cartAmount(x.amount)||x.currency!=="XAF")return null;
 return {releaseId:x.releaseId,slug:x.slug,title:x.title,amount:x.amount,currency:"XAF"};
}
function load(){
 if(typeof window==="undefined"||loaded)return;
 loaded=true;
 try{
  const raw=window.sessionStorage.getItem(KEY);
  if(!raw||raw.length>16000)return;
  const values:unknown=JSON.parse(raw);
  if(!Array.isArray(values))return;
  const items=new Map<string,CartItem>();
  for(const value of values.slice(0,CART_MAX)){const item=parseItem(value);if(item&&!items.has(item.releaseId))items.set(item.releaseId,item);}
  current=[...items.values()];
 }catch{/* storage unavailable: in-memory cart still works */}
}
function snapshot(){load();return current;}
function subscribe(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn);};}
function write(next:readonly CartItem[]){
 current=next;
 try{window.sessionStorage.setItem(KEY,JSON.stringify(next));}catch{/* no credentials or payment data are stored */}
 for(const fn of listeners)fn();
}
export function useLocalCart(){return useSyncExternalStore(subscribe,snapshot,()=>empty);}
export function addCartItem(value:CartItem):"ADDED"|"EXISTS"|"FULL"|"INVALID"{
 if(typeof window==="undefined")return "INVALID";load();const item=parseItem(value);
 if(!item)return "INVALID";
 if(current.some(v=>v.releaseId===item.releaseId))return "EXISTS";
 if(current.length>=CART_MAX)return "FULL";
 write([...current,item]);return "ADDED";
}
export function removeCartItems(ids:readonly string[]){if(typeof window==="undefined")return;load();write(current.filter(item=>!ids.includes(item.releaseId)));}
