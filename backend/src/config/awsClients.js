const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { CognitoIdentityProviderClient } = require('@aws-sdk/client-cognito-identity-provider');
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');
const env = require('./env');
const localStore = require('./localStore');

let realDocClient = null;
let realS3Client = null;
let realCognitoClient = null;
let realSesClient = null;

function getRealDocClient() {
  if (!realDocClient) {
    const ddb = new DynamoDBClient({ region: env.AWS_REGION });
    realDocClient = DynamoDBDocumentClient.from(ddb, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }
  return realDocClient;
}

function getRealS3Client() {
  if (!realS3Client) {
    realS3Client = new S3Client({ region: env.AWS_REGION });
  }
  return realS3Client;
}

function getCognitoClient() {
  if (!realCognitoClient) {
    realCognitoClient = new CognitoIdentityProviderClient({ region: env.AWS_REGION });
  }
  return realCognitoClient;
}

function getRealSesClient() {
  if (!realSesClient) {
    realSesClient = new SESClient({ region: env.AWS_REGION });
  }
  return realSesClient;
}

const docClient = {
  send: async (command) => {
    if (env.USE_LOCAL_MOCK_AWS) {
      return localStore.sendDynamo(command);
    }
    return getRealDocClient().send(command);
  },
};

const s3Storage = {
  uploadPrivateObject: async ({ key, body, contentType }) => {
    if (env.USE_LOCAL_MOCK_AWS) {
      return localStore.putS3Object(key, body, contentType);
    }
    return getRealS3Client().send(
      new PutObjectCommand({
        Bucket: env.S3_PRIVATE_BUCKET_NAME,
        Key: key,
        Body: body,
        ContentType: contentType,
        ServerSideEncryption: 'AES256',
      })
    );
  },

  getPresignedDownloadUrl: async ({ key, expiresInSeconds = 300 }) => {
    if (env.USE_LOCAL_MOCK_AWS) {
      const encoded = encodeURIComponent(key);
      return `/api/v1/uploads/local-download?key=${encoded}`;
    }
    const command = new GetObjectCommand({
      Bucket: env.S3_PRIVATE_BUCKET_NAME,
      Key: key,
    });
    return getSignedUrl(getRealS3Client(), command, { expiresIn: expiresInSeconds });
  },
};

const emailDispatcher = {
  sendEmail: async ({ to, subject, text, html }) => {
    if (env.USE_LOCAL_MOCK_AWS) {
      localStore.sentEmails.push({
        to,
        subject,
        text,
        html,
        sentAt: new Date().toISOString(),
      });
      return { messageId: `local-${Date.now()}` };
    }
    return getRealSesClient().send(
      new SendEmailCommand({
        Source: env.SES_FROM_EMAIL,
        Destination: { ToAddresses: [to] },
        Message: {
          Subject: { Data: subject },
          Body: {
            Text: { Data: text },
            ...(html ? { Html: { Data: html } } : {}),
          },
        },
      })
    );
  },
};

module.exports = {
  docClient,
  s3Storage,
  emailDispatcher,
  getCognitoClient,
};
