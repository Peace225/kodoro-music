import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ReleaseReviewService} from "./services/release-review.service";

@Controller("auth/release-review")
@UseGuards(ThrottlerGuard)
export class ReleaseReviewController{
 constructor(private readonly account:ReleaseReviewService){}
 @Post()
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:40,ttl:60_000}})
 execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.account.execute(auth,body);
 }
}
