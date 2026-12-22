export type AppEnvironment = 'development' | 'test' | 'production';

export type BillingConfiguration = {
  appEnvironment: AppEnvironment;
  businessName: string;
  businessCountry: 'IN';
  businessState: string;
  businessStateCode: string;
  businessAddress: string | null;
  businessGstin: string | null;
  businessGstRegistered: boolean;
  currency: 'INR';
  gstEngineEnabled: boolean;
  gstIntraStateEnabled: boolean;
  gstInterStateEnabled: boolean;
  posFinalBillingEnabled: boolean;
  invoiceGenerationEnabled: boolean;
  paymentRecordingEnabled: boolean;
  invoicePdfEnabled: boolean;
  gstApprovalGate: boolean;
  cgstBasisPoints: string;
  bgstBasisPoints: string;
  igstBasisPoints: string;
  invoicePrefix: string;
};

function booleanValue(value: string | undefined, name: string, fallback: boolean) {
  if (value === undefined || value === '') return fallback;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`${name} must be "true" or "false".`);
}

function percentageBasisPoints(value: string | undefined, name: string, fallback: string) {
  const raw = value ?? fallback;
  const match = /^(100(?:\.0{1,2})?|(?:0|[1-9]\d?)(?:\.\d{1,2})?)$/.exec(raw);
  if (!match) throw new Error(`${name} must be a percentage between 0 and 100 with at most 2 decimal places.`);
  const [whole, fraction = ''] = raw.split('.');
  return (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0') || '0')).toString();
}

export function readBillingConfiguration(env: NodeJS.ProcessEnv = process.env): BillingConfiguration {
  const configuredEnvironment = env.APP_ENV ?? (env.NODE_ENV === 'production' ? 'production' : 'development');
  if (!['development', 'test', 'production'].includes(configuredEnvironment)) {
    throw new Error('APP_ENV must be development, test, or production.');
  }
  const appEnvironment = configuredEnvironment as AppEnvironment;
  const inDevelopment = appEnvironment !== 'production';
  const businessStateCode = env.BUSINESS_STATE_CODE ?? '10';
  const businessCountry = env.BUSINESS_COUNTRY ?? 'IN';
  const currency = env.CURRENCY ?? 'INR';
  const businessGstRegistered = booleanValue(env.BUSINESS_GST_REGISTERED, 'BUSINESS_GST_REGISTERED', true);
  const businessGstin = env.BUSINESS_GSTIN?.trim().toUpperCase() || null;
  const gstApprovalGate = booleanValue(env.GST_APPROVAL_GATE, 'GST_APPROVAL_GATE', !inDevelopment);

  if (businessCountry !== 'IN') throw new Error('BUSINESS_COUNTRY must be IN.');
  if (currency !== 'INR') throw new Error('CURRENCY must be INR.');
  if (!/^\d{2}$/.test(businessStateCode)) throw new Error('BUSINESS_STATE_CODE must be a two-digit Indian state code.');
  if (businessGstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(businessGstin)) {
    throw new Error('BUSINESS_GSTIN has an invalid format.');
  }
  if (businessGstRegistered && businessGstin && businessGstin.slice(0, 2) !== businessStateCode) {
    throw new Error('BUSINESS_GSTIN state prefix must match BUSINESS_STATE_CODE.');
  }
  if (appEnvironment === 'production' && businessGstRegistered && (!businessGstin || !env.BUSINESS_ADDRESS?.trim())) {
    throw new Error('Production GST billing requires BUSINESS_GSTIN and BUSINESS_ADDRESS.');
  }
  if (appEnvironment === 'production' && !gstApprovalGate) {
    throw new Error('GST_APPROVAL_GATE cannot be disabled in production.');
  }

  return {
    appEnvironment,
    businessName: env.BUSINESS_NAME?.trim() || 'S.P Jwellers',
    businessCountry: 'IN',
    businessState: env.BUSINESS_STATE?.trim() || 'BIHAR',
    businessStateCode,
    businessAddress: env.BUSINESS_ADDRESS?.trim() || null,
    businessGstin,
    businessGstRegistered,
    currency: 'INR',
    gstEngineEnabled: booleanValue(env.GST_ENGINE_ENABLED, 'GST_ENGINE_ENABLED', inDevelopment),
    gstIntraStateEnabled: booleanValue(env.GST_INTRA_STATE_ENABLED, 'GST_INTRA_STATE_ENABLED', true),
    gstInterStateEnabled: booleanValue(env.GST_INTER_STATE_ENABLED, 'GST_INTER_STATE_ENABLED', true),
    posFinalBillingEnabled: booleanValue(env.POS_FINAL_BILLING_ENABLED, 'POS_FINAL_BILLING_ENABLED', inDevelopment),
    invoiceGenerationEnabled: booleanValue(env.INVOICE_GENERATION_ENABLED, 'INVOICE_GENERATION_ENABLED', inDevelopment),
    paymentRecordingEnabled: booleanValue(env.PAYMENT_RECORDING_ENABLED, 'PAYMENT_RECORDING_ENABLED', inDevelopment),
    invoicePdfEnabled: booleanValue(env.INVOICE_PDF_ENABLED, 'INVOICE_PDF_ENABLED', inDevelopment),
    gstApprovalGate,
    cgstBasisPoints: percentageBasisPoints(env.GST_CGST_DEFAULT, 'GST_CGST_DEFAULT', '1.5'),
    bgstBasisPoints: percentageBasisPoints(env.GST_BGST_DEFAULT, 'GST_BGST_DEFAULT', '1.5'),
    igstBasisPoints: percentageBasisPoints(env.GST_IGST_DEFAULT, 'GST_IGST_DEFAULT', '3.0'),
    invoicePrefix: env.BUSINESS_INVOICE_PREFIX?.trim() || 'SPJ',
  };
}
