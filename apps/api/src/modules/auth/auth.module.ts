import {StaffIntelligenceController} from "./staff-intelligence.controller";
import {StaffIntelligenceService} from "./services/staff-intelligence.service";
import {MusicAcademyController} from "./music-academy.controller";
import {MusicAcademyService} from "./services/music-academy.service";
import {MusicPaySimulationController} from "./music-pay-simulation.controller";
import {MusicPaySimulationService} from "./services/music-pay-simulation.service";
import {MusicBusinessMarketplaceController} from "./music-business-marketplace.controller";
import {MusicBusinessMarketplaceService} from "./services/music-business-marketplace.service";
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
import { ArtistMobileMoneyController } from "./artist-mobile-money.controller";
import { ArtistMobileMoneyService } from "./services/artist-mobile-money.service";
import { ArtistRevenueController } from "./artist-revenue.controller";
import { ArtistRevenueService } from "./services/artist-revenue.service";
import { ArtistPromotionController } from "./artist-promotion.controller";
import { ArtistPromotionService } from "./services/artist-promotion.service";
import { LocalOfferController } from "./local-offer.controller";
import { LocalOfferService } from "./services/local-offer.service";
import { LocalTestPurchaseController } from "./local-test-purchase.controller";
import { LocalTestPurchaseService } from "./services/local-test-purchase.service";
import { LocalPublicationController } from "./local-publication.controller";
import { LocalPublicationService } from "./services/local-publication.service";
import { StaffReleaseController } from "./staff-release.controller";
import { StaffReleaseService } from "./services/staff-release.service";
import { StaffArtistPreviewController } from "./staff-artist-preview.controller";
import { StaffArtistPreviewService } from "./services/staff-artist-preview.service";
import { StaffPromotionController } from "./staff-promotion.controller";
import { StaffPromotionService } from "./services/staff-promotion.service";
import { StaffCommissionController } from "./staff-commission.controller";
import { StaffCommissionService } from "./services/staff-commission.service";
import { StaffFinanceController } from "./staff-finance.controller";
import { StaffFinanceService } from "./services/staff-finance.service";
import { StaffAccountsController } from "./staff-accounts.controller";
import { StaffAccountsService } from "./services/staff-accounts.service";
import { OfficialPreviewController } from "./official-preview.controller";
import { OfficialPreviewService } from "./services/official-preview.service";
import { OfficialCatalogController } from "./official-catalog.controller";
import { OfficialCatalogService } from "./services/official-catalog.service";
import { LocalStaffController } from "./local-staff.controller";
import { LocalStaffService } from "./services/local-staff.service";
import { ListenerExpressService } from "./services/listener-express.service";
import { OtpCryptoService } from "./services/otp-crypto.service";
import { SmsDeliveryService, DisabledSmsDeliveryService } from "./services/sms-delivery.service";
import { RegistrationOtpService } from "./services/registration-otp.service";
import { PhoneRegistrationService } from "./services/phone-registration.service";

import {PurchasedAudioController} from "./purchased-audio.controller";
import {PurchasedAudioService} from "./services/purchased-audio.service";

import {LocalPreviewPermissionController} from "./local-preview-permission.controller";
import {LocalPreviewPermissionService} from "./services/local-preview-permission.service";
import {LocalPublicPreviewController} from "./local-public-preview.controller";
import {LocalPublicPreviewService} from "./services/local-public-preview.service";

import {ProfessionalWorkspaceController} from "./professional-workspace.controller";
import {ProfessionalWorkspaceService} from "./services/professional-workspace.service";

import {OrganizationWorkspaceController} from "./organization-workspace.controller";
import {OrganizationWorkspaceService} from "./services/organization-workspace.service";

import {ProfessionalBusinessController} from "./professional-business.controller";
import {ProfessionalBusinessService} from "./services/professional-business.service";

import {OrganizationBusinessController} from "./organization-business.controller";
import {OrganizationBusinessService} from "./services/organization-business.service";

import {StaffSupervisionController} from "./staff-supervision.controller";
import {StaffSupervisionService} from "./services/staff-supervision.service";

@Module({
  imports: [DatabaseModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }])],
  controllers: [StaffIntelligenceController, MusicAcademyController, MusicPaySimulationController, MusicBusinessMarketplaceController, StaffSupervisionController, OrganizationBusinessController, ProfessionalBusinessController, OrganizationWorkspaceController, ProfessionalWorkspaceController, PhoneRegistrationController, ListenerExpressController, ListenerProfileController, ListenerSettingsController, ListenerFavoritesController, ListenerPlaylistsController, ListenerHistoryController, ArtistAccessController, ArtistDraftsController, ArtistAudioController, ArtistPreviewController, ArtistAccountController, ReleaseReviewController, ReleaseCommerceController, ListenerPurchasesController, ArtistMobileMoneyController, ArtistRevenueController, ArtistPromotionController, LocalStaffController, OfficialCatalogController, StaffAccountsController, StaffFinanceController, StaffCommissionController, OfficialPreviewController, StaffPromotionController, StaffReleaseController, StaffArtistPreviewController, LocalPublicationController, LocalOfferController, LocalTestPurchaseController, PurchasedAudioController, LocalPreviewPermissionController, LocalPublicPreviewController],

  providers: [
    StaffSupervisionService,
    StaffIntelligenceService,
    MusicAcademyService,
    MusicPaySimulationService,
    MusicBusinessMarketplaceService,
    OrganizationBusinessService,
    ProfessionalBusinessService,
    OrganizationWorkspaceService,
    ProfessionalWorkspaceService,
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
    ListenerPurchasesService,
    ArtistMobileMoneyService,
    ArtistRevenueService,
    ArtistPromotionService,
    LocalStaffService,
    OfficialCatalogService,
    StaffAccountsService,
    StaffFinanceService, StaffCommissionService,
    OfficialPreviewService,
    StaffPromotionService,
    StaffReleaseService,
    StaffArtistPreviewService,
    LocalPublicationService,
    LocalOfferService,
    LocalTestPurchaseService,
    PurchasedAudioService,
    LocalPreviewPermissionService,
    LocalPublicPreviewService
  ],

  exports: [
    PasswordService,
    TokenService,
    RegistrationService
  ]
})
export class AuthModule {}
