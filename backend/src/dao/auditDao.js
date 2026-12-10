const { PutCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const env = require('../config/env');
const { docClient } = require('../config/awsClients');

const auditDao = {
  recordLog: async (entry) => {
    const item = {
      PK: `AUDIT#${entry.entityType}`,
      SK: `${entry.timestamp}#${entry.auditId}`,
      GSI1PK: 'ENTITY#AUDIT',
      GSI1SK: `${entry.timestamp}#${entry.auditId}`,
      ...entry,
    };
    await docClient.send(
      new PutCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Item: item,
      })
    );
    return item;
  },

  listRecentLogs: async ({ limit = 100 } = {}) => {
    const res = await docClient.send(
      new QueryCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :gsi1pk',
        ExpressionAttributeValues: {
          ':gsi1pk': 'ENTITY#AUDIT',
        },
        ScanIndexForward: false,
        Limit: limit,
      })
    );
    return res.Items || [];
  },
};

module.exports = auditDao;
