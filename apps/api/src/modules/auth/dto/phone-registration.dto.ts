import { Transform } from "class-transformer";
import {
  Equals,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf
} from "class-validator";

export class RequestRegistrationOtpDto {
  @IsString()
  @Matches(/^\+[1-9][0-9]{1,14}$/)
  phoneE164!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/^[a-zA-Z0-9_.-]{12,128}$/)
  deviceId?: string;
}

export class VerifyRegistrationOtpDto {
  @IsUUID("4")
  challengeId!: string;

  @IsString()
  @Matches(/^[0-9]{6}$/)
  code!: string;
}

export class RegisterPhoneListenerDto {
  @Equals("FAN")
  accountType!: "FAN";

  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  registrationGrant!: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() : value)
  @IsString()
  @Matches(/^[a-z0-9_.-]{3,50}$/)
  username!: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(1, 120)
  displayName!: string;

  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode!: string;

  @IsString()
  @Length(12, 256)
  password!: string;

  @IsUUID()
  termsDocumentId!: string;

  @IsUUID()
  privacyDocumentId!: string;

  @Equals(true)
  acceptedTerms!: true;

  @Equals(true)
  acceptedPrivacy!: true;
}
