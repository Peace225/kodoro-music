import { Body, Controller, Header, HttpCode, HttpStatus, Ip, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { RegistrationOtpService } from "./services/registration-otp.service";
import { PhoneRegistrationService } from "./services/phone-registration.service";

@Controller("auth/registration")
@UseGuards(ThrottlerGuard)
export class PhoneRegistrationController {
  constructor(
    private readonly otp: RegistrationOtpService,
    private readonly registration: PhoneRegistrationService
  ) {}

  @Post("otp/request")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  request(@Body() input: unknown, @Ip() ip: string) {
    return this.otp.request(input, ip);
  }

  @Post("otp/verify")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  verify(@Body() input: unknown) {
    return this.otp.verify(input);
  }

  @Post("phone")
  @HttpCode(HttpStatus.CREATED)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() input: unknown) {
    return this.registration.registerListener(input);
  }
}
