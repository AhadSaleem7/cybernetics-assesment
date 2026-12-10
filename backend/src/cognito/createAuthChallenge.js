const crypto = require('crypto');
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');

const ses = new SESClient({ region: process.env.AWS_REGION || 'ap-south-1' });

exports.handler = async (event) => {
  let secretLoginCode;
  if (!event.request.session || event.request.session.length === 0) {
    secretLoginCode = String(crypto.randomInt(100000, 999999));
    const email = event.request.userAttributes.email;
    const fromEmail = process.env.SES_FROM_EMAIL || 'noreply@stockflow.example.com';

    await ses.send(
      new SendEmailCommand({
        Source: fromEmail,
        Destination: { ToAddresses: [email] },
        Message: {
          Subject: { Data: 'StockFlow Login OTP Code' },
          Body: {
            Text: { Data: `Your StockFlow login verification code is ${secretLoginCode}. It expires in 5 minutes.` },
          },
        },
      })
    );
  } else {
    const prev = event.request.session.slice(-1)[0];
    secretLoginCode = prev.challengeMetadata.match(/CODE-(\d*)/)[1];
  }

  event.response.publicChallengeParameters = { email: event.request.userAttributes.email };
  event.response.privateChallengeParameters = { secretLoginCode };
  event.response.challengeMetadata = `CODE-${secretLoginCode}`;
  return event;
};
