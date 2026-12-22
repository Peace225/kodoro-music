import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import FavoritesRoute from "@/app/library/favorites/page";
import { CatalogDetailLive } from "@/features/catalog/components/CatalogDetailLive";
import { catalogApi } from "@/features/catalog/services/catalog-api";
import { useListenerAccount, type ListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { getListenerFavoriteStatus, listListenerFavorites, ListenerFavoritesApiError, setListenerFavorite } from "../../services/listener-favorites-api";
import { ListenerFavoriteButton } from "../ListenerFavoriteButton";

jest.mock("@/features/auth/components/ListenerAccountProvider", () => ({ useListenerAccount: jest.fn() }));
jest.mock("../../services/listener-favorites-api", () => ({
  ...jest.requireActual("../../services/listener-favorites-api"),
  getListenerFavoriteStatus: jest.fn(),
  listListenerFavorites: jest.fn(),
  setListenerFavorite: jest.fn(),
}));

jest.mock("@/features/catalog/services/catalog-api", () => ({ catalogApi: { release: jest.fn(), artist: jest.fn(), recording: jest.fn() } }));

// These components only consume this slice of the provider contract.
type FavoritesAccount = Pick<ListenerAccount, "status" | "profile" | "refresh">;
const account = jest.mocked(useListenerAccount as () => FavoritesAccount | null);
const list = jest.mocked(listListenerFavorites);
const status = jest.mocked(getListenerFavoriteStatus);
const set = jest.mocked(setListenerFavorite);
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const releaseId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const favoritedAt = "2026-12-21T12:00:00.000Z";
const recording = { id, title: "Titre QA", favoritedAt, durationSeconds: 120, genreName: null };
const release = { id: releaseId, title: "Sortie QA", favoritedAt, slug: "sortie-qa", type: "ALBUM" as const };
const signedIn = (userId = "qa-a"): FavoritesAccount => ({
  status: "authenticated",
  profile: { userId } as ListenerAccount["profile"],
  refresh: jest.fn(async () => {}),
});

beforeEach(() => { jest.resetAllMocks(); account.mockReturnValue(signedIn()); });

test("the real favorites route does not ask for private data without a session", () => {
  account.mockReturnValue({ ...signedIn(), status: "guest", profile: null });
  render(<FavoritesRoute />);
  expect(screen.getByRole("link", { name: /connecte-toi/i })).toHaveAttribute("href", "/login");
  expect(list).not.toHaveBeenCalled();
});

test("lists published favorites by type and links to their detail pages", async () => {
  list.mockResolvedValueOnce({ kind: "RECORDING", items: [recording], hasMore: false })
      .mockResolvedValueOnce({ kind: "RELEASE", items: [release], hasMore: false });
  render(<FavoritesRoute />);
  expect(await screen.findByRole("link", { name: "Titre QA" })).toHaveAttribute("href", "/catalog/recordings/" + id);
  fireEvent.click(screen.getByRole("button", { name: "Sorties" }));
  expect(await screen.findByRole("link", { name: "Sortie QA" })).toHaveAttribute("href", "/catalog/releases/sortie-qa");
  expect(screen.queryByText("Titre QA")).not.toBeInTheDocument();
  expect(list).toHaveBeenLastCalledWith("RELEASE", 1, 20, expect.anything());
});

test("deletes only the selected favorite and reloads from the server", async () => {
  list.mockResolvedValueOnce({ kind: "RECORDING", items: [recording], hasMore: false })
    .mockResolvedValueOnce({ kind: "RECORDING", items: [], hasMore: false });
  set.mockResolvedValue({ isFavorite: false });
  render(<FavoritesRoute />);
  fireEvent.click(await screen.findByRole("button", { name: "Retirer Titre QA des favoris" }));
  expect(set).toHaveBeenCalledWith("RECORDING", id, false, expect.anything());
  expect(await screen.findByText("Tu n’as pas encore de morceau favori.")).toBeInTheDocument();
});

test("a previous account's pending response is ignored after changing accounts", async () => {
  let completeA!: (value: Awaited<ReturnType<typeof listListenerFavorites>>) => void;
  list.mockReturnValueOnce(new Promise(resolve => { completeA = resolve; }))
      .mockResolvedValueOnce({ kind: "RECORDING", items: [], hasMore: false });
  const view = render(<FavoritesRoute />);
  const signalA = list.mock.calls[0]?.[3];
  account.mockReturnValue(signedIn("qa-b"));
  view.rerender(<FavoritesRoute />);
  await screen.findByText("Tu n’as pas encore de morceau favori.");
  await act(async () => completeA({ kind: "RECORDING", items: [recording], hasMore: false }));
  expect(signalA?.aborted).toBe(true);
  expect(screen.queryByText("Titre QA")).not.toBeInTheDocument();
});

test("expired session is not shown as an empty library", async () => {
  list.mockRejectedValue(new ListenerFavoritesApiError(401));
  render(<FavoritesRoute />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Ta session a expiré");
  expect(screen.queryByText("Tu n’as pas encore de morceau favori.")).not.toBeInTheDocument();
});

test("public release button confirms state using the API", async () => {
  status.mockResolvedValue({ isFavorite: false });
  set.mockResolvedValue({ isFavorite: true });
  render(<ListenerFavoriteButton kind="RELEASE" targetId={releaseId} title="Sortie QA" />);
  const add = await screen.findByRole("button", { name: "Ajouter aux favoris : Sortie QA" });
  await waitFor(() => expect(add).toBeEnabled());
  fireEvent.click(add);
  expect(set).toHaveBeenCalledWith("RELEASE", releaseId, true, expect.anything());
  expect(await screen.findByRole("button", { name: "Retirer des favoris : Sortie QA" })).toHaveAttribute("aria-pressed", "true");
});

test("an ambiguous write failure forces a fresh status before retry", async () => {
  status.mockResolvedValueOnce({ isFavorite: false }).mockResolvedValueOnce({ isFavorite: true });
  set.mockRejectedValue(new ListenerFavoritesApiError(503));
  render(<ListenerFavoriteButton kind="RECORDING" targetId={id} title="Titre QA" />);
  const add = await screen.findByRole("button", { name: "Ajouter aux favoris : Titre QA" });
  await waitFor(() => expect(add).toBeEnabled());
  fireEvent.click(add);
  expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de synchroniser");
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("button", { name: "Retirer des favoris : Titre QA" })).toHaveAttribute("aria-pressed", "true");
  expect(set).toHaveBeenCalledTimes(1);
  expect(status).toHaveBeenCalledTimes(2);
});

test("demo IDs never reach the real favorites API", () => {
  render(<ListenerFavoriteButton kind="RECORDING" targetId="demo-1" title="Démo" />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(status).not.toHaveBeenCalled();
});

test("public detail binds release slug to the real release UUID and recording detail to its own UUID", async () => {
  const api = jest.mocked(catalogApi);
  const pagination = { page: 1, limit: 20, hasMore: false };
  const emptyPage = { items: [], pagination };
  api.release.mockResolvedValue({ release: {
    id: releaseId, slug: release.slug, title: release.title, type: release.type,
    description: null, release_date: null, published_at: favoritedAt, track_count: 0,
  }, tracks: emptyPage, artists: emptyPage });
  api.recording.mockResolvedValue({ recording: {
    id, title: recording.title, duration_seconds: 120, genre_slug: null, genre_name: null,
  }, artists: emptyPage });
  status.mockResolvedValue({ isFavorite: false });
  const view = render(<CatalogDetailLive kind="release" identifier={release.slug} />);
  const releaseButton = await screen.findByRole("button", { name: "Ajouter aux favoris : Sortie QA" });
  await waitFor(() => expect(releaseButton).toBeEnabled());
  expect(status).toHaveBeenCalledWith("RELEASE", releaseId, expect.anything());
  view.unmount();
  render(<CatalogDetailLive kind="recording" identifier={id} />);
  const recordingButton = await screen.findByRole("button", { name: "Ajouter aux favoris : Titre QA" });
  await waitFor(() => expect(recordingButton).toBeEnabled());
  expect(status).toHaveBeenCalledWith("RECORDING", id, expect.anything());
});
