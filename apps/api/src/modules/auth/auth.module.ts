import { Module } from "@nestjs/common";

import {
  DatabaseModule
} from "../../database/database.module";

import {
  PasswordService
} from "./services/password.service";

import {
  TokenService
} from "./services/token.service";

import {
  RegistrationService
} from "./services/registration.service";

import { ThrottlerModule } from "@nestjs/throttler";
import { PhoneRegistrationController } from "./phone-registration.controller";
import { ListenerExpressController } from "./listener-express.controller";
import { ListenerProfileController } from "./listener-profile.controller";
import { ListenerProfileService } from "./services/listener-profile.service";
import { ListenerAvatarStorageService } from "./services/listener-avatar-storage.service";
import { ListenerSettingsController } from "./listener-settings.controller";
import { ListenerSettingsService } from "./services/listener-settings.service";
import { ListenerExpressService } from "./services/listener-express.service";
import { OtpCryptoService } from "./services/otp-crypto.service";
import { SmsDeliveryService, DisabledSmsDeliveryService } from "./services/sms-delivery.service";
import { RegistrationOtpService } from "./services/registration-otp.service";
import { PhoneRegistrationService } from "./services/phone-registration.service";

@Module({
  imports: [DatabaseModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }])],
  controllers: [PhoneRegistrationController, ListenerExpressController, ListenerProfileController, ListenerSettingsController],

  providers: [
    PasswordService,
    TokenService,
    RegistrationService,
    OtpCryptoService,
    { provide: SmsDeliveryService, useClass: DisabledSmsDeliveryService },
    RegistrationOtpService,
    PhoneRegistrationService,
    ListenerExpressService,
    ListenerProfileService,
    ListenerAvatarStorageService,
    ListenerSettingsService
  ],

  exports: [
    PasswordService,
    TokenService,
    RegistrationService
  ]
})
export class AuthModule {}
