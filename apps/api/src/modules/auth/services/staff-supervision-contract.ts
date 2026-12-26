const accountKeys=["active","suspended","disabled","staffEnabled"] as const;
const applicationKeys=["pending","approved","rejected"] as const;
const studioKeys=["drafts","audio","pendingAnalysis","passed","failed","correction","manual","releasePlans","reviewPending","reviewApproved","reviewCorrection"] as const;
const officialKeys=["tracks","audio","pendingAnalysis","passed","failed","correction","manual","editorialPending"] as const;
const catalogKeys=["active","visible","withdrawn","promotionPending"] as const;
const proKeys=["total","services","projects","collaborations","opportunities","archived"] as const;
const orgKeys=["total","services","team","roster","catalog","events","partnerships","archived"] as const;
const financeKeys=["offers","simulations","activeRights","charged"] as const;
type Counts<K extends readonly string[]>=Record<K[number],string>;
export type ApplicationCounts=Counts<typeof applicationKeys>;
const actions={
 ACCOUNT:["APPROVE_ARTIST","REJECT_ARTIST","SUSPEND_USER","REACTIVATE_USER"],
 PROFESSIONAL:["APPROVED","REJECTED"],
 ORGANIZATION:["APPROVED","REJECTED"],
 STAFF:["CREATE","ASSIGN","DISABLE","ROTATE"],
 OFFICIAL:["CREATE","FEATURE","ATTACH","REMOVE_AUDIO","SUBMIT","REOPEN","DISCARD"],
 ARTIST_PUBLICATION:["PREPARE","WITHDRAW"],
} as const;
export type AuditEntry={scope:keyof typeof actions;action:string;staff:string;at:string};
type Finance=({state:"OK"}&Counts<typeof financeKeys>)|{state:"INTEGRITY"|"UNAVAILABLE"};
export type SupervisionSummary={
 accounts:Counts<typeof accountKeys>;applications:{artists:ApplicationCounts;professionals:ApplicationCounts;organizations:ApplicationCounts};
 studio:Counts<typeof studioKeys>;official:Counts<typeof officialKeys>;catalog:Counts<typeof catalogKeys>;
 professional:Counts<typeof proKeys>;organization:Counts<typeof orgKeys>;finance:Finance;audit:AuditEntry[];
 checkedAt:string;paymentEnabled:false;payoutEnabled:false;
};
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const count=(v:unknown):v is string=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v);
const date=(v:unknown):v is string=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
const big=(v:string)=>BigInt(v);
const sum=(...v:string[])=>v.reduce((a,b)=>a+big(b),BigInt(0));
function fields<K extends string>(v:unknown,keys:readonly K[]):Record<K,string>|null{
 if(!obj(v))return null;const clean={} as Record<K,string>;
 for(const key of keys){const value=v[key];if(!count(value))return null;clean[key]=value;}return clean;
}
export function supervisionRead(v:unknown):v is {action:"READ"}{return obj(v)&&Object.keys(v).length===1&&v.action==="READ";}
export function parseSupervisionSummary(v:unknown):SupervisionSummary|null{
 if(!obj(v)||v.paymentEnabled!==false||v.payoutEnabled!==false||!date(v.checkedAt)||!obj(v.applications)||!obj(v.finance)||!Array.isArray(v.audit)||v.audit.length>25)return null;
 const accounts=fields(v.accounts,accountKeys),artists=fields(v.applications.artists,applicationKeys),professionals=fields(v.applications.professionals,applicationKeys),organizations=fields(v.applications.organizations,applicationKeys);
 const studio=fields(v.studio,studioKeys),official=fields(v.official,officialKeys),catalog=fields(v.catalog,catalogKeys),professional=fields(v.professional,proKeys),organization=fields(v.organization,orgKeys);
 if(!accounts||!artists||!professionals||!organizations||!studio||!official||!catalog||!professional||!organization)return null;
 if(big(studio.audio)>big(studio.drafts)||sum(studio.pendingAnalysis,studio.passed,studio.failed,studio.correction,studio.manual)!==big(studio.audio)
 ||sum(studio.reviewPending,studio.reviewApproved,studio.reviewCorrection)>big(studio.releasePlans)
 ||big(official.audio)>big(official.tracks)||sum(official.pendingAnalysis,official.passed,official.failed,official.correction,official.manual)!==big(official.audio)||big(official.editorialPending)>big(official.tracks)
 ||big(catalog.visible)>big(catalog.active)
 ||sum(professional.services,professional.projects,professional.collaborations,professional.opportunities)!==big(professional.total)||big(professional.archived)>big(professional.total)
 ||sum(organization.services,organization.team,organization.roster,organization.catalog,organization.events,organization.partnerships)!==big(organization.total)||big(organization.archived)>big(organization.total))return null;
 let finance:Finance;
 if(v.finance.state==="OK"){
  const value=fields(v.finance,financeKeys);if(!value||value.charged!=="0"||big(value.activeRights)>big(value.simulations))return null;finance={state:"OK",...value};
 }else if(v.finance.state==="INTEGRITY"||v.finance.state==="UNAVAILABLE")finance={state:v.finance.state};else return null;
 const audit:AuditEntry[]=[];let previous=Date.parse(v.checkedAt)+1000;
 for(const item of v.audit){
  if(!obj(item)||typeof item.scope!=="string"||!Object.hasOwn(actions,item.scope)||typeof item.action!=="string"||!(actions[item.scope as keyof typeof actions] as readonly string[]).includes(item.action)||typeof item.staff!=="string"||!/^[A-Za-z0-9_.-]{3,50}$/.test(item.staff)||!date(item.at)||Date.parse(item.at)>previous)return null;
  previous=Date.parse(item.at);audit.push({scope:item.scope as keyof typeof actions,action:item.action,staff:item.staff,at:item.at});
 }
 return{accounts,applications:{artists,professionals,organizations},studio,official,catalog,professional,organization,finance,audit,checkedAt:v.checkedAt,paymentEnabled:false,payoutEnabled:false};
}
