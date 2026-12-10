const realtimeBus = require('../utils/realtimeBus');

const eventsController = {
  stream: (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event) => {
      res.write(`event: ${event.type}\n`);
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    sendEvent({
      id: 'connected',
      type: 'CONNECTED',
      payload: { userId: req.user.userId, role: req.user.role },
      timestamp: new Date().toISOString(),
    });

    const onBroadcast = (event) => sendEvent(event);
    realtimeBus.on('broadcast', onBroadcast);

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      realtimeBus.off('broadcast', onBroadcast);
    });
  },
};

module.exports = eventsController;
