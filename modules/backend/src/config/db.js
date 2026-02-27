const mongoose = require('mongoose');
const logger = require('../utils/logger');
const config = require('./index');

/**
 * Connect to MongoDB using the MONGO_URI env variable.
 * Retries are handled automatically by Mongoose's built-in reconnect logic.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(config.db.uri, {
      serverSelectionTimeoutMS: config.db.serverSelectionTimeoutMS,
      socketTimeoutMS: config.db.socketTimeoutMS,
      ...(config.db.maxPoolSize && { maxPoolSize: config.db.maxPoolSize }),
    });

    logger.info(`MongoDB connected: ${conn.connection.host} (${config.nodeEnv})`);

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected — attempting to reconnect…');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB reconnected');
    });

  } catch (error) {
    logger.error(`MongoDB connection error: ${error.message}`);
    // Exit process so supervisor / Docker can restart cleanly
    process.exit(1);
  }
};

module.exports = connectDB;
