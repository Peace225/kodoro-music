import "@testing-library/jest-dom";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { CatalogLive } from "../CatalogLive";
import CatalogPage from "../../../../app/catalog/page";

import {
  catalogApi,
  CatalogApiError,
} from "../../services/catalog-api";

import type {
  CatalogResponse,
  CatalogRelease,
  CatalogArtist,
  CatalogGenre,
} from "../../services/catalog-contract";

jest.mock("../../services/catalog-api", () => ({
  ...jest.requireActual("../../services/catalog-api"),
  catalogApi: {
    releases: jest.fn(),
    singles: jest.fn(),
    albums: jest.fn(),
    eps: jest.fn(),
    artists: jest.fn(),
    genres: jest.fn(),
  },
}));

const api = jest.mocked(catalogApi);

const release: CatalogRelease = {
  id: "99999999-9999-4999-8999-999999999999",
  slug: "album-qa",
  title: "Album QA",
  description: null,
  type: "ALBUM",
  release_date: null,
  published_at: "2026-12-17T12:00:00.000Z",
  track_count: 8,
};

const artist: CatalogArtist = {
  id: "88888888-8888-4888-8888-888888888888",
  slug: "artist-qa",
  stage_name: "Artiste QA",
  biography: null,
  country_code: "CF",
};

const genre: CatalogGenre = {
  id: "77777777-7777-4777-8777-777777777777",
  slug: "afro",
  name: "Afro",
};

function pageOf<T>(
  items: T[] = [],
  page = 1,
  hasMore = false,
  limit = 20
) {
  return {
    items,
    pagination: {
      page,
      limit,
      hasMore,
    },
  };
}

