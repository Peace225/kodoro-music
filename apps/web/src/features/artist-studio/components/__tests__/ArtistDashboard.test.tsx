import { fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import ArtistDashboardPage from "@/app/dashboard/page";
import { useListenerAccount, type ListenerAccount } from "@/features/auth/components/ListenerAccountProvider";

jest.mock("@/features/auth/components/ListenerAccountProvider", () => ({ useListenerAccount: jest.fn() }));
const account = jest.mocked(useListenerAccount as () => Pick<ListenerAccount, "status" | "profile"> | null);
const profile = { userId: "listener-a", countryCode: "CF" } as ListenerAccount["profile"];
const app = { stageName: "Artiste QA", countryCode: "CF", status: "APPROVED", submittedAt: "2026-12-26T12:00:00.000Z" };
const draftId = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const releaseId = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";
const workspace = { stageName: app.stageName, countryCode: app.countryCode, biography: "Bio privée", drafts: [{ id: draftId, title: "Piste privée" }], releases: [{ id: releaseId, title: "Projet QA", kind: "SINGLE", trackIds: [draftId] }] };
const revenue = { currency:"XAF", pending:"200", available:"6000", reversed:"0", threshold:5000, thresholdReached:true, payoutEnabled:false, items:[], nextCursor:null };
const response = (data: unknown, status = 200) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => data } as Response);
const fetchMock = jest.fn();
const originalFetch = global.fetch;
function serveApproved(rev: unknown = revenue) {
  fetchMock.mockImplementation((url: string) => url.endsWith("/artist-access") ? response({ application: app }) :
    url.endsWith("/artist-account") ? response(workspace) : url.endsWith("/artist-revenue") ? response(rev) : response({}, 404));
}
beforeEach(() => { account.mockReset().mockReturnValue({ status: "authenticated", profile }); fetchMock.mockReset(); global.fetch = fetchMock; });
afterEach(() => { global.fetch = originalFetch; });

test("guest and disabled accounts never request private data", () => {
  account.mockReturnValue({ status: "guest", profile: null });
  const { rerender } = render(<ArtistDashboardPage />);
  expect(screen.getByRole("link",{name:"Se connecter"})).toHaveAttribute("href","/login");
  account.mockReturnValue({status:"disabled",profile:null}); rerender(<ArtistDashboardPage/>);
  expect(screen.getByRole("alert")).toHaveTextContent("indisponible");
  expect(fetchMock).not.toHaveBeenCalled();
});
test.each([null, "PENDING", "REJECTED"])("unapproved status %s cannot load studio or revenue", async status => {
  fetchMock.mockImplementation(() => response({ application: status ? { ...app, status } : null }));
  render(<ArtistDashboardPage/>);
  expect(await screen.findByRole("link",{name:status?"Suivre ma demande":"Demander un accès artiste"})).toHaveAttribute("href","/artist-studio/access");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Mes projets de sortie")).not.toBeInTheDocument();
});
test("approved dashboard reads actual validated data and opens all private project routes",async()=>{
  serveApproved(); render(<ArtistDashboardPage/>);
  expect(await screen.findByRole("heading",{name:"Artiste QA"})).toBeInTheDocument();
  expect(screen.getByText("Projet QA")).toBeInTheDocument();
  expect(screen.getByRole("link",{name:"Droits et revue"})).toHaveAttribute("href","/artist-studio/workspace/reviews/"+releaseId);
  expect(screen.getByRole("link",{name:"Prix"})).toHaveAttribute("href","/artist-studio/workspace/commerce/"+releaseId);
  expect(screen.getByRole("link",{name:"Promotion"})).toHaveAttribute("href","/artist-studio/workspace/promotion/"+releaseId);
  expect(screen.getByRole("link",{name:"Dépôt et analyse"})).toHaveAttribute("href","/artist-studio/workspace/audio/"+draftId);
  expect(screen.getAllByText(/6\s000 FCFA XAF/)).toHaveLength(2);
  expect(screen.getByText("Non disponible")).toBeInTheDocument();
  expect(fetchMock.mock.calls.map(([url, options])=>[url,JSON.parse(options.body)])).toEqual([
    ["/api/local-listener/artist-access",{action:"READ"}],
    ["/api/local-listener/artist-account",{action:"READ"}],
    ["/api/local-listener/artist-revenue",{before:null}]
  ]);
  expect(fetchMock.mock.calls.every(([,options])=>options.cache==="no-store"&&options.credentials==="same-origin")).toBe(true);
});
test("inconsistent workspace identity never exposes private values",async()=>{
  fetchMock.mockImplementation((url:string)=>url.endsWith("/artist-access")?response({application:app}):response({...workspace,stageName:"Autre artiste"}));
  render(<ArtistDashboardPage/>);
  expect(await screen.findByRole("alert")).toHaveTextContent("Aucune donnée privée");
  expect(screen.queryByText("Projet QA")).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
test("missing or malformed financial data does not become a zero balance",async()=>{
  serveApproved({...revenue,payoutEnabled:true});render(<ArtistDashboardPage/>);
  expect(await screen.findByText("Relevé financier indisponible. Aucun montant estimé.")).toBeInTheDocument();
  expect(screen.queryByText(/FCFA XAF/)).not.toBeInTheDocument();
});
test.each([401,403])("revoked permission %s hides all private data even when revenue lookup fails",async status=>{
  fetchMock.mockImplementation((url:string)=>url.endsWith("/artist-access")?response({application:app}):url.endsWith("/artist-account")?response(workspace):response({},status));
  render(<ArtistDashboardPage/>);
  expect(await screen.findByRole("link",{name:status===401?"Se reconnecter":"Vérifier mon accès"})).toBeInTheDocument();
  expect(screen.queryByText("Projet QA")).not.toBeInTheDocument();
});
test("refresh rechecks authorization and clears prior values",async()=>{
  serveApproved();render(<ArtistDashboardPage/>);await screen.findByText("Projet QA");
  fetchMock.mockImplementation(()=>response({application:{...app,status:"REJECTED"}}));
  fireEvent.click(screen.getByRole("button",{name:"Actualiser"}));
  expect(screen.queryByText("Projet QA")).not.toBeInTheDocument();
  expect(await screen.findByText("Demande artiste refusée")).toBeInTheDocument();
});
test("switching account aborts stale private requests",async()=>{
  let resolve!: (value: Response) => void;
  fetchMock.mockImplementationOnce(()=>new Promise<Response>(r=>{resolve=r;}));
  const {rerender}=render(<ArtistDashboardPage/>);
  await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(1));
  const signal=fetchMock.mock.calls[0][1].signal as AbortSignal;
  account.mockReturnValue({status:"authenticated",profile:{...profile!,userId:"listener-b"}});
  fetchMock.mockImplementation(()=>response({application:null}));
  rerender(<ArtistDashboardPage/>);
  expect(signal.aborted).toBe(true);
  expect(await screen.findByText("Deviens artiste sur KÖDÖRÖ")).toBeInTheDocument();
  await act(async()=>{resolve(await response({application:app}));});
  expect(screen.queryByText("Projet QA")).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
