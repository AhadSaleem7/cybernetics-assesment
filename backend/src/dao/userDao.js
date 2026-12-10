const { PutCommand, GetCommand, QueryCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const env = require('../config/env');
const { docClient } = require('../config/awsClients');

const userDao = {
  createUser: async (user) => {
    const item = {
      PK: `USER#${user.userId}`,
      SK: 'PROFILE',
      GSI1PK: `EMAIL#${user.email.toLowerCase()}`,
      GSI1SK: 'USER',
      entityType: 'USER',
      ...user,
      email: user.email.toLowerCase(),
    };
    await docClient.send(
      new PutCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Item: item,
      })
    );
    return item;
  },

  findByEmail: async (email) => {
    const res = await docClient.send(
      new QueryCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :gsi1pk',
        ExpressionAttributeValues: {
          ':gsi1pk': `EMAIL#${email.toLowerCase()}`,
        },
        Limit: 1,
      })
    );
    return res.Items && res.Items[0] ? res.Items[0] : null;
  },

  findById: async (userId) => {
    const res = await docClient.send(
      new GetCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `USER#${userId}`, SK: 'PROFILE' },
      })
    );
    return res.Item || null;
  },

  saveOtp: async ({ email, purpose, otpHash, expiresAt }) => {
    const item = {
      PK: `OTP#${email.toLowerCase()}`,
      SK: purpose,
      otpHash,
      expiresAt,
      createdAt: new Date().toISOString(),
    };
    await docClient.send(
      new PutCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Item: item,
      })
    );
    return item;
  },

  getOtp: async ({ email, purpose }) => {
    const res = await docClient.send(
      new GetCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `OTP#${email.toLowerCase()}`, SK: purpose },
      })
    );
    return res.Item || null;
  },

  deleteOtp: async ({ email, purpose }) => {
    await docClient.send(
      new DeleteCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `OTP#${email.toLowerCase()}`, SK: purpose },
      })
    );
  },
};

module.exports = userDao;
