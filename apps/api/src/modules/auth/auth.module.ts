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

@Module({
  imports: [DatabaseModule],

  providers: [
    PasswordService,
    TokenService,
    RegistrationService
  ],

  exports: [
    PasswordService,
    TokenService,
    RegistrationService
  ]
})
export class AuthModule {}
