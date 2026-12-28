import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {StaffDashboardPage} from "../StaffDashboard";
jest.mock("framer-motion",()=>{
 const cache=new Map<string,unknown>();
 return {
  useReducedMotion:()=>true,
  motion:new Proxy({}, {get:(_target,tag:string)=>{
   if(!cache.has(tag))cache.set(tag,function MockMotion({initial,animate,exit,transition,...props}:Record<string,unknown>){void initial;void animate;void exit;void transition;return require("react").createElement(tag,props);});
   return cache.get(tag);
  }}),
  AnimatePresence:({children}: {children:unknown})=>children,
 };
});
const token="AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const report={label:"qa-staff",role:"SUPER_ADMIN",staffMembers:[{label:"qa-staff",role:"SUPER_ADMIN",enabled:true}],currency:"XAF",services:[
 {service:"ASSISTED_PUBLICATION",amount:500,days:null,revision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"},{service:"BOOST_7D",amount:1500,days:7,revision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"},{service:"CAMPAIGN_30D",amount:2500,days:30,revision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"}
],requests:[],drafts:[],priceEditingEnabled:true,audioUploadEnabled:false,publicationEnabled:false};
const backend=jest.fn(),native=globalThis.fetch;
const response=(status:number,value:unknown=null)=>({status,ok:status>=200&&status<300,json:async()=>value});
beforeEach(()=>{backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;});
test("only staff login reveals prices and private dashboard",async()=>{
 backend.mockResolvedValueOnce(response(401)).mockResolvedValueOnce(response(200,{label:"qa-staff"})).mockResolvedValueOnce(response(200,report));
 render(<StaffDashboardPage/>);
 expect(await screen.findByRole("heading",{name:"Accès staff distinct"})).toBeInTheDocument();
 expect(screen.queryByText("500 FCFA")).not.toBeInTheDocument();
 fireEvent.change(screen.getByLabelText("Clé staff"),{target:{value:token}});
 fireEvent.click(screen.getByRole("button",{name:"Se connecter"}));
 expect(await screen.findByText("500 FCFA")).toBeInTheDocument();
 expect(screen.getByText(/1\s500 FCFA/)).toBeInTheDocument();
 expect(screen.getByText(/2\s500 FCFA/)).toBeInTheDocument();
 expect(screen.getByText("Aucun brouillon artiste.")).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/publier|ajouter audio|modifier tarif/i})).not.toBeInTheDocument();
});
test("logout clears staff metadata",async()=>{
 backend.mockResolvedValueOnce(response(200,report)).mockResolvedValueOnce(response(200,{done:true}));
 render(<StaffDashboardPage/>);
 fireEvent.click(await screen.findByRole("button",{name:"Déconnexion staff"}));
 await waitFor(()=>expect(screen.queryByText("500 FCFA")).not.toBeInTheDocument());
 expect(await screen.findByRole("heading",{name:"Accès staff distinct"})).toBeInTheDocument();
});

test("admin navigation appears only after staff authentication",async()=>{
 backend.mockResolvedValueOnce(response(200,report));
 render(<StaffDashboardPage/>);
 const nav=await screen.findByRole("navigation",{name:"Navigation admin"});
 expect(nav).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Tarifs"}));
 expect(await screen.findByRole("heading",{name:"Tarifs des services"})).toBeInTheDocument();
 expect(screen.queryByRole("heading",{name:"Audios des artistes"})).not.toBeInTheDocument();
});

