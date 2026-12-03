import { render, screen, fireEvent } from "@testing-library/react";
import CatalogPage from "../../app/catalog/page";

// Mock des composants dépendants pour isoler la page
jest.mock("../../components/AISearchInput", () => ({
  AISearchBar: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <input
      data-testid="ai-search-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Rechercher..."
    />
  ),
}));

jest.mock("../../components/TrackCard", () => ({
  TrackCard: ({ track }: { track: any }) => (
    <div data-testid="track-card">{track.title} - {track.genre}</div>
  ),
}));

// Mock du hook audio personnalisé
jest.mock("../../hooks/useAudioPlayer", () => ({
  useAudioPlayer: () => ({
    currentTrack: null,
    isPlaying: false,
    playTrack: jest.fn(),
  }),
}));

// Mock des données pour contrôler l'état initial des tests
jest.mock("../../data/catalogData", () => ({
  INITIAL_TRACKS: [
    { id: "1", title: "Kodoro Anthem", artist: "Kodoro All-Stars", genre: "Afro-fusion" },
    { id: "2", title: "Bangui la Coquette", artist: "Oubangui Vibe", genre: "Rumba RCA" },
  ],
  CATALOG_GENRES: ["Tous", "Afro-fusion", "Rumba RCA"],
}));

describe("CatalogPage Component", () => {
  it("affiche correctement l'en-tête, les genres et la liste complète des morceaux", () => {
    render(<CatalogPage />);

    // Vérifie le titre principal
    expect(screen.getByRole("heading", { name: /Catalogue Musical/i })).toBeInTheDocument();
    
    // Vérifie que les boutons de filtres sont présents
    expect(screen.getByRole("button", { name: "Tous" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Afro-fusion" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rumba RCA" })).toBeInTheDocument();

    // Vérifie que tous les morceaux initiaux s'affichent
    const tracks = screen.getAllByTestId("track-card");
    expect(tracks).toHaveLength(2);
    expect(screen.getByText("Kodoro Anthem - Afro-fusion")).toBeInTheDocument();
    expect(screen.getByText("Bangui la Coquette - Rumba RCA")).toBeInTheDocument();
  });

  it("filtre les morceaux par genre sélectionné", () => {
    render(<CatalogPage />);

    // Clique sur le filtre "Afro-fusion"
    const afroButton = screen.getByRole("button", { name: "Afro-fusion" });
    fireEvent.click(afroButton);

    // Vérifie qu'un seul morceau s'affiche
    const tracks = screen.getAllByTestId("track-card");
    expect(tracks).toHaveLength(1);
    expect(screen.getByText("Kodoro Anthem - Afro-fusion")).toBeInTheDocument();
    expect(screen.queryByText("Bangui la Coquette - Rumba RCA")).not.toBeInTheDocument();
  });

  it("affiche un état vide si aucun morceau ne correspond à la recherche", () => {
    render(<CatalogPage />);

    // Saisit un texte de recherche inexistant
    const searchInput = screen.getByTestId("ai-search-input");
    fireEvent.change(searchInput, { target: { value: "MorceauInexistantXYZ" } });

    // Vérifie le message d'état vide
    expect(screen.getByText(/Aucun morceau ne correspond à vos critères./i)).toBeInTheDocument();
    expect(screen.queryByTestId("track-card")).not.toBeInTheDocument();

    // Teste le bouton de réinitialisation
    const resetButton = screen.getByRole("button", { name: /Réinitialiser les filtres/i });
    fireEvent.click(resetButton);

    // Vérifie que les morceaux réapparaissent
    expect(screen.getAllByTestId("track-card")).toHaveLength(2);
  });
});