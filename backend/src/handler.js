const serverless = require('serverless-http');
const createApp = require('./app');

const app = createApp();

module.exports.handler = serverless(app, {
  request(req, event) {
    const stage = event?.requestContext?.stage;
    if (stage && stage !== '$default' && req.url.startsWith(`/${stage}`)) {
      req.url = req.url.slice(stage.length + 1) || '/';
    }
  },
});
