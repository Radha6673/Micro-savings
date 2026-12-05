function isMockOtpMode() {
  if (process.env.ALLOW_MOCK_OTP === 'true') {
    return true;
  }
  const key = process.env.OTP_PROVIDER_KEY || '';
  return (
    process.env.NODE_ENV !== 'production' &&
    (!key || key.startsWith('dev_') || process.env.NODE_ENV === 'test')
  );
}

async function sendOtpSms(phone, otp) {
  if (isMockOtpMode()) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[MockOTP] Sending OTP ${otp} to ${phone}`);
    }
    return { provider: 'mock', delivered: true };
  }

  // Production hook for MSG91 / Twilio integration
  throw new Error('Production OTP provider is not configured yet');
}

module.exports = { sendOtpSms, isMockOtpMode };
