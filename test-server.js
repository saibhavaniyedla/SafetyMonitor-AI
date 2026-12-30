import express from 'express';

const app = express();
const port = 3002;

app.get('/health', (_req, res) => {
  res.send('ok');
});

app.listen(port, () => {
  console.log(`Test server running on http://localhost:${port}`);
});