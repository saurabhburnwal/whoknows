export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/placement_tracker',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
