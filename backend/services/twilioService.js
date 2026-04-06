const twilio = require('twilio');

let client;

const getClient = () => {
  if (!client) {
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      console.warn('⚠️  Twilio not configured — SMS will be logged only');
      return null;
    }
    client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  }
  return client;
};

const sendSOS = async ({ to, userName, locationUrl, address }) => {
  const message = `🚨 EMERGENCY ALERT from ShieldHer\n\n${userName} has triggered an SOS!\n\n📍 Location: ${address || 'See link'}\n🗺️  Track live: ${locationUrl}\n\nPlease check on them immediately. Reply SAFE if resolved.`;

  const twilioClient = getClient();
  if (!twilioClient) {
    console.log(`[SMS MOCK] To: ${to}\nMessage: ${message}`);
    return { mock: true, to, message };
  }

  try {
    const result = await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
    });
    console.log(`✅ SOS SMS sent to ${to}: ${result.sid}`);
    return { success: true, sid: result.sid };
  } catch (error) {
    console.error(`❌ SMS failed to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
};

const sendSOSAlert = async (guardians, userName, sosId, address) => {
  const locationUrl = `${process.env.CLIENT_URL || 'https://shieldher.app'}/track/${sosId}`;
  const results = await Promise.allSettled(
    guardians.map((g) => sendSOS({ to: g.phone, userName, locationUrl, address }))
  );
  return results.map((r, i) => ({
    guardian: guardians[i].name,
    phone: guardians[i].phone,
    delivered: r.status === 'fulfilled' && !r.value.error,
  }));
};

const sendResolutionMessage = async ({ to, userName }) => {
  const message = `✅ ShieldHer Update: ${userName} is now SAFE. The SOS alert has been resolved. Thank you for being a guardian.`;
  const twilioClient = getClient();
  if (!twilioClient) {
    console.log(`[SMS MOCK] Resolution to: ${to}`);
    return;
  }
  try {
    await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
    });
  } catch (error) {
    console.error(`SMS resolution failed:`, error.message);
  }
};

module.exports = { sendSOS, sendSOSAlert, sendResolutionMessage };
