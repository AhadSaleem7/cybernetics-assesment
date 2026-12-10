const env = require('./config/env');
const createApp = require('./app');

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`StockFlow API listening on http://localhost:${env.PORT}`);
  console.log(`AWS Mode: ${env.USE_LOCAL_MOCK_AWS ? 'Local Mock Store' : 'Live AWS DynamoDB/S3/Cognito'}`);
});
