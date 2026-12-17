import { BadRequestException } from "@nestjs/common";
import { plainToInstance, type ClassConstructor } from "class-transformer";
import { validate } from "class-validator";

export async function parseAuthDto<T extends object>(
  dtoClass: ClassConstructor<T>,
  input: unknown,
  allowedKeys: readonly string[]
): Promise<T> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new BadRequestException("Invalid registration data");
  }

  // Reject unexpected input explicitly before transformation.
  if (Object.keys(input).some(key => !allowedKeys.includes(key))) {
    throw new BadRequestException("Invalid registration data");
  }
  const instance = plainToInstance(dtoClass, input);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    validationError: { target: false, value: false }
  });

  if (errors.length > 0) {
    throw new BadRequestException("Invalid registration data");
  }

  return instance;
}
