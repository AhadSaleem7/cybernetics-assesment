const { PutCommand, GetCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const env = require('../config/env');
const { docClient } = require('../config/awsClients');
const { queryAllByGsi1 } = require('./queryHelper');

const taskDao = {
  putTask: async (task) => {
    const record = {
      PK: `TASK#${task.taskId}`,
      SK: 'META',
      GSI1PK: 'ENTITY#TASK',
      GSI1SK: `${task.createdAt}#${task.taskId}`,
      entityType: 'TASK',
      ...task,
    };
    await docClient.send(
      new PutCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Item: record,
      })
    );
    return record;
  },

  findById: async (taskId) => {
    const res = await docClient.send(
      new GetCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `TASK#${taskId}`, SK: 'META' },
      })
    );
    return res.Item || null;
  },

  deleteById: async (taskId) => {
    await docClient.send(
      new DeleteCommand({
        TableName: env.DYNAMODB_TABLE_NAME,
        Key: { PK: `TASK#${taskId}`, SK: 'META' },
      })
    );
  },

  listAll: async () => queryAllByGsi1('ENTITY#TASK', { scanIndexForward: false }),
};

module.exports = taskDao;
