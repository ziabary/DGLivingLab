const express = require('express');
const path = require('path');
const { initializeAPI } = require('./api');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize API
let apiApp = null;

// Serve static files from ui directory
app.use(express.static(path.join(__dirname, 'ui')));

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'ui', 'index.html'));
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        api: apiApp ? 'ready' : 'initializing'
    });
});

// Initialize and start server
const startServer = async () => {
    try {
        console.log('🚀 Starting DG-LivingLab server...');
        
        // Initialize API
        apiApp = await initializeAPI();
        
        // Mount API routes
        app.use('/api', apiApp);
        
        // Start server
        app.listen(PORT, () => {
            console.log(`🚀 DG-LivingLab server running on port ${PORT}`);
            console.log(`🌐 Open http://localhost:${PORT} in your browser`);
            console.log(`📊 Health check: http://localhost:${PORT}/health`);
            console.log(`🔗 API documentation: http://localhost:${PORT}/api`);
            console.log(`🗄️  Database: SQLite at ./data/living_lab.db`);
        });
        
    } catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down server...');
    if (apiApp && apiApp.locals.database) {
        await apiApp.locals.database.close();
    }
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n🛑 Shutting down server...');
    if (apiApp && apiApp.locals.database) {
        await apiApp.locals.database.close();
    }
    process.exit(0);
});

// Start the server
startServer();

module.exports = app;
