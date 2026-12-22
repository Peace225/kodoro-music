import {Body,Controller,ForbiddenException,Get,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {LocalStaffService} from "./services/local-staff.service";
function adapterOnly(origin:string|undefined){if(origin!==undefined)throw new ForbiddenException("Use the server-side staff adapter");}
@Controller("auth/local-staff")
@UseGuards(ThrottlerGuard)
export class LocalStaffController{
 constructor(private readonly staff:LocalStaffService){}
 @Post("login")
 @Header("Cache-Control","no-store")
 @HttpCode(200)
 @Throttle({default:{limit:5,ttl:60_000}})
 login(@Headers("origin") origin:string|undefined,@Body() body:unknown){adapterOnly(origin);return this.staff.login(body);}
 @Get("dashboard")
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:30,ttl:60_000}})
 dashboard(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined){adapterOnly(origin);return this.staff.dashboard(auth);}
 @Post("manage")
 @Header("Cache-Control","no-store")
 @HttpCode(200)
 @Throttle({default:{limit:10,ttl:60_000}})
 manage(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){adapterOnly(origin);return this.staff.manage(auth,body);}
 @Post("tariff")
 @Header("Cache-Control","no-store")
 @HttpCode(200)
 @Throttle({default:{limit:10,ttl:60_000}})
 tariff(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){adapterOnly(origin);return this.staff.updateTariff(auth,body);}
 @Post("logout")
 @Header("Cache-Control","no-store")
 @HttpCode(200)
 logout(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined){adapterOnly(origin);return this.staff.logout(auth);}
}