test("public home link is available before login but staff sidebar is not",async()=>{
 backend.mockResolvedValueOnce(response(401));
 render(<StaffDashboardPage/>);
 expect(await screen.findByRole("link",{name:"Retour à l’accueil"})).toHaveAttribute("href","/");
 expect(screen.queryByRole("navigation",{name:"Navigation admin"})).not.toBeInTheDocument();
});
test("sidebar groups business areas and mobile menu closes on selection",async()=>{
 backend.mockResolvedValueOnce(response(200,report));
 render(<StaffDashboardPage/>);
 const nav=await screen.findByRole("navigation",{name:"Navigation admin"});
 expect(nav).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Artistes & projets"})).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Publications officielles"})).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Accès staff"})).toBeInTheDocument();
 const menu=screen.getByRole("button",{name:"Menu administration"});
 fireEvent.click(menu);expect(menu).toHaveAttribute("aria-expanded","true");
 fireEvent.click(screen.getByRole("button",{name:"Publications officielles"}));
 expect(menu).toHaveAttribute("aria-expanded","false");
 expect(await screen.findByRole("heading",{name:"Publications officielles",level:2})).toBeInTheDocument();
 expect(screen.getByRole("link",{name:"Retour à l’accueil"})).toHaveAttribute("href","/");
});
test("audio staff sees only its permitted navigation and no member directory",async()=>{
 backend.mockResolvedValueOnce(response(200,{...report,role:"AUDIO_MANAGER",staffMembers:[],services:[],priceEditingEnabled:false}));
 render(<StaffDashboardPage/>);
 expect(await screen.findByRole("navigation",{name:"Navigation admin"})).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Audios"})).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Tarifs"})).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Promotion"})).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Ventes & trésorerie"})).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Commissions & répartition"})).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Marchés & devises"})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Accès staff"}));
 expect(screen.queryByRole("button",{name:"Créer le compte staff"})).not.toBeInTheDocument();
});
test("super-admin can create a staff member with one role and see the key once",async()=>{
 backend.mockResolvedValueOnce(response(200,report)).mockResolvedValueOnce(response(200,{member:{label:"studio-audio",role:"AUDIO_MANAGER",enabled:true},accessKey:token}));
 render(<StaffDashboardPage/>);
 fireEvent.click(await screen.findByRole("button",{name:"Accès staff"}));
 fireEvent.change(screen.getByLabelText("Identifiant collaborateur"),{target:{value:"studio-audio"}});
 fireEvent.change(screen.getByLabelText("Rôle"),{target:{value:"AUDIO_MANAGER"}});
 fireEvent.click(screen.getByRole("button",{name:"Créer le compte staff"}));
 expect(await screen.findByLabelText("Nouvelle clé staff")).toHaveValue(token);
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"CREATE",label:"studio-audio",role:"AUDIO_MANAGER"});
 fireEvent.click(screen.getByRole("button",{name:"Fermer et effacer la clé"}));
 expect(screen.queryByLabelText("Nouvelle clé staff")).not.toBeInTheDocument();
 expect(screen.getByText("studio-audio")).toBeInTheDocument();
});
test("super-admin changes only a future service tariff",async()=>{
 const confirm=jest.spyOn(window,"confirm").mockReturnValue(true);
 backend.mockResolvedValueOnce(response(200,report)).mockResolvedValueOnce(response(200,{service:"BOOST_7D",amount:1200,days:7,revision:"dddddddd-dddd-4ddd-8ddd-dddddddddddd"}));
 try{
  render(<StaffDashboardPage/>);
  fireEvent.click(await screen.findByRole("button",{name:"Tarifs"}));
  fireEvent.change(screen.getByLabelText("Prix Boost de visibilité"),{target:{value:"1200"}});
  const button=screen.getAllByRole("button",{name:"Enregistrer le tarif"})[1]!;
  expect(button).toBeEnabled();fireEvent.click(button);
  expect(await screen.findByText(/1\s200 FCFA/)).toBeInTheDocument();
  expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"UPDATE_TARIFF",service:"BOOST_7D",amount:1200,expectedRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"});
 }finally{confirm.mockRestore();}
});


test("finance role sees finance and tariffs, never artist moderation",async()=>{
 const summary={currency:"XAF",simulation:{offersEnabled:"0",purchases:"0",activeRights:"0",simulatedGross:"0",charged:"0"},ledger:{sales:"0",reversed:"0",gross:"0",fees:"0",taxes:"0",commission:"0",artistNet:"0",pending:"0",available:"0"},unverifiedBeneficiaries:"0",withdrawalThreshold:5000,paymentEnabled:false,payoutEnabled:false};
 backend.mockResolvedValueOnce(response(200,{...report,role:"FINANCE_MANAGER",staffMembers:[],requests:[],drafts:[],priceEditingEnabled:false})).mockResolvedValueOnce(response(200,summary));
 render(<StaffDashboardPage/>);
 fireEvent.click(await screen.findByRole("button",{name:"Ventes & trésorerie"}));
 expect(await screen.findByRole("region",{name:"Achats de démonstration"})).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Artistes & projets"})).not.toBeInTheDocument();
 expect(backend.mock.calls[1][0]).toBe("/api/local-staff/finance");
 expect(screen.queryByRole("button",{name:"Commissions & répartition"})).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Marchés & devises"})).not.toBeInTheDocument();
});

