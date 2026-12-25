export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/whoknows',
  // On unless it is turned off, so a visitor can try the live demo. A real team should turn it off.
  demoLogin: process.env.DEMO_LOGIN !== 'off',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
