"use client";

import { useState } from "react";
import { Sparkles, Megaphone, TrendingUp, Users, BarChart3, Globe, X, Plus, Trash2 } from "lucide-react";

interface Campaign {
  id: string;
  title: string;
  budget: string;
  type: string;
  description: string;
  impressions: string;
  ctr: string;
  status: "Actif" | "Optimisé IA" | "En attente";
}

export default function MarketingPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([
    {
      id: "1",
      title: "Boost Sortie Afro-Fusion",
      budget: "150 000 FCFA",
      type: "Streaming",
      description: "Campagne publicitaire ciblée sur les plateformes partenaires pour maximiser les écoutes en streaming des nouveautés.",
      impressions: "48.2K",
      ctr: "4.1%",
      status: "Actif",
    },
    {
      id: "2",
      title: "Campagne Réseaux Sociaux",
      budget: "75 000 FCFA",
      type: "Social Media",
      description: "Diffusion automatisée de clips courts et extraits dynamiques générés par intelligence artificielle.",
      impressions: "32.8K",
      ctr: "5.6%",
      status: "Optimisé IA",
    },
  ]);

  // États du formulaire
  const [newTitle, setNewTitle] = useState("");
  const [newBudget, setNewBudget] = useState("");
  const [newType, setNewType] = useState("Streaming");
  const [newDescription, setNewDescription] = useState("");

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBudget.trim()) return;

    const createdCampaign: Campaign = {
      id: Date.now().toString(),
      title: newTitle,
      budget: `${newBudget} FCFA`,
      type: newType,
      description: newDescription || "Campagne promotionnelle personnalisée.",
      impressions: "0",
      ctr: "0.0%",
      status: "En attente",
    };

    setCampaigns([createdCampaign, ...campaigns]);
    setIsModalOpen(false);
    setNewTitle("");
    setNewBudget("");
    setNewDescription("");
  };

  // Fonction de suppression d'une campagne par son ID
  const handleDeleteCampaign = (id: string) => {
    setCampaigns(campaigns.filter((camp) => camp.id !== id));
  };

  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-100 overflow-hidden flex flex-col">
      {/* Glow d'arrière-plan */}
      <div className="absolute top-0 right-1/4 w-[700px] h-[350px] bg-gradient-to-tr from-violet-600/15 via-indigo-500/10 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-8 pt-12 pb-24 space-y-12">
        {/* En-tête de la page */}
        <section className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-medium tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>STRATÉGIE & PROMOTIONS IA</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-black tracking-tight">
            Espace{" "}
            <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
              Marketing
            </span>
          </h1>

          <p className="text-sm md:text-base text-zinc-400 max-w-xl mx-auto font-normal leading-relaxed">
            Pilotez vos campagnes publicitaires, analysez la portée de vos morceaux et automatisez vos diffusions musicales.
          </p>
        </section>

        <aside className="rounded-2xl border border-orange-400/20 bg-orange-500/5 p-4 text-sm text-zinc-300">
          <strong className="text-orange-400">
            Version de démonstration
          </strong>
          <p className="mt-2">
            Les campagnes, budgets et statistiques présentés
            sont simulés. Aucune publicité réelle ni dépense
            ne sera déclenchée.
          </p>
        </aside>

        {/* Grille de métriques clés */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 backdrop-blur-sm space-y-2">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium uppercase tracking-wider">Portée Totale</span>
              <TrendingUp className="w-4 h-4 text-violet-400" />
            </div>
            <div className="text-3xl font-bold tracking-tight">124.5 K</div>
            <p className="text-xs text-emerald-400 font-medium">+18.2% ce mois-ci</p>
          </div>

          <div className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 backdrop-blur-sm space-y-2">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium uppercase tracking-wider">Campagnes Actives</span>
              <Megaphone className="w-4 h-4 text-violet-400" />
            </div>
            <div className="text-3xl font-bold tracking-tight">{campaigns.length}</div>
            <p className="text-xs text-zinc-400">Optimisées par IA</p>
          </div>

          <div className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 backdrop-blur-sm space-y-2">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium uppercase tracking-wider">Audience Cible</span>
              <Users className="w-4 h-4 text-violet-400" />
            </div>
            <div className="text-3xl font-bold tracking-tight">45.2 K</div>
            <p className="text-xs text-emerald-400 font-medium">Engagement élevé</p>
          </div>

          <div className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 backdrop-blur-sm space-y-2">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium uppercase tracking-wider">Conversion</span>
              <BarChart3 className="w-4 h-4 text-violet-400" />
            </div>
            <div className="text-3xl font-bold tracking-tight">12.8%</div>
            <p className="text-xs text-emerald-400 font-medium">+3.4% vs n-1</p>
          </div>
        </section>

        {/* Section de gestion des campagnes */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <Globe className="w-5 h-5 text-violet-400" />
              Campagnes en cours
            </h2>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-lg shadow-violet-600/25 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle Campagne</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {campaigns.map((camp) => (
              <div key={camp.id} className="p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800 space-y-4 relative group">
                <div className="flex items-start justify-between">
                  <div>
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
                      camp.status === "Actif" 
                        ? "bg-violet-500/10 text-violet-400 border-violet-500/20" 
                        : camp.status === "Optimisé IA"
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    }`}>
                      {camp.status}
                    </span>
                    <h3 className="text-base font-bold text-zinc-100 mt-2">{camp.title}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-500">Budget : {camp.budget}</span>
                    <button
                      type="button"
                      aria-label="Supprimer"
                      onClick={() => handleDeleteCampaign(camp.id)}
                      className="p-1.5 rounded-lg bg-zinc-800/50 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition-colors cursor-pointer"
                      title="Supprimer la campagne"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {camp.description}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/65 text-xs text-zinc-400">
                  <span>Impressions : {camp.impressions}</span>
                  <span className="text-violet-400 font-medium">CTR : {camp.ctr}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Modal / Formulaire de création de campagne */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <h3 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-violet-400" />
                Créer une nouvelle campagne
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Titre de la campagne</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Lancement Album Vol. 2"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-violet-500 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">Budget (FCFA)</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 100 000"
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-violet-500 transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">Type de campagne</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-violet-500 transition-colors"
                  >
                    <option value="Streaming">Streaming</option>
                    <option value="Social Media">Social Media</option>
                    <option value="Radio / TV">Radio / TV</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Description / Objectif</label>
                <textarea
                  rows={3}
                  placeholder="Détails de la stratégie publicitaire..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-violet-500 transition-colors resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-lg shadow-violet-600/25 transition-all cursor-pointer"
                >
                  Lancer la campagne
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}