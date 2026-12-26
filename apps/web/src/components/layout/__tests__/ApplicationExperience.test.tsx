import {render,screen} from "@testing-library/react";
import {usePathname} from "next/navigation";
import {ApplicationExperience} from "../ApplicationExperience";
import type {ReactNode} from "react";
jest.mock("next/navigation",()=>({usePathname:jest.fn()}));
jest.mock("@/context/AudioContext",()=>({AudioProvider:({children}:{children:ReactNode})=><div data-testid="public-audio-provider">{children}</div>}));
jest.mock("@/components/GlobalAudioPlayerBar",()=>({GlobalAudioPlayerBar:()=> <div>Lecteur global</div>}));
jest.mock("@/components/layout/PlatformShell",()=>({PlatformShell:({children}:{children:ReactNode})=><div><p>Navigation auditeur</p>{children}</div>}));
jest.mock("@/components/social/ToastProvider",()=>({ToastProvider:({children}:{children:ReactNode})=><>{children}</>}));
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({ListenerAccountProvider:({children}:{children:ReactNode})=><div data-testid="listener-context">{children}</div>}));
jest.mock("@/features/privacy/components/PrivacyConsent",()=>({PrivacyConsent:()=> <div>Consentement d’écoute</div>}));
jest.mock("@/components/layout/ProfessionalWorkspaceShell",()=>({ProfessionalWorkspaceShell:({children}:{children:ReactNode})=><div><p>Navigation professionnelle</p>{children}</div>}));
const path=jest.mocked(usePathname);
test.each(["/admin","/admin/staff"] )("admin path %s is isolated from all public providers",value=>{
 path.mockReturnValue(value);render(<ApplicationExperience listenerEnabled={true}><h1>Staff</h1></ApplicationExperience>);
 expect(screen.getByRole("heading",{name:"Staff"})).toBeInTheDocument();
 expect(screen.queryByText("Navigation auditeur")).not.toBeInTheDocument();
 expect(screen.queryByText("Lecteur global")).not.toBeInTheDocument();
 expect(screen.queryByText("Consentement d’écoute")).not.toBeInTheDocument();
 expect(screen.queryByTestId("listener-context")).not.toBeInTheDocument();
});
test.each(["/catalog","/","/administration"] )("regular route %s preserves the public shell",value=>{
 path.mockReturnValue(value);render(<ApplicationExperience listenerEnabled={true}><h1>Public</h1></ApplicationExperience>);
 expect(screen.getByText("Navigation auditeur")).toBeInTheDocument();
 expect(screen.getByText("Lecteur global")).toBeInTheDocument();
 expect(screen.getByText("Consentement d’écoute")).toBeInTheDocument();
 expect(screen.getByTestId("listener-context")).toBeInTheDocument();
});

test.each(["/dashboard","/artist-studio/access","/artist-studio/workspace","/artist-studio/workspace/audio/abc","/business/professional","/business/organization"])("workspace %s isolates the layout but keeps the verified listener session",value=>{
 path.mockReturnValue(value);render(<ApplicationExperience listenerEnabled={true}><h1>Workspace</h1></ApplicationExperience>);
 expect(screen.getByText("Navigation professionnelle")).toBeInTheDocument();
 expect(screen.queryByText("Navigation auditeur")).not.toBeInTheDocument();
 expect(screen.queryByText("Lecteur global")).not.toBeInTheDocument();
 expect(screen.queryByTestId("public-audio-provider")).not.toBeInTheDocument();
 expect(screen.getByTestId("listener-context")).toBeInTheDocument();
 expect(screen.getByText("Consentement d’écoute")).toBeInTheDocument();
});
test.each(["/business","/business/community","/artist-studio","/business/professional-preview"])("public pole %s is not accidentally hidden",value=>{
 path.mockReturnValue(value);render(<ApplicationExperience listenerEnabled={true}><h1>Public</h1></ApplicationExperience>);
 expect(screen.getByText("Navigation auditeur")).toBeInTheDocument();
 expect(screen.getByText("Lecteur global")).toBeInTheDocument();
});
