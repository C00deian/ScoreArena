type OtpStartResult = {
  success: true;
  provider: string;
};

type OtpVerifyResult = {
  approved: boolean;
  provider: string;
};

function getOtpProvider() {
  return String(process.env.OTP_PROVIDER || 'mock').trim().toLowerCase();
}

function toBasicAuth(username: string, password: string) {
  return Buffer.from(`${username}:${password}`).toString('base64');
}

function getTwilioAuth() {
  const apiKey = String(process.env.TWILIO_API_KEY_SID || '').trim();
  const apiSecret = String(process.env.TWILIO_API_KEY_SECRET || '').trim();

  if (apiKey && apiSecret) {
    return {
      username: apiKey,
      password: apiSecret,
    };
  }

  return {
    username: String(process.env.TWILIO_ACCOUNT_SID || '').trim(),
    password: String(process.env.TWILIO_AUTH_TOKEN || '').trim(),
  };
}

function getTwilioServiceSid() {
  return String(process.env.TWILIO_VERIFY_SERVICE_SID || '').trim();
}

async function readTwilioError(response: Response) {
  const payload = (await response.json().catch(() => null)) as Record<string, any> | null;
  return (
    payload?.message ||
    payload?.error_message ||
    payload?.detail ||
    `Twilio Verify request failed with status ${response.status}`
  );
}

async function startTwilioVerification(phoneNumber: string): Promise<OtpStartResult> {
  const { username, password } = getTwilioAuth();
  const serviceSid = getTwilioServiceSid();

  if (!username || !password || !serviceSid) {
    throw new Error('Twilio Verify is not configured on the server');
  }

  const response = await fetch(`https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/Verifications`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${toBasicAuth(username, password)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      To: phoneNumber,
      Channel: 'sms',
    }),
  });

  if (!response.ok) {
    throw new Error(await readTwilioError(response));
  }

  return {
    success: true,
    provider: 'twilio',
  };
}

async function checkTwilioVerification(phoneNumber: string, code: string): Promise<OtpVerifyResult> {
  const { username, password } = getTwilioAuth();
  const serviceSid = getTwilioServiceSid();

  if (!username || !password || !serviceSid) {
    throw new Error('Twilio Verify is not configured on the server');
  }

  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/VerificationCheck`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${toBasicAuth(username, password)}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: phoneNumber,
        Code: code,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(await readTwilioError(response));
  }

  const payload = (await response.json().catch(() => ({}))) as Record<string, any>;
  return {
    approved: payload?.status === 'approved' || payload?.valid === true,
    provider: 'twilio',
  };
}

function getMockOtpCode() {
  return String(process.env.MOCK_OTP_CODE || '123456').trim();
}

async function startMockVerification(): Promise<OtpStartResult> {
  return {
    success: true,
    provider: 'mock',
  };
}

async function checkMockVerification(code: string): Promise<OtpVerifyResult> {
  return {
    approved: String(code || '').trim() === getMockOtpCode(),
    provider: 'mock',
  };
}

export async function startPhoneVerification(phoneNumber: string): Promise<OtpStartResult> {
  const provider = getOtpProvider();

  if (provider === 'twilio') {
    return startTwilioVerification(phoneNumber);
  }

  return startMockVerification();
}

export async function verifyPhoneVerification(phoneNumber: string, code: string): Promise<OtpVerifyResult> {
  const provider = getOtpProvider();

  if (provider === 'twilio') {
    return checkTwilioVerification(phoneNumber, code);
  }

  return checkMockVerification(code);
}
