// Application Configuration
export const CONFIG = {
    // API Configuration
    API: {
        // Set to true to use mock API, false to use real API
        USE_MOCK_API: false,
        
        // API Base URL
        BASE_URL: window.location.origin,
        
        // API Endpoints
        ENDPOINTS: {
            STATE: '/api/state',
            NEWS: '/api/news',
            SUGGESTIONS: '/api/suggestions',
            SCORES: '/api/scores',
            USERS: '/api/users',
            PROPOSALS: '/api/proposals',
            CARDS: '/api/cards',
            SUBGROUPS: '/api/subgroups',
            LABS: '/api/labs',
            ROUNDS: '/api/rounds',
            VOTES: '/api/votes'
        }
    },
    
    // Application Settings
    APP: {
        // State persistence key
        STATE_KEY: 'dgll_state_v1',
        
        // Suggestions key
        SUGGESTIONS_KEY: 'dgll_suggestions',
        
        // Auto-save interval (milliseconds)
        AUTO_SAVE_INTERVAL: 5000,
        
        // API timeout (milliseconds)
        API_TIMEOUT: 10000
    },
    
    // Development Settings
    DEV: {
        // Enable debug logging
        DEBUG: true,
        
        // Show API calls in console
        LOG_API_CALLS: true
    }
};

// Helper function to check if mock API should be used
export function shouldUseMockAPI() {
    return CONFIG.API.USE_MOCK_API;
}

// Helper function to get API URL
export function getApiUrl(endpoint) {
    if (shouldUseMockAPI()) {
        return endpoint; // Mock API returns the endpoint as-is
    }
    return `${CONFIG.API.BASE_URL}${endpoint}`;
}

// Helper function to log API calls in development
export function logApiCall(method, url, data = null) {
    if (CONFIG.DEV.LOG_API_CALLS) {
        console.log(`[API] ${method} ${url}`, data);
    }
}
