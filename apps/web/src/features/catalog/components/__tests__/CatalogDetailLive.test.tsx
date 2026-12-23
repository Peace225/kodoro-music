import "@testing-library/jest-dom";

import {
  render,
  screen,
  fireEvent,
  within,
} from "@testing-library/react";

import { CatalogDetailLive } from "../CatalogDetailLive";

import {
  catalogApi,
  CatalogApiError,
} from "../../services/catalog-api";

import type {
  CatalogReleaseDetail,
  CatalogArtistDetail,
  CatalogRecordingDetail,
} from "../../services/catalog-contract";

jest.mock("../../services/catalog-api", () => ({
  ...jest.requireActual("../../services/catalog-api"),
  catalogApi: {
    release: jest.fn(),
    artist: jest.fn(),
    recording: jest.fn(),
  },
}));

const api = jest.mocked(catalogApi);

const releaseId =
  "99999999-9999-4999-8999-999999999999";

const artistId =
  "88888888-8888-4888-8888-888888888888";

const recordingId =
  "77777777-7777-4777-8777-777777777777";

function pageOf<T>(
  items: T[],
  page = 1,
  hasMore = false
) {
  return {
    items,
    pagination: {
      page,
      limit: 20,
      hasMore,
    },
  };
}

const credit = {
  artist_id: artistId,
  slug: "artiste-qa",
  stage_name: "Artiste QA",
  role: "PRIMARY",
  position: 0,
};

const release: CatalogReleaseDetail["release"] = {
  id: releaseId,
  slug: "album-qa",
  title: "Album QA",
  description: "Description de test",
  type: "ALBUM",
  release_date: "2026-12-17",
  published_at: "2026-12-17T12:00:00.000Z",
  track_count: 1,
};

const recording: CatalogRecordingDetail["recording"] = {
  id: recordingId,
  title: "Piste QA",
  duration_seconds: 185,
  genre_slug: "afro",
  genre_name: "Afro",
};

const releaseDetail: CatalogReleaseDetail = {
  release,
  tracks: pageOf([{
    release_id: releaseId,
    recording_id: recordingId,
    disc_number: 1,
    track_number: 1,
    title: recording.title,
    duration_seconds: 185,
    genre_slug: "afro",
    genre_name: "Afro",
  }]),
  artists: pageOf([credit]),
};

const artistDetail: CatalogArtistDetail = {
  artist: {
    id: artistId,
    slug: "artiste-qa",
    stage_name: "Artiste QA",
    biography: "Biographie de test",
    country_code: "CF",
  },
  releases: pageOf([release]),
};

const recordingDetail: CatalogRecordingDetail = {
  recording,
  artists: pageOf([credit]),
};

