type Decimal=string;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const decimal=(v:unknown):v is Decimal=>typeof v==="string"&&/^(0|[1-9][0-9]{0,24})$/.test(v);
const simKeys=["offersEnabled","purchases","activeRights","simulatedGross","charged"] as const;
const ledgerKeys=["sales","reversed","gross","fees","taxes","commission","artistNet","pending","available"] as const;
function fields<K extends string>(v:unknown,keys:readonly K[]):Record<K,Decimal>|null{
 if(!object(v))return null;
 const result={} as Record<K,Decimal>;
 for(const k of keys){const value=v[k];if(!decimal(value))return null;result[k]=value;}
 return result;
}
export type FinanceSummary={currency:"XAF";simulation:Record<typeof simKeys[number],Decimal>;ledger:Record<typeof ledgerKeys[number],Decimal>;unverifiedBeneficiaries:Decimal;withdrawalThreshold:5000;paymentEnabled:false;payoutEnabled:false};
export function financeRead(v:unknown):v is {action:"READ"}{
 return object(v)&&Object.keys(v).length===1&&v.action==="READ";
}
export function parseFinanceSummary(v:unknown):FinanceSummary|null{
 if(!object(v)||v.currency!=="XAF"||v.withdrawalThreshold!==5000||v.paymentEnabled!==false||v.payoutEnabled!==false||!decimal(v.unverifiedBeneficiaries))return null;
 const simulation=fields(v.simulation,simKeys),ledger=fields(v.ledger,ledgerKeys);
 if(!simulation||!ledger||simulation.charged!=="0"||BigInt(simulation.activeRights)>BigInt(simulation.purchases))return null;
 if(BigInt(ledger.gross)!==BigInt(ledger.fees)+BigInt(ledger.taxes)+BigInt(ledger.commission)+BigInt(ledger.artistNet)||BigInt(ledger.pending)+BigInt(ledger.available)!==BigInt(ledger.artistNet))return null;
 if(ledger.sales==="0"&&ledger.gross!=="0")return null;
 return {currency:"XAF",simulation,ledger,unverifiedBeneficiaries:v.unverifiedBeneficiaries,withdrawalThreshold:5000,paymentEnabled:false,payoutEnabled:false};
}
