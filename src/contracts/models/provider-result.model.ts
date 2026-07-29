import type { DeliveryProvider } from '../enums';

export interface ProviderResult {
  readonly provider: DeliveryProvider;
  readonly senderAddress: string | null;
  readonly providerMessageId: string | null;
}
