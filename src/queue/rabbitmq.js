import amqplib from 'amqplib';
import { logger } from '../utils/logger.js';

let connection = null;
let channel = null;

export async function connectRabbitMQ() {
  const url = process.env.RABBITMQ_URL;
  if (!url) {
    logger.warn('RABBITMQ_URL not set; queue features disabled');
    return null;
  }
  try {
    connection = await amqplib.connect(url);
    channel = await connection.createChannel();
    logger.info('Connected to RabbitMQ');
    return channel;
  } catch (err) {
    logger.error('RabbitMQ connection failed:', err.message);
    return null;
  }
}

export async function publish(queueName, messageObj) {
  if (!channel) return false;
  await channel.assertQueue(queueName, { durable: true });
  const payload = Buffer.from(JSON.stringify(messageObj));
  return channel.sendToQueue(queueName, payload, { persistent: true });
}

export async function consume(queueName, handler) {
  if (!channel) return;
  await channel.assertQueue(queueName, { durable: true });
  await channel.consume(queueName, async (msg) => {
    if (!msg) return;
    try {
      const data = JSON.parse(msg.content.toString());
      await handler(data);
      channel.ack(msg);
    } catch (e) {
      logger.error('Queue handler error:', e);
      channel.nack(msg, false, false);
    }
  });
}



