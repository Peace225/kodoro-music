import { Equals, IsUUID } from "class-validator";
import { VerifyRegistrationOtpDto } from "./phone-registration.dto";

export class ListenerExpressDto extends VerifyRegistrationOtpDto {
  @IsUUID()
  termsDocumentId!: string;

  @IsUUID()
  privacyDocumentId!: string;

  @Equals(true)
  acceptedTerms!: true;

  @Equals(true)
  acceptedPrivacy!: true;
}
