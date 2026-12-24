// Only a known catalogue release path is accepted after authentication.
export function safePurchaseReturn(value:unknown):string|null{
 if(value==="/library/cart"||value==="/library/checkout")return value;
 if(typeof value==="string"&&/^\/library\/checkout\?only=[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value))return value;
 if(typeof value!=="string"||value.length>220||!/^\/catalog\/releases\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value))return null;
 return value;
}
export function purchaseLoginHref(slug:string):string|null{
 const target=safePurchaseReturn("/catalog/releases/"+slug);
 return target?"/register/phone?"+new URLSearchParams({returnTo:target}):null;
}
