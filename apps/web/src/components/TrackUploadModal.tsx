"use client";

import { useState } from "react";
import { X, Upload, Music, Image as ImageIcon, Loader2, Sparkles } from "lucide-react";

interface TrackUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function TrackUploadModal({ isOpen, onClose }: TrackUploadModalProps) {
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("Afrobeat");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const isSubmitting = false;

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(
      "Le depot musical sera active apres integration du controle qualite et du stockage securise."
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl p-6 text-zinc-100 relative animate-in fade-in zoom-in duration-200">
        {/* Bouton de fermeture */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 p-2 rounded-xl bg-zinc-900 border border-zinc-800 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* En-tête */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-orange-600/20 text-orange-400 border border-orange-500/30 flex items-center justify-center">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold tracking-tight">Soumettre un nouveau titre</h3>
            <p className="text-xs text-zinc-400">Importez votre fichier audio et configurez les métadonnées.</p>
          </div>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
              Titre du morceau
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Abidjan Vibes"
              className="w-full px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500 transition text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
              Genre musical
            </label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-orange-500 transition text-sm"
            >
              <option value="Afrobeat">Afrobeat</option>
              <option value="Rap Ivoire">Rap Ivoire</option>
              <option value="Highlife">Highlife</option>
              <option value="World Music">World Music</option>
              <option value="Soul / R&B">Soul / R&B</option>
            </select>
          </div>

          {/* Sélection du fichier Audio */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
              Fichier audio (WAV / FLAC / MP3)
            </label>
            <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-zinc-800 border-dashed rounded-xl cursor-pointer bg-zinc-900/50 hover:bg-zinc-900 transition">
              <div className="flex flex-col items-center justify-center pt-3 pb-3 text-center px-4">
                <Upload className="w-5 h-5 text-orange-400 mb-1" />
                <p className="text-xs text-zinc-300 truncate max-w-xs">
                  {audioFile ? audioFile.name : "Glissez votre fichier audio ici ou cliquez"}
                </p>
              </div>
              <input
                type="file"
                accept=".wav,.flac,.mp3"
                required
                className="hidden"
                onChange={(e) => e.target.files?.[0] && setAudioFile(e.target.files[0])}
              />
            </label>
          </div>

          {/* Sélection de l'image de couverture */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
              Pochette / Cover (Optionnel)
            </label>
            <label className="flex items-center gap-3 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 cursor-pointer hover:border-orange-500/50 transition">
              <ImageIcon className="w-5 h-5 text-zinc-400 shrink-0" />
              <span className="text-xs text-zinc-300 truncate">
                {coverFile ? coverFile.name : "Sélectionner une image de couverture"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && setCoverFile(e.target.files[0])}
              />
            </label>
          </div>

          {/* Indicateur d'optimisation IA */}
          <div className="flex items-center gap-2 p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-300 text-xs">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Le contrôle qualité audio et la validation des droits seront obligatoires avant publication.</span>
          </div>

          {message && (
          <p role="status" className="text-sm text-orange-400">
            {message}
          </p>
        )}

        {/* Boutons d'action */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-sm font-medium transition"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold transition flex items-center gap-2 shadow-lg shadow-orange-600/30 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Publication...
                </>
              ) : (
                "Soumettre pour analyse"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}