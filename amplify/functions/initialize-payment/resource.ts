
import {
  defineFunction,
  secret,
} from '@aws-amplify/backend';

export const initializePaymentFunction = defineFunction({
  name: 'initialize-payment',
  timeoutSeconds: 30,
  memoryMB: 256,
  environment: {
    PAYSTACK_SECRET_KEY: secret('PAYSTACK_SECRET_KEY'),
    APP_BASE_URL: 'http://localhost:5173',
  },
});
