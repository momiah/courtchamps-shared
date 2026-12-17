/** `paymentAccounts/{userId}`: a player's Stripe ids, written by Cloud Functions only. */
export const PAYMENT_ACCOUNTS_COLLECTION = "paymentAccounts";

export interface PaymentAccount {
  userId: string;
  /** Saved cards for paying entry fees. */
  stripeCustomerId?: string | null;
  /** The connected account cash prizes are sent to. */
  stripeAccountId?: string | null;
  /** Stripe has verified the player and they can be paid. */
  payoutsEnabled?: boolean;
  detailsSubmitted?: boolean;
  updatedAt: Date;
}
