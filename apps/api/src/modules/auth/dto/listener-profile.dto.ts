import { Transform } from "class-transformer";
import { IsString,Length,Matches,MaxLength,ValidateIf } from "class-validator";

function optionalText(value:unknown):unknown{
  if(typeof value!=="string")return value;
  const trimmed=value.trim();
  return trimmed===""?null:trimmed;
}

export class UpdateListenerProfileDto {
  @Transform(({value})=>typeof value==="string"?value.trim().toLowerCase():value)
  @IsString()
  @Matches(/^[a-z0-9_.-]{3,50}$/)
  username!:string;

  @Transform(({value})=>optionalText(value))
  @ValidateIf((_object,value)=>value!==null)
  @IsString()
  @Length(1,120)
  displayName!:string|null;

  @Transform(({value})=>typeof value==="string"&&value.trim()!==""?value.trim().toUpperCase():optionalText(value))
  @ValidateIf((_object,value)=>value!==null)
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode!:string|null;

  @Transform(({value})=>optionalText(value))
  @ValidateIf((_object,value)=>value!==null)
  @IsString()
  @MaxLength(500)
  biography!:string|null;
}
