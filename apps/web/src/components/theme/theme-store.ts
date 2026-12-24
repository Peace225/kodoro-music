export type KodoroTheme="dark"|"light";
export const THEME_KEY="kodoro:theme:v1";
const THEME_EVENT="kodoro:theme-change";

export function getTheme():KodoroTheme{
 return typeof document!=="undefined"&&document.documentElement.dataset.kodoroTheme==="light"?"light":"dark";
}

function applyTheme(theme:KodoroTheme){
 const root=document.documentElement;
 root.dataset.kodoroTheme=theme;
 root.classList.toggle("dark",theme==="dark");
 root.classList.toggle("light",theme==="light");
}

export function setTheme(theme:KodoroTheme){
 applyTheme(theme);
 try{window.localStorage.setItem(THEME_KEY,theme);}catch{/* storage disabled: choice lasts for this document */}
 window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeTheme(callback:()=>void){
 const onStorage=(event:StorageEvent)=>{
  if(event.key===THEME_KEY||event.key===null){
   const value=event.newValue;
   applyTheme(value==="light"?"light":"dark");
   callback();
  }
 };
 window.addEventListener(THEME_EVENT,callback);
 window.addEventListener("storage",onStorage);
 return ()=>{window.removeEventListener(THEME_EVENT,callback);window.removeEventListener("storage",onStorage);};
}

// Static script runs before first paint; no user data, no remote requests.
export const THEME_INIT_SCRIPT=`(function(){try{var t=localStorage.getItem("kodoro:theme:v1")==="light"?"light":"dark";var r=document.documentElement;r.dataset.kodoroTheme=t;r.classList.toggle("dark",t==="dark");r.classList.toggle("light",t==="light");}catch(e){}})();`;
