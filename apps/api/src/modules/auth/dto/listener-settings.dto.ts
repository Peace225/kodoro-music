import { Equals,IsIn,IsString,IsUUID,Matches } from "class-validator";

export class ListenerLanguageDto {
  @IsIn(["fr","en","sg"])
  preferredLanguage!:"fr"|"en"|"sg";
}
export class ListenerDeletionRequestDto {
  @Equals(true)
  confirmed!:true;
}
export class ListenerDeletionConfirmDto extends ListenerDeletionRequestDto {
  @IsUUID("4")
  challengeId!:string;

  @IsString()
  @Matches(/^[0-9]{6}$/)
  code!:string;
}
