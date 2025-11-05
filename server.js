// Load environment variables from .env file
require('dotenv').config();

const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const { initializeAPI } = require('./api');

const app = express();
const PORT = process.env.PORT || 3000;

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Initialize API
let apiApp = null;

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
        await initializeAPI();
        
        // Mount API routes using require after initialization
        app.use('/api/auth', require('./api/routes/auth'));
        app.use('/api/viewer-state', require('./api/routes/viewer-state')); // Single comprehensive endpoint for viewer
        app.use('/api/step1-state', require('./api/routes/step1-state'));
        app.use('/api/step2-state', require('./api/routes/step2-state'));
        app.use('/api/labs', require('./api/routes/labs'));
        app.use('/api/rounds', require('./api/routes/rounds'));
        app.use('/api/votes', require('./api/routes/votes'));
        app.use('/api/users', require('./api/routes/users'));
        app.use('/api/proposals', require('./api/routes/proposals'));
        app.use('/api/cards', require('./api/routes/cards'));
        app.use('/api/subgroups', require('./api/routes/subgroups'));
        app.use('/api/state', require('./api/routes/state'));
        app.use('/api/stories', require('./api/routes/stories'));
        app.use('/api/news', require('./api/routes/news'));
        app.use('/api/participants', require('./api/routes/participants'));
        app.use('/api/players', require('./api/routes/players'));
        app.use('/api/advisors', require('./api/routes/advisors'));
        app.use('/api/suggestions', require('./api/routes/suggestions'));
        app.use('/api/scores', require('./api/routes/scores'));
        app.use('/api/event-actions', require('./api/routes/eventActions'));
        app.use('/api/card-holders', require('./api/routes/cardHolders'));
        
        // API documentation endpoint
        app.get('/api', (req, res) => {
            res.json({
                success: true,
                message: 'DG-LivingLab API',
                version: '1.0.0',
                endpoints: {
                    auth: '/api/auth',
                    viewerState: '/api/viewer-state (comprehensive viewer data)',
                    labs: '/api/labs',
                    rounds: '/api/rounds',
                    votes: '/api/votes',
                    users: '/api/users',
                    proposals: '/api/proposals',
                    cards: '/api/cards',
                    subgroups: '/api/subgroups',
                    state: '/api/state',
                    stories: '/api/stories',
                    news: '/api/news',
                    participants: '/api/participants',
                    players: '/api/players',
                    advisors: '/api/advisors',
                    suggestions: '/api/suggestions',
                    scores: '/api/scores',
                    eventActions: '/api/event-actions',
                    cardHolders: '/api/card-holders',
                    health: '/health'
                }
            });
        });
        
        // Serve static files from ui directory (after API routes)
        app.use(express.static(path.join(__dirname, 'ui')));
        
        // Serve main page (viewer)
        app.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, 'ui', 'index.html'));
        });
        
        // Serve control panel page
        app.get('/control', (req, res) => {
            res.sendFile(path.join(__dirname, 'ui', 'control.html'));
        });
        
        // Start server listening on all interfaces
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`🚀 DG-LivingLab server running on 0.0.0.0:${PORT}`);
            console.log(`🌐 Local:    http://localhost:${PORT}`);
            console.log(`🌐 Network:  http://<your-host-ip>:${PORT}`);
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
