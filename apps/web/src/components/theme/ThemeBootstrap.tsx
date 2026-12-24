"use client";
import {useLayoutEffect} from "react";
import {THEME_KEY,setTheme} from "./theme-store";
export function ThemeBootstrap(){
  useLayoutEffect(()=>{
    try{
      const saved=window.localStorage.getItem(THEME_KEY);
      if(saved==="light"||saved==="dark")setTheme(saved);
    }catch{/* keep default dark */}
  },[]);
  return null;
}
