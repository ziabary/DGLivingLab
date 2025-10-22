const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

// Import routes
const labsRouter = require('./routes/labs');
const roundsRouter = require('./routes/rounds');
const votesRouter = require('./routes/votes');
const usersRouter = require('./routes/users');
const proposalsRouter = require('./routes/proposals');
const cardsRouter = require('./routes/cards');
const subgroupsRouter = require('./routes/subgroups');
const stateRouter = require('./routes/state');
const storiesRouter = require('./routes/stories');
const scoresRouter = require('./routes/scores');
const cardHoldersRouter = require('./routes/cardHolders');

// Import middleware
const errorHandler = require('./middleware/errorHandler');

// Import database
const database = require('./utils/database');

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
    origin: process.env.NODE_ENV === 'production' 
        ? ['https://yourdomain.com'] // Replace with your production domain
        : ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // Limit each IP to 1000 requests per windowMs
    message: {
        success: false,
        error: 'Too many requests from this IP, please try again later.'
    }
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// API routes
app.use('/api/labs', labsRouter);
app.use('/api/rounds', roundsRouter);
app.use('/api/votes', votesRouter);
app.use('/api/users', usersRouter);
app.use('/api/proposals', proposalsRouter);
app.use('/api/cards', cardsRouter);
app.use('/api/subgroups', subgroupsRouter);
app.use('/api/state', stateRouter);
app.use('/api/stories', storiesRouter);
app.use('/api/scores', scoresRouter);
app.use('/api/card-holders', cardHoldersRouter);

// API health check
app.get('/api/health', (req, res) => {
    res.json({ 
        success: true, 
        message: 'DG-LivingLab API is running',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// API documentation endpoint
app.get('/api', (req, res) => {
    res.json({
        success: true,
        message: 'DG-LivingLab API',
        version: '1.0.0',
        endpoints: {
            labs: '/api/labs',
            rounds: '/api/rounds',
            votes: '/api/votes',
            users: '/api/users',
            proposals: '/api/proposals',
            cards: '/api/cards',
            subgroups: '/api/subgroups',
            health: '/api/health'
        },
        documentation: {
            description: 'Living Lab Management API for Data Governance',
            features: [
                'Lab session management',
                'Multi-round workflow support',
                'Subgroup-based participant assignments',
                'Proposal voting system',
                'Event and impact card system',
                'Automated scoring calculations',
                'Society event management'
            ]
        }
    });
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({
        success: false,
        error: 'API endpoint not found',
        path: req.originalUrl
    });
});

// Global error handler
app.use(errorHandler);

// Initialize database and start server
const initializeAPI = async () => {
    try {
        console.log('Initializing DG-LivingLab API...');
        
        // Initialize database
        await database.initialize();
        console.log('✅ Database initialized successfully');
        
        // Seed initial data
        await database.seedInitialData();
        console.log('✅ Initial data seeded successfully');
        
        console.log('🚀 DG-LivingLab API ready');
        
        return app;
    } catch (error) {
        console.error('❌ Failed to initialize API:', error);
        throw error;
    }
};

module.exports = { app, initializeAPI };
