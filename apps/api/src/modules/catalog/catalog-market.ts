/* Discovery market is not billing country. Never infer payment currency from this filter. */
export const CATALOG_MARKETS={
 CF:{country:"CF",name:"Centrafrique",region:"Afrique centrale",currency:"XAF",locale:"fr-CF",timezone:"Africa/Bangui",providers:["Orange Money","Telecel Money"]},
 CI:{country:"CI",name:"Côte d’Ivoire",region:"Afrique de l’Ouest",currency:"XOF",locale:"fr-CI",timezone:"Africa/Abidjan",providers:["Orange Money","Wave"]},
} as const;
export type CatalogMarket=keyof typeof CATALOG_MARKETS;
export type MarketFilter=CatalogMarket|"";
export function isCatalogMarket(v:unknown):v is CatalogMarket{return v==="CF"||v==="CI";}
export function marketLabel(v:unknown):string{return isCatalogMarket(v)?CATALOG_MARKETS[v].name:typeof v==="string"?v:"Pays non renseigné";}
