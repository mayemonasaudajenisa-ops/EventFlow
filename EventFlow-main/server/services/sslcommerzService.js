/**
 * Minimal SSLCommerz v4 sandbox/live client.
 *
 * Nothing here runs unless SSLCZ_ENABLED=true and both Store ID and Store
 * Password are present. That keeps the existing simulated payment flow as the
 * safe default for the viva demo.
 */

const SANDBOX_BASE_URL = 'https://sandbox.sslcommerz.com';
const LIVE_BASE_URL = 'https://securepay.sslcommerz.com';

export const isSslczSandbox = () =>
  String(process.env.SSLCZ_SANDBOX ?? 'true').toLowerCase() !== 'false';

export const getSslczBaseUrl = () =>
  isSslczSandbox() ? SANDBOX_BASE_URL : LIVE_BASE_URL;

export const isSslczEnabled = () =>
  String(process.env.SSLCZ_ENABLED ?? '').toLowerCase() === 'true' &&
  Boolean(process.env.SSLCZ_STORE_ID) &&
  Boolean(process.env.SSLCZ_STORE_PASSWD);

const requestJson = async (url, options = {}, timeoutMs = 20000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`SSLCommerz returned a non-JSON response (${response.status})`);
    }
    if (!response.ok) {
      throw new Error(data?.failedreason || `SSLCommerz request failed (${response.status})`);
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('SSLCommerz request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Create a hosted checkout session. Returns SSLCommerz's response, including
 * GatewayPageURL, which the browser must be redirected to.
 */
export const createSslczSession = async ({
  amount,
  tranId,
  successUrl,
  failUrl,
  cancelUrl,
  ipnUrl,
  customer = {},
  product = {},
  valueA = '',
  valueB = '',
}) => {
  if (!isSslczEnabled()) {
    throw new Error('SSLCommerz is not configured');
  }

  const params = new URLSearchParams({
    store_id: process.env.SSLCZ_STORE_ID,
    store_passwd: process.env.SSLCZ_STORE_PASSWD,
    total_amount: Number(amount).toFixed(2),
    currency: 'BDT',
    tran_id: tranId,
    success_url: successUrl,
    fail_url: failUrl,
    cancel_url: cancelUrl,
    ipn_url: ipnUrl,

    cus_name: customer.name || 'EventFlow Client',
    cus_email: customer.email || 'client@eventflow.local',
    cus_add1: customer.address || 'N/A',
    cus_add2: '',
    cus_city: customer.city || 'Dhaka',
    cus_state: customer.state || 'Dhaka',
    cus_postcode: customer.postcode || '1000',
    cus_country: customer.country || 'Bangladesh',
    cus_phone: customer.phone || '01700000000',
    cus_fax: '',

    shipping_method: 'NO',
    num_of_item: '1',
    product_name: product.name || 'EventFlow Booking Advance',
    product_category: product.category || 'Event Booking',
    product_profile: product.profile || 'general',

    value_a: valueA,
    value_b: valueB,
  });

  const data = await requestJson(`${getSslczBaseUrl()}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  if (String(data.status || '').toUpperCase() !== 'SUCCESS' || !data.GatewayPageURL) {
    throw new Error(data.failedreason || 'SSLCommerz did not return a checkout URL');
  }

  return data;
};

/**
 * Validate a transaction with SSLCommerz's Order Validation API. Only
 * VALID/VALIDATED responses should ever mark a booking as paid.
 */
export const validateSslczPayment = async (valId) => {
  if (!isSslczEnabled()) {
    throw new Error('SSLCommerz is not configured');
  }

  const query = new URLSearchParams({
    val_id: valId,
    store_id: process.env.SSLCZ_STORE_ID,
    store_passwd: process.env.SSLCZ_STORE_PASSWD,
    format: 'json',
    v: '1',
  });

  return requestJson(
    `${getSslczBaseUrl()}/validator/api/validationserverAPI.php?${query.toString()}`
  );
};

export default {
  createSslczSession,
  validateSslczPayment,
  isSslczEnabled,
  isSslczSandbox,
  getSslczBaseUrl,
};
