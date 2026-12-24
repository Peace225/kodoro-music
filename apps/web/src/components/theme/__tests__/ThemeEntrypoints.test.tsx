import {render,screen,fireEvent} from "@testing-library/react";
import type {ReactNode} from "react";
import {Topbar} from "@/components/layout/Topbar";
import {Navbar} from "@/components/Navbar";
import AuthLayout from "@/features/auth/components/AuthLayout";
import {THEME_KEY} from "../theme-store";
jest.mock("next/navigation",()=>({usePathname:()=>"/"}));
jest.mock("@/features/auth/components/ListenerAccountMenu",()=>({__esModule:true,default:({children}:{children:ReactNode})=><>{children}</>}));
jest.mock("@/features/search/components/GlobalSearch",()=>({GlobalSearch:()=> <input aria-label="Recherche"/>}));
beforeEach(()=>{window.localStorage.clear();document.documentElement.dataset.kodoroTheme="dark";});
test("public topbar offers theme selection without removing sign-in and search",()=>{
 render(<Topbar onMenu={jest.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Activer le mode clair"}));
 expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
 expect(screen.getByRole("link",{name:"Connexion"})).toHaveAttribute("href","/login");
 const panier=screen.getByRole("button",{name:"Panier (0)"});
 fireEvent.click(panier);
 expect(screen.getByRole("link",{name:"Découvrir les titres"})).toHaveAttribute("href","/catalog");
 expect(screen.getByRole("textbox",{name:"Recherche"})).toBeInTheDocument();
});
test("legacy navigation and authentication layout both expose the theme",()=>{
 const view=render(<Navbar/>);
 expect(screen.getByRole("button",{name:"Activer le mode clair"})).toBeInTheDocument();
 view.unmount();
 render(<AuthLayout><p>Formulaire de connexion</p></AuthLayout>);
 expect(screen.getByRole("button",{name:"Activer le mode clair"})).toBeInTheDocument();
 expect(screen.getByText("Formulaire de connexion")).toBeInTheDocument();
});