test("only super-admin has central policy navigation",async()=>{
 backend.mockResolvedValueOnce(response(200,report)).mockResolvedValueOnce(response(200,{currency:"XAF",mode:"LOCAL_PLANNING",paymentEnabled:false,payoutEnabled:false,history:[{version:1,platformPercent:20,artistPercent:80,withdrawalThreshold:5000,recordedAt:"2026-12-24T14:35:00.000Z",recordedBy:"Initialisation"}]}));
 render(<StaffDashboardPage/>);
 fireEvent.click(await screen.findByRole("button",{name:"Commissions & répartition"}));
 expect(await screen.findByLabelText("Commission KÖDÖRÖ (%)")).toHaveValue(20);
 expect(backend.mock.calls[1][0]).toBe("/api/local-staff/commission");
});

test("market registry is visible to super-admin and currencies remain separate",async()=>{
 backend.mockResolvedValueOnce(response(200,report));render(<StaffDashboardPage/>);
 fireEvent.click(await screen.findByRole("button",{name:"Marchés & devises"}));
 expect(await screen.findByRole("heading",{name:"Stratégie multi-pays"})).toBeInTheDocument();
 expect(screen.getByRole("heading",{name:"Côte d’Ivoire"})).toBeInTheDocument();
 expect(screen.getByRole("heading",{name:"Centrafrique"})).toBeInTheDocument();
 expect(screen.getByText(/Ventes et retraits XOF en préparation/)).toBeInTheDocument();
});

test("only super-admin can open the new global supervision section",async()=>{
 backend.mockResolvedValueOnce(response(200,report)).mockResolvedValueOnce(response(503));
 const view=render(<StaffDashboardPage/>);
 fireEvent.click(await screen.findByRole("button",{name:"Supervision globale"}));
 expect(await screen.findByRole("heading",{name:"Tour de contrôle KÖDÖRÖ"})).toBeInTheDocument();
 expect(backend.mock.calls.some(([url])=>url==="/api/local-staff/supervision")).toBe(true);
 view.unmount();backend.mockReset().mockResolvedValueOnce(response(200,{...report,role:"ARTIST_MANAGER",staffMembers:[],services:[],priceEditingEnabled:false}));
 render(<StaffDashboardPage/>);await screen.findByRole("navigation",{name:"Navigation admin"});
 expect(screen.queryByRole("button",{name:"Supervision globale"})).not.toBeInTheDocument();
 expect(backend.mock.calls.some(([url])=>url==="/api/local-staff/supervision")).toBe(false);
});

test("super-admin alone sees the intelligence section and reads its own route",async()=>{
 backend.mockResolvedValueOnce(response(200,report)).mockResolvedValueOnce(response(503));
 const view=render(<StaffDashboardPage/>);
 fireEvent.click(await screen.findByRole("button",{name:"KÖDÖRÖ AI · Confiance"}));
 expect(await screen.findByRole("heading",{name:"KÖDÖRÖ AI · Centre de confiance"})).toBeInTheDocument();
 expect(backend.mock.calls.some(([url])=>url==="/api/local-staff/intelligence")).toBe(true);
 view.unmount();backend.mockReset().mockResolvedValueOnce(response(200,{...report,role:"ARTIST_MANAGER",staffMembers:[],services:[],priceEditingEnabled:false}));
 render(<StaffDashboardPage/>);await screen.findByRole("navigation",{name:"Navigation admin"});
 expect(screen.queryByRole("button",{name:"KÖDÖRÖ AI · Confiance"})).not.toBeInTheDocument();
 expect(backend.mock.calls.some(([url])=>url==="/api/local-staff/intelligence")).toBe(false);
});
