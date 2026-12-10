const { QueryCommand } = require('@aws-sdk/lib-dynamodb');
const env = require('../config/env');
const { docClient } = require('../config/awsClients');

async function queryAllByGsi1(gsi1pk, { scanIndexForward = false } = {}) {
  const items = [];
  let exclusiveStartKey;

  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :gsi1pk',
        ExpressionAttributeValues: {
          ':gsi1pk': gsi1pk,
        },
        ScanIndexForward: scanIndexForward,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );
    if (res.Items) {
      items.push(...res.Items);
    }
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);

  return items;
}

module.exports = { queryAllByGsi1 };
