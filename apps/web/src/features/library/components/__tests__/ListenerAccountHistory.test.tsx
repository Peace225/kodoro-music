import { act, fireEvent, render, screen } from "@testing-library/react";
import { useListenerAccount, type ListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import HistoryRoute from "@/app/library/history/page";
import { accountHistory, HistoryApiError } from "../../services/listener-history-api";
import type { HistorySnapshot } from "../../services/listener-history-contract";

jest.mock("@/features/auth/components/ListenerAccountProvider", () => ({ useListenerAccount: jest.fn() }));
jest.mock("../../services/listener-history-api", () => ({ ...jest.requireActual("../../services/listener-history-api"), accountHistory: jest.fn() }));
type UsedAccount = Pick<ListenerAccount,"status"|"profile">;
const account = jest.mocked(useListenerAccount as () => UsedAccount | null);
const request = jest.mocked(accountHistory);
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const enabled = { enabled:true, revision:id, items:[] } as const;
const off: HistorySnapshot = { enabled:false, revision:null, items:[] };
const signIn = (userId = "a"): UsedAccount => ({status:"authenticated",profile:{userId} as ListenerAccount["profile"]});
beforeEach(()=>{ account.mockReset().mockReturnValue(signIn()); request.mockReset(); });

test("does not load history for a visitor",()=>{
  account.mockReturnValue({status:"guest",profile:null});
  render(<HistoryRoute />);
  expect(screen.getByRole("link",{name:/connecte-toi/i})).toHaveAttribute("href","/login");
  expect(request).not.toHaveBeenCalled();
});
test("opt-in is explicit and opt-out asks before deleting history",async()=>{
  request.mockResolvedValueOnce(off).mockResolvedValueOnce({...enabled,items:[]}).mockResolvedValueOnce(off);
  render(<HistoryRoute />);
  fireEvent.click(await screen.findByRole("button",{name:"Activer l’historique"}));
  expect(request).toHaveBeenLastCalledWith({action:"PREFERENCE",enabled:true},expect.anything());
  fireEvent.click(await screen.findByRole("button",{name:"Désactiver l’historique"}));
  expect(request).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button",{name:"Confirmer"}));
  expect(request).toHaveBeenLastCalledWith({action:"PREFERENCE",enabled:false},expect.anything());
  expect(await screen.findByText("Historique désactivé et effacé.")).toBeInTheDocument();
});
test("a late response from an old account is ignored after the account changes",async()=>{
  let finish!: (snapshot:HistorySnapshot)=>void;
  request.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;})).mockResolvedValueOnce(off);
  const view=render(<HistoryRoute />);
  const oldSignal=request.mock.calls[0]?.[1];
  account.mockReturnValue(signIn("b"));
  view.rerender(<HistoryRoute />);
  await screen.findByRole("button",{name:"Activer l’historique"});
  await act(async()=>finish({...enabled,items:[{id,title:"Écoute privée ancienne",playedAt:"2026-12-21T22:00:00Z"}]}));
  expect(oldSignal?.aborted).toBe(true);
  expect(screen.queryByText("Écoute privée ancienne")).not.toBeInTheDocument();
});
test("does not display previous track data after a rejected update with an expired session",async()=>{
  request.mockResolvedValueOnce({...enabled,items:[{id,title:"Titre privé ancien",playedAt:"2026-12-21T22:00:00Z"}]})
    .mockRejectedValueOnce(new HistoryApiError(401));
  render(<HistoryRoute />);
  expect(await screen.findByRole("link",{name:"Titre privé ancien"})).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Effacer l’historique"}));
  fireEvent.click(screen.getByRole("button",{name:"Confirmer"}));
  expect(await screen.findByRole("link",{name:/session expirée/i})).toHaveAttribute("href","/login");
  expect(screen.queryByText("Titre privé ancien")).not.toBeInTheDocument();
});
