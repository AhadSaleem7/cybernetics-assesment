const { PutCommand, GetCommand, DeleteCommand, BatchWriteCommand } = require('@aws-sdk/lib-dynamodb');
const env = require('../config/env');
const { docClient } = require('../config/awsClients');
const { queryAllByGsi1 } = require('./queryHelper');

const inventoryDao = {
  putItem: async (item) => {
    const record = {
      PK: `INV#${item.itemId}`,
      SK: 'META',
      GSI1PK: 'ENTITY#INVENTORY',
      GSI1SK: `${item.createdAt}#${item.itemId}`,
      entityType: 'INVENTORY',
      ...item,
    };
    await docClient.send(
      new PutCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Item: record,
      })
    );
    return record;
  },

  findById: async (itemId) => {
    const res = await docClient.send(
      new GetCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `INV#${itemId}`, SK: 'META' },
      })
    );
    return res.Item || null;
  },

  deleteById: async (itemId) => {
    await docClient.send(
      new DeleteCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `INV#${itemId}`, SK: 'META' },
      })
    );
  },

  listAll: async () => queryAllByGsi1('ENTITY#INVENTORY', { scanIndexForward: false }),

  batchInsert: async (items) => {
    const chunkSize = 25;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize).map((item) => ({
        PutRequest: {
          Item: {
            PK: `INV#${item.itemId}`,
            SK: 'META',
            GSI1PK: 'ENTITY#INVENTORY',
            GSI1SK: `${item.createdAt}#${item.itemId}`,
            entityType: 'INVENTORY',
            ...item,
          },
        },
      }));
      await docClient.send(
        new BatchWriteCommand({
          RequestItems: { [env.DYNAMODB_TABLE_NAME]: chunk },
        })
      );
    }
  },
};

module.exports = inventoryDao;
