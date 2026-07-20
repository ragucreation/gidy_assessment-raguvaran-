require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const logsRoutes = require('./routes/logs');
const Log = require('./models/Log');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/logs-dashboard';

// Configure CORS to allow access from local React dev server
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true
}));

// Increase JSON body limit since 10,000 logs in a single request can exceed standard limits
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ limit: '15mb', extended: true }));

// Register routes
app.use('/api/logs', logsRoutes);

// Simple health check route
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    database: Log.getUseMock() ? 'in-memory-mock' : (mongoose.connection.readyState === 1 ? 'connected' : 'connecting')
  });
});

// Start express server first, then try database connection asynchronously
app.listen(PORT, () => {
  console.log(`Backend server is running on port ${PORT}`);
  
  console.log(`Connecting to MongoDB at: ${MONGODB_URI}...`);
  // Use a 4-second timeout so the server falls back quickly if MongoDB is not running
  mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 4000 })
    .then(() => {
      console.log('Successfully connected to MongoDB.');
      Log.setUseMock(false);
    })
    .catch((err) => {
      console.warn('\n=============================================================');
      console.warn('[DATABASE WARNING] Could not connect to MongoDB server.');
      console.warn('Reason:', err.message);
      console.warn('>>> Falling back to self-healing IN-MEMORY MOCK database. <<<');
      console.warn('Application features (inserting, searching, filtering, stats)');
      console.warn('will work fine using local RAM storage.');
      console.warn('=============================================================\n');
      Log.setUseMock(true);
    });
});
