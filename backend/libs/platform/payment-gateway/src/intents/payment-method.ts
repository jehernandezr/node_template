import type { PaymentMethodType } from './payment-method-type.enum.ts';

/** Type of the legal id of a Colombian person or company. */
export type LegalIdType = 'CC' | 'CE' | 'NIT' | 'PP' | 'TI';

/** A card, as the single-use token the gateway's tokenization returned. */
export interface CardMethod {
  readonly type: PaymentMethodType.Card;
  readonly token: string;
  readonly installments: number;
}

/** A Nequi wallet, by its 10-digit phone. */
export interface NequiMethod {
  readonly type: PaymentMethodType.Nequi;
  readonly phoneNumber: string;
}

/** A PSE debit from the account of a person or company at a bank. */
export interface PseMethod {
  readonly type: PaymentMethodType.Pse;
  readonly company: boolean;
  readonly legalIdType: LegalIdType;
  readonly legalId: string;
  readonly bankCode: string;
  readonly description: string;
}

/** A Daviplata wallet, by its holder's legal id. */
export interface DaviplataMethod {
  readonly type: PaymentMethodType.Daviplata;
  readonly legalIdType: LegalIdType;
  readonly legalId: string;
  readonly description: string;
}

/** The Bancolombia button: a transfer the customer approves in their bank. */
export interface BancolombiaTransferMethod {
  readonly type: PaymentMethodType.BancolombiaTransfer;
  readonly description: string;
}

/** An instant Bre-B transfer to the key of the merchant. */
export interface BreBMethod {
  readonly type: PaymentMethodType.BreB;
  readonly description: string;
}

/** How the customer pays. */
export type PaymentMethod =
  | CardMethod
  | NequiMethod
  | PseMethod
  | DaviplataMethod
  | BancolombiaTransferMethod
  | BreBMethod;
