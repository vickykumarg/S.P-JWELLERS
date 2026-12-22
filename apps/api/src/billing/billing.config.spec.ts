import { describe, expect, it } from 'vitest';
import { readBillingConfiguration } from './billing.config';

describe('billing environment configuration', () => {
  it('uses the supplied Bihar development defaults and enables development billing', () => {
    const configuration = readBillingConfiguration({ APP_ENV: 'development' });

    expect(configuration).toMatchObject({
      businessCountry: 'IN',
      businessState: 'BIHAR',
      businessStateCode: '10',
      currency: 'INR',
      gstEngineEnabled: true,
      posFinalBillingEnabled: true,
      invoiceGenerationEnabled: true,
      paymentRecordingEnabled: true,
      invoicePdfEnabled: true,
      gstApprovalGate: false,
      cgstBasisPoints: '150',
      bgstBasisPoints: '150',
      igstBasisPoints: '300',
    });
  });

  it('rejects invalid state, rates, flags, and unsafe production billing configuration', () => {
    expect(() => readBillingConfiguration({ APP_ENV: 'development', BUSINESS_STATE_CODE: 'Bihar' })).toThrowError();
    expect(() => readBillingConfiguration({ APP_ENV: 'development', CURRENCY: 'USD' })).toThrowError();
    expect(() => readBillingConfiguration({ APP_ENV: 'development', GST_IGST_DEFAULT: '3.001' })).toThrowError();
    expect(() => readBillingConfiguration({ APP_ENV: 'development', GST_ENGINE_ENABLED: 'yes' })).toThrowError();
    expect(() => readBillingConfiguration({ APP_ENV: 'production' })).toThrowError();
  });
});
