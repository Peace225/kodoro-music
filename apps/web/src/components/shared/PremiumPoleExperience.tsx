"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { ArrowUpRight, ArrowRight, Users, Store, Handshake, BriefcaseBusiness, Network, Mic2, Smartphone, CreditCard, ChartNoAxesCombined, History, Wallet, ShieldCheck, AudioLines, Megaphone, BookOpen, GraduationCap, CalendarDays, Ticket, Music2, Landmark } from "lucide-react";

const icons = { users: Users, store: Store, handshake: Handshake, "briefcase-business": BriefcaseBusiness, network: Network, mic: Mic2, smartphone: Smartphone, "credit-card": CreditCard, chart: ChartNoAxesCombined, history: History, wallet: Wallet, "shield-check": ShieldCheck, audio: AudioLines, megaphone: Megaphone, book: BookOpen, "graduation-cap": GraduationCap, calendar: CalendarDays, ticket: Ticket, music: Music2, landmark: Landmark };
export type PremiumConfig = { name: string; accent: string; tag: string; headline: string; intro: string; image: string; cta: string; href: string; secondary: string; sections: readonly (readonly [string,string,keyof typeof icons,string])[]; showcase: string; items: readonly (readonly [string,string])[] };

export function PremiumPoleExperience({ config: c, children }: { config: PremiumConfig; children?: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [selected, setSelected] = useState(0);
  const pointer = useMotionValue(0);
  const smooth = useSpring(pointer, { stiffness: 75, damping: 25 });
  const offset = useTransform(smooth, [-1,1], [-14,14]);
  const item = c.items[selected] ?? c.items[0];
  return (
    <main className="mx-auto w-full max-w-[1500px] space-y-12 px-4 py-5 sm:px-6">
      <section onPointerMove={e => { if (reduced || e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); pointer.set(2*(e.clientX-r.left)/r.width-1); }} onPointerLeave={() => pointer.set(0)} className="relative isolate flex min-h-[390px] items-center overflow-hidden rounded-[28px] border border-white/10 bg-zinc-900 sm:min-h-[430px]">
        <motion.div className="absolute -inset-5" style={{ x: reduced ? 0 : offset }} initial={reduced ? false : { scale: 1.06 }} animate={{ scale: 1 }} transition={{ duration: reduced ? 0 : 1.1 }}>
          <Image src={c.image} alt="" fill sizes="(max-width: 1024px) 100vw, 80vw" className="object-cover" />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="relative z-10 max-w-3xl p-7 sm:p-10">
          <p className="mb-5 text-xs font-bold uppercase tracking-[.24em]" style={{ color:c.accent }}>{c.tag}</p>
          <div className="overflow-hidden"><motion.h1 initial={reduced ? false : { y: 35, opacity: 0 }} animate={{y:0,opacity:1}} transition={{duration:reduced?0:.65}} className="text-4xl font-black leading-tight tracking-tight sm:text-5xl xl:text-6xl">{c.headline}</motion.h1></div>
          <motion.p initial={reduced?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.5,delay:reduced?0:.15}} className="mt-5 max-w-xl text-sm leading-relaxed text-zinc-200 sm:text-base">{c.intro}</motion.p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={c.href} style={{background:c.accent}} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-black transition hover:brightness-110">{c.cta}<ArrowUpRight className="h-4 w-4"/></Link>
            <a href="#experience" className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/30 px-5 py-3 text-sm font-semibold">{c.secondary}<ArrowRight className="h-4 w-4"/></a>
          </div>
          <p className="mt-5 text-xs text-zinc-300">Programme en développement · Visuel illustratif</p>
        </div>
        <motion.div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-48 w-48 rounded-full blur-[100px]" style={{background:c.accent,opacity:.19}} />
      </section>
      {children}
      <section id="services" className="scroll-mt-24">
        <p className="text-xs font-bold uppercase tracking-widest" style={{color:c.accent}}>Ködörö {c.name}</p>
        <h2 className="mt-2 text-2xl font-black sm:text-3xl">Explorez les possibilités</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {c.sections.map(([title,description,icon,href],i)=>{const Icon=icons[icon]; return <motion.article key={title} initial={reduced?false:{opacity:0,y:18}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:reduced?0:.4,delay:reduced?0:(i%3)*.07}} whileHover={reduced?undefined:{y:-4}} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#151517] p-6 hover:border-white/25">
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-10 blur-3xl transition-opacity group-hover:opacity-30" style={{background:c.accent}}/>
            <div className="flex items-center justify-between"><div className="rounded-xl p-3" style={{background:c.accent+'18',color:c.accent}}><Icon className="h-7 w-7"/></div><span className="text-3xl font-black text-white/10">{String(i+1).padStart(2,'0')}</span></div>
            <h3 className="mt-5 text-lg font-bold">{title}</h3><p className="mt-3 text-sm leading-relaxed text-zinc-400">{description}</p>
            {href ? <Link href={href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold" style={{color:c.accent}}>Ouvrir le prototype<ArrowUpRight className="h-4 w-4"/></Link> : <p className="mt-5 text-xs text-zinc-500">Fonctionnalité prévue</p>}
          </motion.article>})}
        </div>
      </section>
      <section id="experience" className="scroll-mt-24 rounded-[28px] border border-white/10 bg-[#151517] p-6 sm:p-9">
        <p className="text-xs font-bold uppercase tracking-widest" style={{color:c.accent}}>Parcours proposé</p><h2 className="mt-3 text-3xl font-black">{c.showcase}</h2>
        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">{c.items.map(([title],i)=><button key={title} type="button" aria-pressed={selected===i} onClick={()=>setSelected(i)} className="flex w-full items-center gap-4 rounded-xl border border-white/10 p-4 text-left" style={{background:selected===i?c.accent+'18':undefined}}><span style={{color:c.accent}} className="font-bold">0{i+1}</span><span className="flex-1 font-semibold">{title}</span><ArrowRight className="h-4 w-4"/></button>)}</div>
          <div className="relative flex min-h-44 items-center overflow-hidden rounded-2xl border border-white/10 p-6" style={{background:c.accent+'0d'}}><AnimatePresence mode="wait" initial={false}>{item && <motion.div key={selected} initial={reduced?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:reduced?0:.25}}><p className="text-xs font-bold" style={{color:c.accent}}>ÉTAPE {selected+1}</p><h3 className="mt-3 text-2xl font-black">{item[0]}</h3><p className="mt-3 text-sm text-zinc-300">{item[1]}</p></motion.div>}</AnimatePresence></div>
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 py-6 text-xs text-zinc-400"><span>KÖDÖRÖ {c.name.toUpperCase()} · Prototype public</span><Link href="/" className="hover:text-white">Retour à la musique</Link></footer>
    </main>
  );
}
