async function sendNotification(userId, payload) {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[Notification] user=${userId} title="${payload.title}" body="${payload.body}"`);
  }
  return { delivered: true, channel: 'mock' };
}

module.exports = { sendNotification };
