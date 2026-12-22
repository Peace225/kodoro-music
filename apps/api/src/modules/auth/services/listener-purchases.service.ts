import {BadRequestException,Injectable,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parsePurchasesRequest,parsePurchasesPage} from "./listener-purchases-contract";
const unavailable=()=>new ServiceUnavailableException("Private purchases unavailable");

@Injectable()
export class ListenerPurchasesService {
  constructor(private readonly database:DatabaseService,private readonly sms:SmsDeliveryService) {}
  async list(authorization:string|undefined, body:unknown) {
    if(process.env.NODE_ENV!=="development" || process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1" || !this.sms.isConfigured())
      throw unavailable();
    const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
    if(!token || Buffer.from(token,"base64url").toString("base64url")!==token) throw new UnauthorizedException("Invalid session");
    const query=parsePurchasesRequest(body);
    if(!query) throw new BadRequestException("Invalid purchases request");
    const hash=createHash("sha256").update(token).digest("hex");
    let rows:Array<{state:string;payload:unknown}>;
    try {
      rows=await this.database.getClient().$queryRaw<Array<{state:string;payload:unknown}>>`
        SELECT * FROM kodoro_auth.listener_purchases(${hash}::text,${query.before}::uuid)
      `;
    } catch { throw unavailable(); }
    if(!Array.isArray(rows) || rows.length!==1 || !rows[0]) throw unavailable();
    const [row]=rows;
    if(row.state==="UNAUTHORIZED") throw new UnauthorizedException("Invalid session");
    if(row.state==="INVALID") throw new BadRequestException("Invalid cursor");
    if(row.state==="OK"){
      const page=parsePurchasesPage(row.payload);
      if(page && (!query.before || !page.items.some(v=>v.id===query.before))) return page;
    }
    throw unavailable();
  }
}
