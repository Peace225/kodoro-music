"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {BookOpen,GraduationCap,CheckCircle2,ArrowRight,RefreshCw} from "lucide-react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {parsePublicSnapshot,parseLearnerSnapshot,type CourseMeta,type LearnerCourse,type LearnerRequest,type LearnerSnapshot,type Category,type Level} from "../music-academy-contract";
import styles from "./AcademyWorkspace.module.css";
export const categoryLabels:Record<Category,string>={PRODUCTION:"Production musicale",MARKETING:"Marketing musical",BUSINESS:"Music Business",VOICE:"Techniques vocales",RIGHTS:"Droits musicaux",OTHER:"Autre"};
export const levelLabels:Record<Level,string>={BEGINNER:"Débutant",INTERMEDIATE:"Intermédiaire",ADVANCED:"Avancé"};
function failure(e:unknown){const status=e instanceof Error?e.message:"";return status==="401"?"Reconnecte-toi pour accéder aux cours.":status==="403"?"Inscris-toi d’abord à ce cours.":status==="404"?"Ce cours n’est plus disponible.":status==="409"?"Termine les leçons dans l’ordre ou actualise ta progression.":"Academy indisponible. Réessaie.";}
export async function academyRequest(url:string,body:unknown,signal?:AbortSignal){
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(body),credentials:"same-origin",cache:"no-store",redirect:"error",signal});
 if(!r.ok)throw Error(String(r.status));return r.json();
}
function Progress({course}:{course:LearnerCourse}){
 return <div className={styles.progress}><div className={styles.row}><span>{course.completedCount} / {course.lessonCount} leçons</span><strong>{Math.round(course.completedCount/course.lessonCount*100)} %</strong></div><progress value={course.completedCount} max={course.lessonCount} aria-label={"Progression "+course.title}/></div>;
}
export function AcademyWorkspace(){
 const account=useListenerAccount(),id=account?.status==="authenticated"?account.profile?.userId:null;
 const identity=useRef(id);identity.current=id;
 const [catalog,setCatalog]=useState<CourseMeta[]>([]),[catalogBusy,setCatalogBusy]=useState(true),[catalogError,setCatalogError]=useState(""),[filter,setFilter]=useState<Category|"ALL">("ALL");
 const [state,setState]=useState<LearnerSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[enroll,setEnroll]=useState<CourseMeta|null>(null),[notice,setNotice]=useState("");
 const [revision,setRevision]=useState(0);
 useEffect(()=>{const ctrl=new AbortController();setCatalogBusy(true);setCatalogError("");void academyRequest("/api/local-academy",{action:"CATALOG"},ctrl.signal).then(v=>{if(ctrl.signal.aborted)return;const s=parsePublicSnapshot(v);if(!s)throw Error();setCatalog(s.courses);}).catch(e=>{if(!ctrl.signal.aborted){setCatalog([]);setCatalogError(failure(e));}}).finally(()=>{if(!ctrl.signal.aborted)setCatalogBusy(false);});return()=>ctrl.abort();},[revision]);
 useEffect(()=>{const ctrl=new AbortController();setState(null);setError("");setEnroll(null);setNotice("");if(id)void academyRequest("/api/local-listener/academy",{action:"READ"},ctrl.signal).then(v=>{if(ctrl.signal.aborted)return;const s=parseLearnerSnapshot({action:"READ"},v);if(!s)throw Error();setState(s);}).catch(e=>{if(!ctrl.signal.aborted)setError(failure(e));});return()=>ctrl.abort();},[id]);
 async function action(input:LearnerRequest){
  if(!id||busy)return;const actor=id;setBusy(true);setError("");setNotice("");
  try{const r=parseLearnerSnapshot(input,await academyRequest("/api/local-listener/academy",input));if(!r)throw Error();if(identity.current!==actor)return;setState(r);setEnroll(null);if(input.action==="ENROLL")setNotice("Inscription gratuite enregistrée.");if(input.action==="COMPLETE")setNotice("Progression enregistrée.");}
  catch(e){if(identity.current===actor)setError(failure(e));}finally{setBusy(false);}
 }
 const selected=state?.detail;
 return <div className={styles.root}><section className={styles.panel}><div className={styles.row}><div><div className={styles.badge}><GraduationCap size={18}/> ACADÉMIE · FORMATION</div><h2>Catalogue des formations</h2></div><button className={styles.secondary} onClick={()=>setRevision(x=>x+1)} disabled={catalogBusy}><RefreshCw size={16}/> Actualiser</button></div><p>Des cours textuels gratuits réellement publiés par l’administration. Aucun paiement ni certificat officiel.</p>
 <div className={styles.filters}>{(["ALL",...Object.keys(categoryLabels)] as (Category|"ALL")[]).map(c=><button type="button" key={c} aria-pressed={filter===c} className={filter===c?styles.primary:styles.secondary} onClick={()=>setFilter(c)}>{c==="ALL"?"Toutes":categoryLabels[c]}</button>)}</div>
 {catalogBusy?<p role="status">Chargement des formations…</p>:catalogError?<p className={styles.error} role="alert">{catalogError}</p>:!catalog.some(x=>filter==="ALL"||x.category===filter)?<p>Aucun cours publié dans cette catégorie pour le moment.</p>:<div className={styles.grid}>{catalog.filter(x=>filter==="ALL"||x.category===filter).map(c=><article className={styles.card} key={c.id}><span className={styles.badge}><BookOpen size={15}/> {categoryLabels[c.category]}</span><h3>{c.title}</h3><p>{c.summary}</p><small>{levelLabels[c.level]} · {c.lessonCount} leçons · Gratuit</small>{id?<button onClick={()=>state?.courses.some(x=>x.id===c.id)?void action({action:"DETAIL",courseId:c.id}):setEnroll(c)} disabled={busy}>{state?.courses.some(x=>x.id===c.id)?"Continuer la formation":"S’inscrire gratuitement"} <ArrowRight size={16}/></button>:<Link href="/login" className={styles.link}>Se connecter pour s’inscrire</Link>}</article>)}</div>}
 </section>
 {enroll&&id&&<section className={styles.panel}><h2>Confirmer l’inscription gratuite</h2><p>{enroll.title} · {enroll.lessonCount} leçons. Aucun paiement et aucun certificat.</p><div className={styles.row}><button disabled={busy} onClick={()=>void action({action:"ENROLL",courseId:enroll.id,confirm:true})}>Confirmer mon inscription</button><button className={styles.secondary} onClick={()=>setEnroll(null)}>Annuler</button></div></section>}
 {id&&<section className={styles.panel}><h2>Mes formations</h2><p>La progression est liée à ton compte, pas à ton navigateur.</p>{!state?.courses.length?<p>Aucune inscription enregistrée.</p>:<div className={styles.grid}>{state.courses.map(c=><article className={styles.card} key={c.id}><h3>{c.title}</h3>{c.status==="ARCHIVED"&&<span>Cours archivé · accès conservé pour les inscrits</span>}<Progress course={c}/><button className={styles.secondary} disabled={busy} onClick={()=>void action({action:"DETAIL",courseId:c.id})}>Ouvrir {c.title}</button></article>)}</div>}</section>}
 {selected&&id&&<section className={styles.panel}><div className={styles.row}><h2>{selected.title}</h2><button className={styles.secondary} onClick={()=>setState(s=>s?{...s,detail:null}:s)}>Fermer le cours</button></div><Progress course={selected}/>{selected.lessons.map((l,i)=><article key={i} className={styles.lesson}><h3>Leçon {i+1} · {l.title}</h3>{i<selected.completedCount?<><span className={styles.badge}><CheckCircle2 size={16}/> Terminée</span><p className={styles.lessonText}>{l.content}</p></>:i===selected.completedCount?<><p className={styles.lessonText}>{l.content}</p><button disabled={busy} onClick={()=>void action({action:"COMPLETE",courseId:selected.id,lessonNumber:i+1,confirm:true})}>J’ai terminé cette leçon</button></>:<p>Termine la leçon précédente pour continuer.</p>}</article>)}{selected.completedCount===selected.lessonCount&&<p className={styles.note}>Parcours terminé selon tes déclarations de progression. Ceci n’est pas une certification officielle.</p>}</section>}
 {busy&&<p role="status">Enregistrement…</p>}{error&&<p role="alert" className={styles.error}>{error}</p>}{notice&&<p role="status" className={styles.note}>{notice}</p>}
 </div>;
}
