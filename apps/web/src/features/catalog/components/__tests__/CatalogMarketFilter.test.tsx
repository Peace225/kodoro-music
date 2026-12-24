import {fireEvent,render,screen,within} from "@testing-library/react";
import {useState} from "react";
import {CatalogMarketFilter} from "../CatalogMarketFilter";
import type {MarketFilter} from "../../data/catalog-market";
function Demo(){const [value,setValue]=useState<MarketFilter>("");return <CatalogMarketFilter value={value} onChange={setValue}/>;}
test("flag images supplement readable names; selection and deselection remain accessible",()=>{
 render(<Demo/>);const all=screen.getByRole("button",{name:/Toutes les scènes/});const ci=screen.getByRole("button",{name:/Côte d’Ivoire/});const cf=screen.getByRole("button",{name:/Centrafrique/});
 expect(all).toHaveAttribute("aria-pressed","true");
 expect(within(ci).getByText("Côte d’Ivoire")).toBeInTheDocument();
 expect(ci.querySelector("svg[viewBox='0 0 90 60']")).not.toBeNull();
 expect(cf.querySelector("svg[viewBox='0 0 90 60']")).not.toBeNull();
 fireEvent.click(ci);expect(ci).toHaveAttribute("aria-pressed","true");expect(all).toHaveAttribute("aria-pressed","false");
 fireEvent.click(cf);expect(cf).toHaveAttribute("aria-pressed","true");expect(ci).toHaveAttribute("aria-pressed","false");
 fireEvent.click(all);expect(all).toHaveAttribute("aria-pressed","true");expect(cf).toHaveAttribute("aria-pressed","false");
});

test("compact home filters retain names, flags and accessible selection",()=>{
 const change=jest.fn();render(<CatalogMarketFilter compact value="CI" onChange={change}/>);
 const region=screen.getByRole("region",{name:"Scènes musicales par pays"});
 expect(region).toHaveAttribute("data-compact","true");
 expect(within(region).queryByText("Afrique de l’Ouest")).not.toBeInTheDocument();
 const ci=within(region).getByRole("button",{name:"Côte d’Ivoire"});
 expect(ci).toHaveAttribute("aria-pressed","true");
 expect(ci.querySelector("svg[viewBox='0 0 90 60']")).not.toBeNull();
 fireEvent.click(within(region).getByRole("button",{name:"Centrafrique"}));
 expect(change).toHaveBeenCalledWith("CF");
 expect(within(region).getByRole("button",{name:"Toutes les scènes"})).toBeInTheDocument();
});