describe("Real public music detail pages", () => {
  beforeEach(() => {
    jest.resetAllMocks();

    api.release.mockResolvedValue(releaseDetail);
    api.artist.mockResolvedValue(artistDetail);
    api.recording.mockResolvedValue(recordingDetail);
  });

  test("renders real release metadata", async () => {
    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-qa"
      />
    );

    expect(await screen.findByRole("heading", {
      name: "Album QA",
    })).toBeInTheDocument();

    expect(screen.getByText("Description de test"))
      .toBeInTheDocument();

    expect(screen.getByText("Sortie : 2026-12-17"))
      .toBeInTheDocument();

    expect(api.release).toHaveBeenCalledWith(
      "album-qa",
      { page: 1, limit: 20 },
      expect.any(AbortSignal)
    );
  });

  test.each([
    ["SINGLE", "Single"],
    ["EP", "EP"],
    ["ALBUM", "Album"],
  ] as const)(
    "renders publication type %s",
    async (type, label) => {
      api.release.mockResolvedValue({
        ...releaseDetail,
        release: {
          ...release,
          type,
        },
      });

      render(
        <CatalogDetailLive
          kind="release"
          identifier="album-qa"
        />
      );

      expect(await screen.findByText(label))
        .toBeInTheDocument();
    }
  );

  test("links real recordings from a release", async () => {
    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-qa"
      />
    );

    const link = await screen.findByRole(
      "link",
      { name: /Piste QA/ }
    );

    expect(link).toHaveAttribute(
      "href",
      `/catalog/recordings/${recordingId}`
    );

    expect(screen.getByText("3:05"))
      .toBeInTheDocument();
  });

  test("links real credited artists", async () => {
    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-qa"
      />
    );

    const link = await screen.findByRole(
      "link",
      { name: /Artiste QA/ }
    );

    expect(link).toHaveAttribute(
      "href",
      "/catalog/artists/artiste-qa"
    );
  });

  test("renders a real artist discography", async () => {
    render(
      <CatalogDetailLive
        kind="artist"
        identifier="artiste-qa"
      />
    );

    expect(await screen.findByRole("heading", {
      name: "Artiste QA",
    })).toBeInTheDocument();

    expect(screen.getByText("Biographie de test"))
      .toBeInTheDocument();

    expect(within(screen.getByRole("region",{name:"Discographie"})).getByRole("link", {
      name: /Album QA/,
    })).toHaveAttribute(
      "href",
      "/catalog/releases/album-qa"
    );
  });

  test("renders recording metadata and credits", async () => {
    render(
      <CatalogDetailLive
        kind="recording"
        identifier={recordingId}
      />
    );

    expect(await screen.findByRole("heading", {
      name: "Piste QA",
    })).toBeInTheDocument();

    expect(screen.getByText("3:05"))
      .toBeInTheDocument();

    expect(screen.getByText("Afro"))
      .toBeInTheDocument();

    expect(screen.getByText("Artiste QA"))
      .toBeInTheDocument();
  });

  test("handles nullable recording fields", async () => {
    api.recording.mockResolvedValue({
      recording: {
        ...recording,
        duration_seconds: null,
        genre_name: null,
        genre_slug: null,
      },
      artists: pageOf([]),
    });

    render(
      <CatalogDetailLive
        kind="recording"
        identifier={recordingId}
      />
    );

    expect(await screen.findByText(
      "Durée non renseignée"
    )).toBeInTheDocument();

    expect(screen.getByText(
      "Aucun crédit disponible sur cette page."
    )).toBeInTheDocument();
  });

  test("shows loading before the response", () => {
    api.release.mockImplementation(
      () => new Promise(() => undefined)
    );

    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-qa"
      />
    );

    expect(screen.getByRole("status"))
      .toHaveTextContent(
        "Chargement de la fiche musicale"
      );
  });

  test("handles a genuinely missing release", async () => {
    api.release.mockRejectedValue(
      new CatalogApiError(404)
    );

    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-inexistant"
      />
    );

    expect(await screen.findByRole("alert"))
      .toHaveTextContent(
        "Contenu musical introuvable"
      );

    expect(screen.queryByRole("button", {
      name: "Réessayer",
    })).not.toBeInTheDocument();

    expect(screen.getByRole("link", {
      name: "Retour au catalogue",
    })).toHaveAttribute("href", "/catalog");
  });

  test("supports retry after a backend outage", async () => {
    api.release
      .mockRejectedValueOnce(new CatalogApiError(503))
      .mockResolvedValue(releaseDetail);

    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-qa"
      />
    );

    await screen.findByRole("alert");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Réessayer",
      })
    );

    expect(await screen.findByRole("heading", {
      name: "Album QA",
    })).toBeInTheDocument();
  });

  test("paginates release tracks and credits", async () => {
    api.release
      .mockResolvedValueOnce({
        ...releaseDetail,
        tracks: pageOf(
          releaseDetail.tracks.items,
          1,
          true
        ),
      })
      .mockResolvedValue({
        ...releaseDetail,
        tracks: pageOf([], 2),
        artists: pageOf([], 2),
      });

    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-qa"
      />
    );

    await screen.findByRole("heading", {
      name: "Album QA",
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Page suivante",
      })
    );

    expect(await screen.findByText("Page 2"))
      .toBeInTheDocument();

    expect(api.release).toHaveBeenLastCalledWith(
      "album-qa",
      { page: 2, limit: 20 },
      expect.any(AbortSignal)
    );

    expect(screen.getByRole("button", {
      name: "Page suivante",
    })).toBeDisabled();
  });

  test("does not expose unavailable playback or purchase actions", async () => {
    render(
      <CatalogDetailLive
        kind="release"
        identifier="album-qa"
      />
    );

    await screen.findByRole("heading", {
      name: "Album QA",
    });

    expect(screen.queryByRole("button", {
      name: /acheter|écouter|payer/i,
    })).not.toBeInTheDocument();
  });

  test("aborts pending work on navigation", () => {
    api.recording.mockImplementation(
      () => new Promise(() => undefined)
    );

    const { unmount } = render(
      <CatalogDetailLive
        kind="recording"
        identifier={recordingId}
      />
    );

    const signal = api.recording.mock.calls[0]?.[2];

    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
