"use client";

import {useSyncExternalStore} from "react";
import {Moon,Sun} from "lucide-react";
import {getTheme,setTheme,subscribeTheme,type KodoroTheme} from "./theme-store";
import styles from "./ThemeToggle.module.css";
const serverTheme=():KodoroTheme=>"dark";

export function ThemeToggle(){
 const theme=useSyncExternalStore(subscribeTheme,getTheme,serverTheme);
 const light=theme==="light";
 const label=light?"Activer le mode sombre":"Activer le mode clair";
 return <button type="button" className={styles.toggle} aria-label={label} title={label} onClick={()=>setTheme(light?"dark":"light")}>
  {light?<Moon aria-hidden="true" size={18}/>:<Sun aria-hidden="true" size={18}/>}
  <span className={styles.label}>{light?"Sombre":"Clair"}</span>
 </button>;
}
