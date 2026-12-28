export const categories=["PRODUCTION","MARKETING","BUSINESS","VOICE","RIGHTS","OTHER"] as const;
export const levels=["BEGINNER","INTERMEDIATE","ADVANCED"] as const;
export type Category=typeof categories[number];export type Level=typeof levels[number];
export type Lesson={title:string;content:string};
type Meta={title:string;summary:string;category:Category;level:Level};
export type Fields=Meta&{lessons:Lesson[]};
export type StaffRequest={action:"LIST"}|({action:"CREATE"}&Fields)|({action:"UPDATE";courseId:string;version:string}&Fields)|{action:"PUBLISH";courseId:string;version:string;confirm:true;rightsAttested:true}|{action:"ARCHIVE"|"DISCARD";courseId:string;version:string;confirm:true};
export type LearnerRequest={action:"READ"}|{action:"DETAIL";courseId:string}|{action:"ENROLL";courseId:string;confirm:true}|{action:"COMPLETE";courseId:string;lessonNumber:number;confirm:true};
export type PublicRequest={action:"CATALOG"};
export type CourseMeta=Meta&{id:string;lessonCount:number};
export type LearnerCourse=CourseMeta&{status:"PUBLISHED"|"ARCHIVED";completedCount:number};
export type LearnerDetail=LearnerCourse&{lessons:Lesson[]};
export type StaffCourse=Fields&{id:string;version:string;status:"DRAFT"|"PUBLISHED"|"ARCHIVED";enrolled:string;completed:string};
export type PublicSnapshot={courses:CourseMeta[];free:true;paymentEnabled:false;certificationEnabled:false};
export type LearnerSnapshot={courses:LearnerCourse[];detail:LearnerDetail|null;free:true;paymentEnabled:false;certificationEnabled:false};
export type StaffSnapshot={courses:StaffCourse[];changedId:string|null;paymentEnabled:false;certificationEnabled:false};
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const text=(v:unknown,max:number,min:number,multi=false):v is string=>typeof v==="string"&&[...v].length<=max&&[...v.trim()].length>=min&&!(/[\x00-\x1f\x7f-\x9f]/.test(multi?v.replace(/[\n\r\t]/g,""):v))&&![...v].some(c=>c.length===1&&/[\ud800-\udfff]/.test(c));
const count=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=0&&v<=8;
const big=(v:unknown):v is string=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v);
const metaKeys=["title","summary","category","level"];
function meta(x:Record<string,unknown>):Meta|null{
 if(!text(x.title,120,2)||x.title!==x.title.trim()||!text(x.summary,800,2)||!categories.includes(x.category as Category)||!levels.includes(x.level as Level))return null;
 return{title:x.title,summary:x.summary,category:x.category as Category,level:x.level as Level};
}
function lessons(x:unknown):Lesson[]|null{
 if(!Array.isArray(x)||x.length<1||x.length>8)return null;
 const rows:Lesson[]=[];for(const l of x){if(!obj(l)||!exact(l,["title","content"])||!text(l.title,120,2)||l.title!==l.title.trim()||!text(l.content,2500,10,true))return null;rows.push({title:l.title,content:l.content});}return rows;
}
function fields(x:Record<string,unknown>):Fields|null{const m=meta(x),l=lessons(x.lessons);return m&&l?{...m,lessons:l}:null;}
export function parsePublicRequest(v:unknown):PublicRequest|null{return obj(v)&&exact(v,["action"])&&v.action==="CATALOG"?{action:"CATALOG"}:null;}
export function parseStaffRequest(v:unknown):StaffRequest|null{
 if(!obj(v))return null;
 if(v.action==="LIST"&&exact(v,["action"]))return{action:"LIST"};
 if(v.action==="CREATE"&&exact(v,["action",...metaKeys,"lessons"])){const f=fields(v);return f?{action:"CREATE",...f}:null;}
 if(!uuid(v.courseId)||!uuid(v.version))return null;
 if(v.action==="UPDATE"&&exact(v,["action","courseId","version",...metaKeys,"lessons"])){const f=fields(v);return f?{action:"UPDATE",courseId:v.courseId,version:v.version,...f}:null;}
 if(v.action==="PUBLISH"&&exact(v,["action","courseId","version","confirm","rightsAttested"])&&v.confirm===true&&v.rightsAttested===true)return{action:"PUBLISH",courseId:v.courseId,version:v.version,confirm:true,rightsAttested:true};
 if((v.action==="ARCHIVE"||v.action==="DISCARD")&&exact(v,["action","courseId","version","confirm"])&&v.confirm===true)return{action:v.action,courseId:v.courseId,version:v.version,confirm:true};
 return null;
}
export function parseLearnerRequest(v:unknown):LearnerRequest|null{
 if(!obj(v))return null;if(v.action==="READ"&&exact(v,["action"]))return{action:"READ"};
 if(!uuid(v.courseId))return null;
 if(v.action==="DETAIL"&&exact(v,["action","courseId"]))return{action:"DETAIL",courseId:v.courseId};
 if(v.action==="ENROLL"&&exact(v,["action","courseId","confirm"])&&v.confirm===true)return{action:"ENROLL",courseId:v.courseId,confirm:true};
 if(v.action==="COMPLETE"&&exact(v,["action","courseId","lessonNumber","confirm"])&&count(v.lessonNumber)&&v.lessonNumber>0&&v.confirm===true)return{action:"COMPLETE",courseId:v.courseId,lessonNumber:v.lessonNumber,confirm:true};
 return null;
}
function course(v:unknown):CourseMeta|null{
 if(!obj(v)||!uuid(v.id)||!count(v.lessonCount)||v.lessonCount===0)return null;
 const m=meta(v);return m?{...m,id:v.id,lessonCount:v.lessonCount}:null;
}
function learned(v:unknown):LearnerCourse|null{
 if(!obj(v)||(v.status!=="PUBLISHED"&&v.status!=="ARCHIVED")||!count(v.completedCount))return null;
 const m=course(v);return m&&v.completedCount<=m.lessonCount?{...m,status:v.status,completedCount:v.completedCount}:null;
}
function list<T extends{id:string}>(v:unknown,parse:(row:unknown)=>T|null):T[]|null{
 if(!Array.isArray(v)||v.length>50)return null;const rows:T[]=[],seen=new Set<string>();for(const x of v){const c=parse(x);if(!c||seen.has(c.id))return null;seen.add(c.id);rows.push(c);}return rows;
}
export function parsePublicSnapshot(v:unknown):PublicSnapshot|null{
 if(!obj(v)||v.free!==true||v.paymentEnabled!==false||v.certificationEnabled!==false)return null;
 const c=list(v.courses,course);return c?{courses:c,free:true,paymentEnabled:false,certificationEnabled:false}:null;
}
export function parseLearnerSnapshot(req:LearnerRequest,v:unknown):LearnerSnapshot|null{
 if(!obj(v)||v.free!==true||v.paymentEnabled!==false||v.certificationEnabled!==false)return null;
 const c=list(v.courses,learned);if(!c)return null;
 let detail:LearnerDetail|null=null;
 if(req.action==="READ"){if(v.detail!==null)return null;}else{
  const d=learned(v.detail),l=obj(v.detail)?lessons(v.detail.lessons):null;const enrolled=c.find(x=>x.id===req.courseId);
  if(!d||!l||!enrolled||d.id!==req.courseId||l.length!==d.lessonCount||JSON.stringify(d)!==JSON.stringify(enrolled)||(req.action==="COMPLETE"&&d.completedCount<req.lessonNumber))return null;
  detail={...d,lessons:l};
 }
 return{courses:c,detail,free:true,paymentEnabled:false,certificationEnabled:false};
}
function staffCourse(v:unknown):StaffCourse|null{
 if(!obj(v)||!uuid(v.id)||!uuid(v.version)||!["DRAFT","PUBLISHED","ARCHIVED"].includes(String(v.status))||!big(v.enrolled)||!big(v.completed)||BigInt(v.completed)>BigInt(v.enrolled)||(v.status==="DRAFT"&&v.enrolled!=="0"))return null;
 const f=fields(v);return f?{...f,id:v.id,version:v.version,status:v.status as StaffCourse["status"],enrolled:v.enrolled,completed:v.completed}:null;
}
export function parseStaffSnapshot(req:StaffRequest,v:unknown):StaffSnapshot|null{
 if(!obj(v)||v.paymentEnabled!==false||v.certificationEnabled!==false)return null;
 const c=list(v.courses,staffCourse);if(!c)return null;
 if(req.action==="LIST"){if(v.changedId!==null)return null;}
 else{
  if(!uuid(v.changedId)||("courseId" in req&&req.courseId!==v.changedId))return null;
  const row=c.find(x=>x.id===v.changedId);
  if(req.action==="DISCARD"){if(row)return null;}
  else{
   if(!row||("version" in req&&row.version===req.version))return null;
   if(req.action==="CREATE"||req.action==="UPDATE"){
    if(row.status!=="DRAFT"||metaKeys.some(k=>row[k as keyof Meta]!==req[k as keyof Meta])||JSON.stringify(row.lessons)!==JSON.stringify(req.lessons))return null;
   }else if(row.status!==(req.action==="PUBLISH"?"PUBLISHED":"ARCHIVED"))return null;
  }
 }
 return{courses:c,changedId:v.changedId as string|null,paymentEnabled:false,certificationEnabled:false};
}