describe("Real music catalog interface", () => {
  beforeEach(() => {
    jest.resetAllMocks();

    api.releases.mockResolvedValue(
      pageOf<CatalogRelease>()
    );

    api.singles.mockResolvedValue(
      pageOf<CatalogRelease>()
    );

    api.albums.mockResolvedValue(
      pageOf<CatalogRelease>()
    );

    api.eps.mockResolvedValue(
      pageOf<CatalogRelease>()
    );

    api.artists.mockResolvedValue(
      pageOf<CatalogArtist>()
    );

    api.genres.mockResolvedValue(
      pageOf<CatalogGenre>([], 1, false, 12)
    );
  });

  test("the public catalog page uses the real API", async () => {
    render(<CatalogPage />);

    expect(await screen.findByText(
      "Aucune publication disponible pour le moment."
    )).toBeInTheDocument();

    expect(api.releases).toHaveBeenCalledWith(
      { page: 1, limit: 20 },
      expect.any(AbortSignal)
    );
  });

  test("shows a genuine empty catalog", async () => {
    render(<CatalogLive />);

    expect(await screen.findByText(
      "Aucune publication disponible pour le moment."
    )).toBeInTheDocument();

    expect(screen.queryByText("Album QA"))
      .not.toBeInTheDocument();
  });

  test("shows loading separately from empty results", async () => {
    api.releases.mockImplementation(
      () => new Promise(() => undefined)
    );

    render(<CatalogLive />);

    expect(
      screen.getByText("Chargement du catalogue…")
    ).toBeInTheDocument();

    expect(screen.queryByText(
      "Aucune publication disponible pour le moment."
    )).not.toBeInTheDocument();

    expect(await screen.findByText(
      "Aucun genre disponible."
    )).toBeInTheDocument();
  });

  test("renders an API release", async () => {
    api.releases.mockResolvedValue(
      pageOf([release])
    );

    render(<CatalogLive />);

    expect(await screen.findByText("Album QA"))
      .toBeInTheDocument();

    expect(screen.getByText("8 piste(s)"))
      .toBeInTheDocument();

    expect(screen.queryByRole("button", {
      name: /acheter|écouter/i,
    })).not.toBeInTheDocument();
  });

  test.each([
    ["Singles", "singles"],
    ["EP", "eps"],
    ["Albums", "albums"],
  ] as const)(
    "loads the real %s endpoint",
    async (label, method) => {
      render(<CatalogLive />);

      await screen.findByText(
        "Aucune publication disponible pour le moment."
      );

      fireEvent.click(
        screen.getByRole("button", { name: label })
      );

      await waitFor(() => {
        expect(api[method]).toHaveBeenCalledWith(
          { page: 1, limit: 20 },
          expect.any(AbortSignal)
        );
      });
    }
  );

  test("loads artists directly from the API", async () => {
    api.artists.mockResolvedValue(
      pageOf([artist])
    );

    render(<CatalogLive />);

    fireEvent.click(
      screen.getByRole("button", { name: "Artistes" })
    );

    expect(await screen.findByText("Artiste QA"))
      .toBeInTheDocument();
  });

  test("uses a real genre slug for filtering", async () => {
    api.genres.mockResolvedValue(
      pageOf([genre], 1, false, 12)
    );

    render(<CatalogLive />);

    fireEvent.click(
      await screen.findByRole(
        "button",
        { name: "Afro" }
      )
    );

    await waitFor(() => {
      expect(api.releases).toHaveBeenLastCalledWith(
        {
          page: 1,
          limit: 20,
          genre: "afro",
        },
        expect.any(AbortSignal)
      );
    });
  });

  test("submits a trimmed music search", async () => {
    render(<CatalogLive />);

    fireEvent.change(
      screen.getByLabelText("Rechercher dans le catalogue"),
      { target: { value: "  afro  " } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Rechercher" })
    );

    await waitFor(() => {
      expect(api.releases).toHaveBeenLastCalledWith(
        {
          page: 1,
          limit: 20,
          q: "afro",
        },
        expect.any(AbortSignal)
      );
    });

    expect(await screen.findByText(
      "Aucun résultat pour ces filtres."
    )).toBeInTheDocument();
  });

  test("rejects a one-character search", async () => {
    render(<CatalogLive />);

    await screen.findByText(
      "Aucune publication disponible pour le moment."
    );

    fireEvent.change(
      screen.getByLabelText("Rechercher dans le catalogue"),
      { target: { value: "a" } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Rechercher" })
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Saisissez au moins deux caractères."
    );

    expect(api.releases).toHaveBeenCalledTimes(1);
  });

  test("supports grid and list views", async () => {
    render(<CatalogLive />);

    await screen.findByText(
      "Aucune publication disponible pour le moment."
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Vue liste" })
    );

    expect(
      screen.getByRole("button", { name: "Vue liste" })
    ).toHaveAttribute("aria-pressed", "true");

    expect(
      screen.getByRole("button", { name: "Vue grille" })
    ).toHaveAttribute("aria-pressed", "false");
  });

  test("uses server pagination", async () => {
    api.releases
      .mockResolvedValueOnce(pageOf([release], 1, true))
      .mockResolvedValue(pageOf<CatalogRelease>([], 2));

    render(<CatalogLive />);

    await screen.findByText("Album QA");

    fireEvent.click(
      screen.getByRole("button", { name: "Page suivante" })
    );

    expect(await screen.findByText("Page 2"))
      .toBeInTheDocument();

    expect(api.releases).toHaveBeenLastCalledWith(
      { page: 2, limit: 20 },
      expect.any(AbortSignal)
    );

    expect(
      screen.getByRole("button", { name: "Page suivante" })
    ).toBeDisabled();
  });

  test("reports backend failure without mock music", async () => {
    api.releases.mockRejectedValue(
      new CatalogApiError(503)
    );

    render(<CatalogLive />);

    expect(await screen.findByRole("alert"))
      .toHaveTextContent(
        "Catalogue musical temporairement indisponible."
      );

    expect(screen.queryByText("Album QA"))
      .not.toBeInTheDocument();
  });

  test("allows retry after a backend failure", async () => {
    api.releases
      .mockRejectedValueOnce(new CatalogApiError(503))
      .mockResolvedValue(pageOf([release]));

    render(<CatalogLive />);

    await screen.findByRole("alert");

    fireEvent.click(
      screen.getByRole("button", { name: "Réessayer" })
    );

    expect(await screen.findByText("Album QA"))
      .toBeInTheDocument();
  });

  test("ignores stale responses after changing category", async () => {
    let resolveOld:
      (value: CatalogResponse<"releases">) => void =
        () => undefined;

    api.releases.mockImplementationOnce(
      () => new Promise((resolve) => {
        resolveOld = resolve;
      })
    );

    api.albums.mockResolvedValue(
      pageOf([release])
    );

    render(<CatalogLive />);

    fireEvent.click(
      screen.getByRole("button", { name: "Albums" })
    );

    await screen.findByText("Album QA");

    await act(async () => {
      resolveOld(pageOf([{
        ...release,
        title: "Ancien résultat QA",
      }]));
    });

    expect(screen.queryByText("Ancien résultat QA"))
      .not.toBeInTheDocument();

    expect(screen.getByText("Album QA"))
      .toBeInTheDocument();

    expect(
      api.releases.mock.calls[0]?.[1]?.aborted
    ).toBe(true);
  });

  test("keeps the catalog available if genres fail", async () => {
    api.genres.mockRejectedValue(
      new CatalogApiError(503)
    );

    api.releases.mockResolvedValue(
      pageOf([release])
    );

    render(<CatalogLive />);

    expect(await screen.findByText("Album QA"))
      .toBeInTheDocument();

    expect(await screen.findByText(
      "Genres temporairement indisponibles."
    )).toBeInTheDocument();
  });
});

test("public catalogue forwards market filters to artists and releases",async()=>{
 api.releases.mockResolvedValue(pageOf<CatalogRelease>());api.genres.mockResolvedValue(pageOf<CatalogGenre>([],1,false,12));api.artists.mockResolvedValue(pageOf<CatalogArtist>());
 render(<CatalogLive/>);
 fireEvent.click(screen.getByRole("button",{name:/Côte d’Ivoire/}));
 await waitFor(()=>expect(api.releases).toHaveBeenLastCalledWith({page:1,limit:20,country:"CI"},expect.any(AbortSignal)));
 fireEvent.click(screen.getByRole("button",{name:"Artistes"}));
 await waitFor(()=>expect(api.artists).toHaveBeenLastCalledWith({page:1,limit:20,country:"CI"},expect.any(AbortSignal)));
});
