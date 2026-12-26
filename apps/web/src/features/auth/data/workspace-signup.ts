// Role choice only selects the next page. It never grants a role or permission.
export const SIGNUP_ROLES=["fan","artist","professional","organization"] as const;
export type SignupRole=typeof SIGNUP_ROLES[number];
const destinations:Record<SignupRole,string>={
 fan:"/streaming",artist:"/artist-studio/access",professional:"/business/professional",organization:"/business/organization"
};
export const SIGNUP_LABELS:Record<SignupRole,string>={
 fan:"Auditeur",artist:"Artiste",professional:"Professionnel",organization:"Organisation"
};
export function safeSignupRole(value:unknown):SignupRole|null{
 if(typeof value!=="string"||!(SIGNUP_ROLES as readonly string[]).includes(value.toLowerCase()))return null;
 return value.toLowerCase() as SignupRole;
}
export function signupDestination(value:unknown):string{
 return destinations[safeSignupRole(value)??"fan"];
}
export function signupPhoneHref(value:unknown):string{
 return "/register/phone?"+new URLSearchParams({role:safeSignupRole(value)??"fan"});
}
