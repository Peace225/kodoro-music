"use client";

import { useState } from "react";
import { Megaphone, DollarSign, X, CheckCircle2, Sparkles } from "lucide-react";

export function MarketingBlock() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [budget, setBudget] = useState("25$");
  const [target, setTarget] = useState("Bangui (République Centrafricaine)");
  const [isLaunched, setIsLaunched] = useState(false);

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLaunched(true);
    setTimeout(() => {
      setIsModalOpen(false);
      setIsLaunched(false);
    }, 2000);
  };

  return (
    <>
      <div className="rounded-2xl bg-gradient-to-br from-violet-950/40 via-zinc-900/60 to-indigo-950/40 border border-violet-500/20 p-4 shadow-xl relative overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-violet-300">
            <Megaphone className="w-4 h-4 text-violet-400" />
            <span>Marketing & Boost</span>
          </div>
          <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium">
            Actif
          </span>
        </div>
        <p className="text-xs text-zinc-400 mb-3">
          Optimisez la portée de votre prochain EP grâce aux campagnes ciblées Kodoro AI.
        </p>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition flex items-center justify-center gap-2 shadow-lg shadow-violet-600/25 cursor-pointer"
        >
          <DollarSign className="w-3.5 h-3.5" /> Lancer un Boost EP
        </button>
      </div>

      {/* MODALE DE CONFIGURATION DU BOOST */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-1 rounded-full bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-violet-400 font-bold text-sm">
              <Sparkles className="w-4 h-4" />
              <span>Configuration du Boost EP</span>
            </div>

            {isLaunched ? (
              <div className="py-8 text-center space-y-2 animate-in zoom-in-95">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto animate-bounce" />
                <h4 className="text-sm font-bold text-white">Campagne lancée pour Bangui !</h4>
                <p className="text-[11px] text-zinc-400">Votre boost est en cours de diffusion ciblée.</p>
              </div>
            ) : (
              <form onSubmit={handleLaunch} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-zinc-300">Budget de la campagne</label>
                  <div className="grid grid-cols-3 gap-2">
                    {["10$", "25$", "50$"].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBudget(b)}
                        className={`py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          budget === b
                            ? "bg-violet-600 border-violet-500 text-white"
                            : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-zinc-300">Zone de ciblage</label>
                  <select
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-violet-500 transition cursor-pointer"
                  >
                    <option value="Bangui (République Centrafricaine)">Bangui (République Centrafricaine)</option>
                    <option value="Abidjan & Région">Abidjan & Région (Côte d'Ivoire)</option>
                    <option value="Afrique Centrale">Afrique Centrale (CEMAC)</option>
                  </select>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:bg-zinc-800 transition cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition shadow-lg shadow-violet-600/20 cursor-pointer flex items-center gap-1.5"
                  >
                    Confirmer le boost
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}