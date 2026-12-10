const { PutCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const env = require('../config/env');
const { docClient } = require('../config/awsClients');

const notificationDao = {
  putNotification: async (notif) => {
    const record = {
      PK: `NOTIF#${notif.userId}`,
      SK: `${notif.createdAt}#${notif.notifId}`,
      GSI1PK: 'ENTITY#NOTIFICATION',
      GSI1SK: `${notif.createdAt}#${notif.notifId}`,
      entityType: 'NOTIFICATION',
      ...notif,
    };
    await docClient.send(
      new PutCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Item: record,
      })
    );
    return record;
  },

  listForUser: async (userId, { limit = 50 } = {}) => {
    const res = await docClient.send(
      new QueryCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: {
          ':pk': `NOTIF#${userId}`,
        },
        ScanIndexForward: false,
        Limit: limit,
      })
    );
    return res.Items || [];
  },
};

module.exports = notificationDao;
