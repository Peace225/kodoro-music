import {safePurchaseReturn} from "../purchase-return";
test("checkout return targets are exact and cannot smuggle arbitrary paths",()=>{
 expect(safePurchaseReturn("/library/checkout")).toBe("/library/checkout");
 const target="/library/checkout?only=11111111-1111-4111-8111-111111111111";
 expect(safePurchaseReturn(target)).toBe(target);
 for(const value of [target+"&next=https://example.org","/library/checkout?only=bad","/library/checkout/","//example.org", "https://example.org/library/checkout"]){expect(safePurchaseReturn(value)).toBeNull();}
});
