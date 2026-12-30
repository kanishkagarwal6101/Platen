export type CreatePaymentOrderInput = {
  amountMinor: number;
  currency: string;
  receipt: string;
};

export type CreatePaymentOrderResult = {
  provider: "razorpay";
  providerOrderId: string;
  amountMinor: number;
  currency: string;
  keyId: string;
};

export type VerifyCheckoutInput = {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
};

export type FetchedPayment = {
  providerPaymentId: string;
  providerOrderId: string;
  amountMinor: number;
  currency: string;
  status: string;
};

export type PaymentProvider = {
  createOrder(input: CreatePaymentOrderInput): Promise<CreatePaymentOrderResult>;
  verifyCheckoutSignature(input: VerifyCheckoutInput): boolean;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  fetchPayment(providerPaymentId: string): Promise<FetchedPayment>;
  fetchOrderPaid(providerOrderId: string): Promise<boolean>;
};
