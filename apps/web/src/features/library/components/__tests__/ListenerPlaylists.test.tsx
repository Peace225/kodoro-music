import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useListenerAccount, type ListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import PlaylistsRoute from "@/app/library/playlists/page";
import { AddToListenerPlaylist } from "../AddToListenerPlaylist";
import { playlistRequest } from "../../services/listener-playlists-api";
import type { PlaylistRequest } from "../../services/listener-playlists-contract";

jest.mock("@/features/auth/components/ListenerAccountProvider", () => ({ useListenerAccount: jest.fn() }));
jest.mock("../../services/listener-playlists-api", () => ({
  ...jest.requireActual("../../services/listener-playlists-api"),
  playlistRequest: jest.fn(),
}));
type UsedAccount = Pick<ListenerAccount, "status" | "profile">;
const account = jest.mocked(useListenerAccount as () => UsedAccount | null);
const request = jest.mocked(playlistRequest);
const playlistId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const recordingId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const summary = { id: playlistId, name: "Ma playlist", updatedAt: "2026-12-21T22:00:00.000Z", trackCount: 0 };
const detail = { ...summary, tracks: [] };
const signedIn = (userId = "owner"): UsedAccount => ({ status: "authenticated", profile: { userId } as ListenerAccount["profile"] });
beforeEach(() => { account.mockReset().mockReturnValue(signedIn()); request.mockReset(); });

test("guests see a sign-in link and never load private playlists", () => {
  account.mockReturnValue({ status: "guest", profile: null });
  render(<PlaylistsRoute />);
  expect(screen.getByRole("link", { name: /connecte-toi/i })).toHaveAttribute("href","/login");
  expect(request).not.toHaveBeenCalled();
});
test("creates a playlist, opens it, then asks before deleting it", async () => {
  let existing = false;
  request.mockImplementation(async (input: PlaylistRequest) => {
    if (input.action === "LIST") return { items: existing ? [summary] : [] };
    if (input.action === "CREATE") { existing = true; return { id: playlistId }; }
    if (input.action === "DELETE") { existing = false; return { id: playlistId }; }
    return detail;
  });
  render(<PlaylistsRoute />);
  await screen.findByText("Tu n’as pas encore de playlist.");
  fireEvent.change(screen.getByLabelText("Nouvelle playlist"), { target: { value: "Ma playlist" } });
  fireEvent.click(screen.getByRole("button", { name: "Créer" }));
  expect(await screen.findByRole("heading", { name: "Ma playlist" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Supprimer la playlist" }));
  expect(request.mock.calls.some(([input]) => input.action === "DELETE")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));
  expect(await screen.findByText("Playlist supprimée.")).toBeInTheDocument();
  expect(await screen.findByText("Tu n’as pas encore de playlist.")).toBeInTheDocument();
});
test("does not show the former listener's late response after an account change", async () => {
  let finish!: (value: { items: typeof summary[] }) => void;
  request.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce({ items: [] });
  const view = render(<PlaylistsRoute />);
  const former = request.mock.calls[0]?.[1];
  account.mockReturnValue(signedIn("different"));
  view.rerender(<PlaylistsRoute />);
  await screen.findByText("Tu n’as pas encore de playlist.");
  await act(async () => finish({ items: [summary] }));
  expect(former?.aborted).toBe(true);
  expect(screen.queryByRole("button", { name: "Ma playlist (0)" })).not.toBeInTheDocument();
});
test("adds only the public recording on the displayed fiche to the chosen playlist", async () => {
  request.mockResolvedValueOnce({ items: [summary] }).mockResolvedValueOnce({ id: playlistId });
  render(<AddToListenerPlaylist recordingId={recordingId} />);
  fireEvent.click(screen.getByRole("button", { name: "Ajouter à une playlist" }));
  fireEvent.change(await screen.findByLabelText("Choisir une playlist"), { target: { value: playlistId } });
  fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
  await waitFor(() => expect(request).toHaveBeenLastCalledWith({ action: "ADD", playlistId, recordingId }, expect.anything()));
  expect(await screen.findByText("Morceau enregistré dans la playlist.")).toBeInTheDocument();
});
