const express = require('express');
const router = express.Router();
const PlayerProfile = require('../models/PlayerProfile');

const playerProfileModel = new PlayerProfile();

// POST /api/players - Save multiple player profiles
router.post('/', async (req, res) => {
    try {
        const { roundId, players } = req.body;
        
        console.log('🔍 [DEBUG] Saving player profiles for round:', roundId);
        console.log('🔍 [DEBUG] Number of players:', players?.length);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        if (!Array.isArray(players) || players.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Players array is required and must not be empty'
            });
        }

        const savedPlayers = await playerProfileModel.savePlayerProfiles(roundId, players);
        
        console.log('✅ [DEBUG] Player profiles saved successfully:', savedPlayers.length);

        res.json({
            success: true,
            players: savedPlayers
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error saving player profiles:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/players/:roundId - Get all player profiles for a round
router.get('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching player profiles for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const players = await playerProfileModel.getPlayerProfilesByRound(roundId);
        
        console.log('✅ [DEBUG] Player profiles fetched:', players.length);

        res.json({
            success: true,
            players: players
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching player profiles:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/players/:roundId/:playerNumber - Get specific player profile
router.get('/:roundId/:playerNumber', async (req, res) => {
    try {
        const { roundId, playerNumber } = req.params;
        
        console.log('🔍 [DEBUG] Fetching player profile:', roundId, playerNumber);
        
        if (!roundId || !playerNumber) {
            return res.status(400).json({
                success: false,
                error: 'Round ID and player number are required'
            });
        }

        const player = await playerProfileModel.getPlayerProfileByNumber(roundId, parseInt(playerNumber));
        
        if (!player) {
            return res.status(404).json({
                success: false,
                error: 'Player profile not found'
            });
        }

        console.log('✅ [DEBUG] Player profile fetched:', player.name);

        res.json({
            success: true,
            player: player
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching player profile:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/players/names/all - Get all existing player names
router.get('/names/all', async (req, res) => {
    try {
        console.log('🔍 [DEBUG] Fetching all player names');
        
        const names = await playerProfileModel.getAllPlayerNames();
        
        console.log('✅ [DEBUG] Player names fetched:', names.length);

        res.json({
            success: true,
            names: names
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching player names:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/players/names/search?q=query - Search for similar names
router.get('/names/search', async (req, res) => {
    try {
        const { q } = req.query;
        
        console.log('🔍 [DEBUG] Searching names with query:', q);
        
        if (!q || q.trim().length === 0) {
            return res.json({
                success: true,
                names: []
            });
        }

        const names = await playerProfileModel.searchNames(q);
        
        console.log('✅ [DEBUG] Found names:', names.length);

        res.json({
            success: true,
            names: names
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error searching names:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/players/:roundId/statistics - Get player statistics for final result
router.get('/:roundId/statistics', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching player statistics for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const statistics = await playerProfileModel.getPlayerStatistics(roundId);
        
        console.log('✅ [DEBUG] Player statistics fetched');

        res.json({
            success: true,
            statistics: statistics
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching player statistics:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// DELETE /api/players/:roundId - Delete all player profiles for a round
router.delete('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Deleting player profiles for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        await playerProfileModel.deleteByRoundId(roundId);
        
        console.log('✅ [DEBUG] Player profiles deleted successfully');

        res.json({
            success: true,
            message: 'Player profiles deleted successfully'
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error deleting player profiles:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;

