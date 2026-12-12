import { createApp } from './app.mjs';
const port = Number(process.env.PORT) || 3001;
const host = process.env.HOST || '127.0.0.1';
createApp().listen(port, host, () =>
  console.log(`EduAI is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`),
);
