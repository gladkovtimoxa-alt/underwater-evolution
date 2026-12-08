require('dotenv').config();

const PORT = process.env.PORT || 8080;

console.log('PORT from .env:', PORT);

const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Ping endpoint - returns exactly "pong" as per requirements
app.get('/ping', (req, res) => {
  console.log('Ping received');
  res.type('text/plain').send('pong');
});

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Ping endpoint: http://localhost:${PORT}/ping`);
});

// Test the ping endpoint after a delay
setTimeout(() => {
  const http = require('http');
  http.get(`http://localhost:${PORT}/ping`, (resp) => {
    let data = '';
    resp.on('data', chunk => { data += chunk; });
    resp.on('end', () => {
      console.log('Response from /ping:', JSON.stringify(data));
      server.close();
      process.exit(0);
    });
  }).on('error', (err) => {
    console.error('Error calling /ping:', err.message);
    server.close();
    process.exit(1);
  });
}, 500);
