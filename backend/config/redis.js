const { createClient } = require('redis');

let redisClient;

const connectRedis = async () => {
  try {
    redisClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
    redisClient.on('error', (err) => console.error('Redis error:', err));
    await redisClient.connect();
    console.log('✅ Redis connected');
  } catch (error) {
    console.warn('⚠️  Redis not available, using in-memory fallback:', error.message);
    // Fallback: simple in-memory store for demo/hackathon
    redisClient = {
      _store: {},
      async get(key) { return this._store[key] || null; },
      async set(key, value, opts) { 
        this._store[key] = value;
        if (opts?.EX) setTimeout(() => delete this._store[key], opts.EX * 1000);
      },
      async del(key) { delete this._store[key]; },
      async keys(pattern) { 
        const regex = new RegExp('^' + pattern.replace('*', '.*') + '$');
        return Object.keys(this._store).filter(k => regex.test(k));
      },
    };
  }
};

const getRedis = () => redisClient;

module.exports = connectRedis;
module.exports.getRedis = getRedis;
