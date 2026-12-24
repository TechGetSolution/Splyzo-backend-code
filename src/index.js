'use strict';
require('dotenv').config();
const app = require('./app');
const { smsConfig, DEMO_OTP } = require('./providers/sms');
const { paymentConfig } = require('./providers/payment');

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  const sms = smsConfig();
  const pay = paymentConfig();
  console.log(`Splyzo backend chal raha hai: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/health  |  API base: http://localhost:${PORT}/api/v1`);
  console.log(`DB_MODE=${process.env.DB_MODE || 'memory'} (memory = bina DB demo mode, prisma = PostgreSQL)`);
  console.log(sms.mode === 'demo'
    ? `SMS: demo mode, OTP ${DEMO_OTP} hai (koi real SMS nahi jata)`
    : sms.mode === 'real'
      ? `SMS: real mode (${sms.provider})`
      : 'SMS: WARNING - OTP_DEMO_MODE=false hai lekin provider keys nahi hain, request-otp 503 dega');
  console.log(pay.mode === 'real'
    ? 'Payment: Razorpay real mode'
    : pay.mode === 'unconfigured'
      ? 'Payment: WARNING - PAYMENT_PROVIDER=razorpay hai lekin keys nahi hain, ONLINE order 503 dega'
      : 'Payment: demo mode (ONLINE = demo-gateway PAID, real paisa nahi katega)');
});
