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
import { ListenerFavoritesController } from "./listener-favorites.controller";
import { ListenerFavoritesService } from "./services/listener-favorites.service";
import { ListenerPlaylistsController } from "./listener-playlists.controller";
import { ListenerPlaylistsService } from "./services/listener-playlists.service";
import { ListenerHistoryController } from "./listener-history.controller";
import { ListenerHistoryService } from "./services/listener-history.service";
import { ArtistAccessController } from "./artist-access.controller";
import { ArtistAccessService } from "./services/artist-access.service";
import { ArtistDraftsController } from "./artist-drafts.controller";
import { ArtistDraftsService } from "./services/artist-drafts.service";
import { ArtistAudioController } from "./artist-audio.controller";
import { ArtistAudioService } from "./services/artist-audio.service";
import { ArtistPreviewController } from "./artist-preview.controller";
import { ArtistPreviewService } from "./services/artist-preview.service";
import { ArtistAccountController } from "./artist-account.controller";
import { ArtistAccountService } from "./services/artist-account.service";
import { ReleaseReviewController } from "./release-review.controller";
import { ReleaseReviewService } from "./services/release-review.service";
import { ReleaseCommerceController } from "./release-commerce.controller";
import { ReleaseCommerceService } from "./services/release-commerce.service";
import { ListenerPurchasesController } from "./listener-purchases.controller";
import { ListenerPurchasesService } from "./services/listener-purchases.service";
import { ListenerExpressService } from "./services/listener-express.service";
import { OtpCryptoService } from "./services/otp-crypto.service";
import { SmsDeliveryService, DisabledSmsDeliveryService } from "./services/sms-delivery.service";
import { RegistrationOtpService } from "./services/registration-otp.service";
import { PhoneRegistrationService } from "./services/phone-registration.service";

@Module({
  imports: [DatabaseModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }])],
  controllers: [PhoneRegistrationController, ListenerExpressController, ListenerProfileController, ListenerSettingsController, ListenerFavoritesController, ListenerPlaylistsController, ListenerHistoryController, ArtistAccessController, ArtistDraftsController, ArtistAudioController, ArtistPreviewController, ArtistAccountController, ReleaseReviewController, ReleaseCommerceController, ListenerPurchasesController],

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
    ListenerSettingsService,
    ListenerFavoritesService,
    ListenerPlaylistsService,
    ListenerHistoryService,
    ArtistAccessService,
    ArtistDraftsService,
    ArtistAudioService,
    ArtistPreviewService,
    ArtistAccountService,
    ReleaseReviewService,
    ReleaseCommerceService,
    ListenerPurchasesService
  ],

  exports: [
    PasswordService,
    TokenService,
    RegistrationService
  ]
})
export class AuthModule {}
