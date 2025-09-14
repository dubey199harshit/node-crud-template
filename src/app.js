const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const databaseManager = require('./config/database');
const { authenticateToken } = require('./middleware/auth');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Initialize database connections and tables
async function initializeApp() {
  try {
    databaseManager.loadConfigurations();
    await databaseManager.initializeTables();
    
    // Import routes
    const crudRoutes = require('./routes/crudRoutes');
    const authRoutes = require('./routes/authRoutes');

    // Authentication middleware
    app.use(authenticateToken);

    // Auth routes
    app.use('/api/auth', authRoutes);

    // Use CRUD routes
    app.use('/api', crudRoutes);

    // Health check endpoint
    app.get('/health', (req, res) => {
      res.json({ 
        status: 'OK', 
        message: 'Auto CRUD Generator API is running',
        timestamp: new Date().toISOString()
      });
    });

    // Error handling middleware
    app.use((err, req, res, next) => {
      console.error('Error:', err);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
      });
    });

    // 404 handler
    app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        message: 'Endpoint not found'
      });
    });

    // Start server
    app.listen(PORT, () => {
      console.log(`Auto CRUD Generator API running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
      console.log(`API endpoints: http://localhost:${PORT}/api`);
    });

  } catch (error) {
    console.error('Failed to initialize application:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  await databaseManager.closeAll();
  process.exit(0);
});

// Initialize the application
initializeApp();

module.exports = app;