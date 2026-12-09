import {
  IsEmail,
  IsString,
  Length,
  Matches,
  Equals
} from "class-validator";

import { Transform } from "class-transformer";

export class RegisterListenerDto {
  @Equals("FAN")
  accountType!: "FAN";

  @Transform(({ value }) =>
    typeof value === "string"
      ? value.trim().toLowerCase()
      : value
  )
  @IsEmail()
  @Length(3, 320)
  email!: string;

  @Transform(({ value }) =>
    typeof value === "string"
      ? value.trim().toLowerCase()
      : value
  )
  @IsString()
  @Matches(/^[a-z0-9_.-]{3,50}$/)
  username!: string;

  @Transform(({ value }) =>
    typeof value === "string"
      ? value.trim()
      : value
  )
  @IsString()
  @Length(1, 120)
  displayName!: string;

  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode!: string;

  @IsString()
  @Length(12, 256)
  password!: string;

  @Equals(true)
  acceptedTerms!: true;
}
