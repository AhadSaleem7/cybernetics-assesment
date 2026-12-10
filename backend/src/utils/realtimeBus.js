const { EventEmitter } = require('events');

class RealtimeBus extends EventEmitter {
  publish(eventType, payload) {
    const event = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: eventType,
      payload,
      timestamp: new Date().toISOString(),
    };
    this.emit('broadcast', event);
    return event;
  }
}

module.exports = new RealtimeBus();
