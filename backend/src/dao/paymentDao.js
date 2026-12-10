const { PutCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');
const env = require('../config/env');
const { docClient } = require('../config/awsClients');
const { queryAllByGsi1 } = require('./queryHelper');

const paymentDao = {
  putPayment: async (payment) => {
    const record = {
      PK: `PAY#${payment.paymentId}`,
      SK: 'META',
      GSI1PK: 'ENTITY#PAYMENT',
      GSI1SK: `${payment.createdAt}#${payment.paymentId}`,
      entityType: 'PAYMENT',
      ...payment,
    };
    await docClient.send(
      new PutCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Item: record,
      })
    );
    return record;
  },

  findById: async (paymentId) => {
    const res = await docClient.send(
      new GetCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `PAY#${paymentId}`, SK: 'META' },
      })
    );
    return res.Item || null;
  },

  listAll: async () => queryAllByGsi1('ENTITY#PAYMENT', { scanIndexForward: false }),
};

module.exports = paymentDao;
