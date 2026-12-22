import { waitFor } from "@testing-library/react";
import { AudioProvider } from "@/context/AudioContext";
import { render, screen, fireEvent } from "@testing-library/react";
import { CatalogPremium as CatalogPage } from "../../features/catalog/components/CatalogPremium";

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
  TrackCard: ({ track }: { track: { title: string; genre?: string } }) => (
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
    { id: "1", title: "Ködörö Anthem", artist: "Ködörö All-Stars", genre: "Afro-fusion" },
    { id: "2", title: "Bangui la Coquette", artist: "Oubangui Vibe", genre: "Rumba centrafricaine" },
  ],
  CATALOG_GENRES: ["Tous", "Afro-fusion", "Rumba centrafricaine"],
}));



// JSDOM ne garantit pas la fin des animations de sortie. Ce test vérifie
// le résultat du filtre, pas l'animation : les cartes sortent immédiatement.
jest.mock("framer-motion", () => ({
  ...jest.requireActual<typeof import("framer-motion")>("framer-motion"),
  AnimatePresence: ({ children }: { children?: import("react").ReactNode }) =>
    children ?? null,
}));

describe("Catalog demonstration compatibility", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("affiche le catalogue premium et ses deux titres", () => {
    render(<CatalogPage />, { wrapper: AudioProvider });

    expect(
      screen.getByRole("heading", {
        name: /Votre univers musical/i,
        level: 1,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Tous les titres",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: /^Afro-fusion/,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: /^Rumba centrafricaine/,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: "Ködörö Anthem",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: "Bangui la Coquette",
      })
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(2);
  });

  it("filtre les titres par genre musical", () => {
    render(<CatalogPage />, { wrapper: AudioProvider });

    const afroFusion = screen.getByRole("button", { name: /^Afro-fusion/ });
    fireEvent.click(afroFusion);

    expect(afroFusion).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("link", { name: "Ködörö Anthem" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Bangui la Coquette" })
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Tous les genres" }));

    expect(afroFusion).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByRole("link", { name: "Bangui la Coquette" })
    ).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("affiche un etat vide pour une recherche inexistante", async () => {
    render(<CatalogPage />, { wrapper: AudioProvider });

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Rechercher dans le catalogue",
      }),
      {
        target: {
          value: "MorceauInexistantXYZ",
        },
      }
    );

    await waitFor(() => {
      expect(
        screen.queryAllByRole("article")
      ).toHaveLength(0);

      expect(
        screen.queryByRole("link", {
          name: "Ködörö Anthem",
        })
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole("link", {
          name: "Bangui la Coquette",
        })
      ).not.toBeInTheDocument();
    });
  });

  it("recherche un titre existant", async () => {
    render(<CatalogPage />, { wrapper: AudioProvider });

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Rechercher dans le catalogue",
      }),
      {
        target: {
          value: "Bangui",
        },
      }
    );

    await waitFor(() => {
      expect(
        screen.getByRole("link", {
          name: "Bangui la Coquette",
        })
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("link", {
          name: "Ködörö Anthem",
        })
      ).not.toBeInTheDocument();
    });
  });

  it("permet de basculer entre grille et liste", () => {
    render(<CatalogPage />, { wrapper: AudioProvider });

    const listButton = screen.getByRole("button", {
      name: "Vue liste",
    });

    fireEvent.click(listButton);

    expect(listButton).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    const gridButton = screen.getByRole("button", {
      name: "Vue grille",
    });

    fireEvent.click(gridButton);

    expect(gridButton).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });
});
