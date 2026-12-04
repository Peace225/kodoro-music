"use client";

import { useRef } from "react";

import {
  motion,
  useReducedMotion,
  useMotionValue,
  useMotionTemplate,
} from "framer-motion";

import {
  UploadCloud,
  ChartNoAxesCombined,
  Wallet,
  Megaphone,
  Users,
  CalendarDays,
  ArrowUpRight,
  Check,
} from "lucide-react";

import {
  STUDIO_SERVICES,
} from "../data/studioServices";

const icons = {
  distribution: UploadCloud,
  analytics: ChartNoAxesCombined,
  revenue: Wallet,
  marketing: Megaphone,
  network: Users,
  live: CalendarDays,
};

type Service = (typeof STUDIO_SERVICES)[number];

function ServiceCard({
  service,
  index,
}: {
  service: Service;
  index: number;
}) {
  const reduced = useReducedMotion();
  const cardRef = useRef<HTMLElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const spotlight = useMotionTemplate`
    radial-gradient(
      300px circle at ${mouseX}px ${mouseY}px,
      ${service.accent}18,
      transparent 80%
    )
  `;

  const Icon = icons[service.id];

  return (
    <motion.article
      ref={cardRef}
      initial={reduced ? false : {
        opacity: 0,
        y: 25,
      }}
      whileInView={{
        opacity: 1,
        y: 0,
      }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: reduced ? 0 : 0.6,
        delay: reduced ? 0 : (index % 3) * 0.08,
      }}
      whileHover={reduced ? undefined : {
        y: -5,
      }}
      onMouseMove={(event) => {
        if (reduced || !cardRef.current) return;

        const rect =
          cardRef.current.getBoundingClientRect();

        mouseX.set(event.clientX - rect.left);
        mouseY.set(event.clientY - rect.top);
      }}
      className={`group relative isolate overflow-hidden rounded-[26px] border border-white/5 bg-[#151517] p-6 transition-colors hover:border-white/15 sm:p-8 ${
        service.id === "distribution" ||
        service.id === "marketing"
          ? "lg:col-span-2"
          : ""
      }`}
    >
      <motion.div
        aria-hidden="true"
        style={{ background: spotlight }}
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <div className="flex items-center justify-between">
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: `${service.accent}12`,
            borderColor: `${service.accent}20`,
            color: service.accent,
          }}
        >
          <Icon className="h-7 w-7" />
        </div>

        <span className="text-4xl font-black text-white/10">
          {service.number}
        </span>
      </div>

      <h3 className="mt-7 text-2xl font-black tracking-tight">
        {service.title}
      </h3>

      <p
        style={{ color: service.accent }}
        className="mt-2 text-sm font-semibold"
      >
        {service.subtitle}
      </p>

      <p className="mt-4 max-w-lg text-sm leading-relaxed text-zinc-400">
        {service.description}
      </p>

      <div className="mt-6 space-y-3">
        {service.features.map((feature) => (
          <div
            key={feature}
            className="flex items-center gap-2 text-xs text-zinc-300"
          >
            <Check
              className="h-4 w-4"
              style={{ color: service.accent }}
            />
            {feature}
          </div>
        ))}
      </div>

      <div
        className="mt-8 flex items-center gap-2 border-t border-white/5 pt-4 text-xs font-semibold"
        style={{ color: service.accent }}
      >
        Fonctionnalités prévues
        <ArrowUpRight className="h-4 w-4" />
      </div>
    </motion.article>
  );
}

export function ArtistServices() {
  return (
    <section
      id="studio-services"
      className="scroll-mt-28"
    >
      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#16c9b5]">
        Create. Connect. Grow.
      </p>

      <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
        Votre carrière.
        <span className="text-[#ff783e]">
          {" "}Sans limites.
        </span>
      </h2>

      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400">
        Un ensemble d&apos;outils professionnels conçus
        pour accompagner votre développement artistique.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {STUDIO_SERVICES.map((service, index) => (
          <ServiceCard
            key={service.id}
            service={service}
            index={index}
          />
        ))}
      </div>
    </section>
  );
}
