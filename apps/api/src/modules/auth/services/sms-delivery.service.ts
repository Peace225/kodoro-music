import { Injectable, ServiceUnavailableException } from "@nestjs/common";

export interface RegistrationSms {
  phoneE164: string;
  code: string;
  expiresInSeconds: number;
}

export abstract class SmsDeliveryService {
  abstract isConfigured(): boolean;
  abstract sendRegistrationCode(input: RegistrationSms): Promise<{ reference?: string | null }>;

  // Disabled by default. Only the isolated, fictional-number simulator
  // installs a deletion-code provider; never fall back to real SMS.
  async sendDeletionCode(_input:RegistrationSms):Promise<{reference?:string|null}>{
    throw new ServiceUnavailableException("Deletion verification unavailable");
  }
}

// No demo mode, fallback code, logging of OTPs, or network calls.
@Injectable()
export class DisabledSmsDeliveryService extends SmsDeliveryService {
  isConfigured(): boolean {
    return false;
  }

  async sendRegistrationCode(_input: RegistrationSms): Promise<never> {
    throw new ServiceUnavailableException("Phone verification unavailable");
  }
}
