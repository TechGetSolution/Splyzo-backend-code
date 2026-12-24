'use strict';
// SMS OTP provider adapter.
// - Demo mode (default): koi SMS nahi jata, OTP hamesha DEMO_OTP (123456) hai.
// - Real mode: OTP_DEMO_MODE=false + provider keys .env mein do:
//     MSG91 : SMS_PROVIDER=msg91, MSG91_AUTH_KEY, MSG91_TEMPLATE_ID (DLT approved template)
//     Twilio: SMS_PROVIDER=twilio, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER
//   SMS_PROVIDER na do to keys dekh kar auto-detect hota hai.
// - OTP_DEMO_MODE=false hai lekin keys nahi hain to request-otp saaf 503 dega
//   (jhootha "SMS bheja gaya" nahi bolega).
const crypto = require('crypto');

const DEMO_OTP = process.env.DEMO_OTP || '123456';
const COUNTRY_CODE = process.env.SMS_COUNTRY_CODE || '91';

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function smsConfig() {
  const wanted = (process.env.SMS_PROVIDER || '').toLowerCase();
  const msg91 = {
    authKey: process.env.MSG91_AUTH_KEY || process.env.SMS_API_KEY || '',
    templateId: process.env.MSG91_TEMPLATE_ID || '',
    senderId: process.env.MSG91_SENDER_ID || process.env.SMS_SENDER_ID || '',
  };
  const twilio = {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    from: process.env.TWILIO_FROM_NUMBER || '',
  };
  const msg91Ready = Boolean(msg91.authKey && msg91.templateId);
  const twilioReady = Boolean(twilio.accountSid && twilio.authToken && twilio.from);

  if (process.env.OTP_DEMO_MODE === 'true') return { mode: 'demo', provider: 'demo' };
  let provider = wanted;
  if (!provider) provider = msg91Ready ? 'msg91' : twilioReady ? 'twilio' : '';
  if (provider === 'msg91' && msg91Ready) return { mode: 'real', provider, msg91 };
  if (provider === 'twilio' && twilioReady) return { mode: 'real', provider, twilio };
  if (provider === 'demo') return { mode: 'demo', provider: 'demo' };
  // Real chahiye tha (OTP_DEMO_MODE=false / production / provider naam diya)
  // lekin keys poori nahi hain.
  if (process.env.OTP_DEMO_MODE === 'false' || process.env.NODE_ENV === 'production' || provider) {
    return { mode: 'unconfigured', provider: provider || 'none' };
  }
  return { mode: 'demo', provider: 'demo' };
}

const generateOtp = () => String(crypto.randomInt(100000, 1000000));

// OTP plain text mein kahin save nahi hota — sirf hash save hota hai.
function hashOtp(phone, role, otp) {
  const pepper = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET || 'dev-only-secret-change-in-production';
  return crypto.createHash('sha256').update(`${phone}:${role}:${otp}:${pepper}`).digest('hex');
}
function otpMatches(phone, role, otp, savedHash) {
  const a = Buffer.from(hashOtp(phone, role, otp));
  const b = Buffer.from(String(savedHash || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function fetchWithTimeout(url, options) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (e) {
    throw httpError(502, `SMS provider se connect nahi hua: ${e.message}`);
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaMsg91(cfg, phone, otp) {
  const params = new URLSearchParams({
    authkey: cfg.msg91.authKey,
    template_id: cfg.msg91.templateId,
    mobile: `${COUNTRY_CODE}${phone}`,
    otp,
  });
  if (cfg.msg91.senderId) params.set('sender', cfg.msg91.senderId);
  const r = await fetchWithTimeout(`https://control.msg91.com/api/v5/otp?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.type === 'error') {
    throw httpError(502, `MSG91 SMS fail: ${body.message || r.status}`);
  }
  return { provider: 'msg91', providerRef: body.request_id || null };
}

async function sendViaTwilio(cfg, phone, otp) {
  const { accountSid, authToken, from } = cfg.twilio;
  const body = new URLSearchParams({
    From: from,
    To: `+${COUNTRY_CODE}${phone}`,
    Body: `Splyzo OTP: ${otp}. Ye code kisi ke saath share mat karo.`,
  });
  const r = await fetchWithTimeout(
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    },
  );
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw httpError(502, `Twilio SMS fail: ${data.message || r.status}`);
  return { provider: 'twilio', providerRef: data.sid || null };
}

// Real mode mein hi call hota hai. Demo mode mein route OTP generate hi nahi karta.
async function sendOtpSms(phone, otp) {
  const cfg = smsConfig();
  if (cfg.mode !== 'real') {
    throw httpError(503, 'SMS provider configured nahi hai. .env mein OTP_DEMO_MODE=false ke saath MSG91 ya Twilio keys do.');
  }
  return cfg.provider === 'msg91' ? sendViaMsg91(cfg, phone, otp) : sendViaTwilio(cfg, phone, otp);
}

module.exports = { DEMO_OTP, smsConfig, generateOtp, hashOtp, otpMatches, sendOtpSms, httpError };
