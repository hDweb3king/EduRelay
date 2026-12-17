import { defineFunction, secret } from '@aws-amplify/backend';

export const paystackWebhookFunction = defineFunction({
  name: 'paystack-webhook',
  timeoutSeconds: 30,
  memoryMB: 256,
  environment: {
    PAYSTACK_SECRET_KEY: secret('PAYSTACK_SECRET_KEY'),
    PAYSTACK_WEBHOOK_SECRET: secret('PAYSTACK_WEBHOOK_SECRET'),
  },
});