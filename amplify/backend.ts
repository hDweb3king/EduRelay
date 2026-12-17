
import { defineBackend } from '@aws-amplify/backend';
import { CfnOutput } from 'aws-cdk-lib';
import {
  HttpApi,
  HttpMethod,
} from 'aws-cdk-lib/aws-apigatewayv2';
import {
  HttpLambdaIntegration,
} from 'aws-cdk-lib/aws-apigatewayv2-integrations';

import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';

import {
  createBookingFunction,
} from './functions/create-booking/resource';

import {
  updateBookingStatusFunction,
} from './functions/update-booking-status/resource';

import {
  createReviewFunction,
} from './functions/create-review/resource';

import {
  initializePaymentFunction,
} from './functions/initialize-payment/resource';

import {
  paystackWebhookFunction,
} from './functions/paystack-webhook/resource';

// Register all EduRelay backend resources.
const backend = defineBackend({
  auth,
  data,
  storage,
  createBookingFunction,
  updateBookingStatusFunction,
  createReviewFunction,
  initializePaymentFunction,
  paystackWebhookFunction,
});

// Create a public HTTPS API for Paystack webhooks.
const webhookStack = backend.createStack('PaystackWebhookApiStack');

const webhookApi = new HttpApi(webhookStack, 'PaystackWebhookApi', {
  apiName: 'EduRelay-Paystack-Webhook',
  createDefaultStage: true,
});

const webhookIntegration = new HttpLambdaIntegration(
  'PaystackWebhookIntegration',
  backend.paystackWebhookFunction.resources.lambda,
);

webhookApi.addRoutes({
  path: '/paystack/webhook',
  methods: [HttpMethod.POST],
  integration: webhookIntegration,
});

// Display the webhook URL after deployment.
new CfnOutput(webhookStack, 'PaystackWebhookUrl', {
  value: `${webhookApi.apiEndpoint}/paystack/webhook`,
});
