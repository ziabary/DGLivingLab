const express = require('express');
const router = express.Router();
const Suggestion = require('../models/Suggestion');

const suggestionModel = new Suggestion();

// POST /api/suggestions - Save suggestions for a round
router.post('/', async (req, res) => {
    try {
        const { roundId, proposalIds } = req.body;
        
        console.log('🔍 [DEBUG] Saving suggestions for round:', roundId);
        console.log('🔍 [DEBUG] Proposal IDs:', proposalIds);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        if (!Array.isArray(proposalIds) || proposalIds.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Proposal IDs array is required and must not be empty'
            });
        }

        const suggestions = await suggestionModel.saveSuggestions(roundId, proposalIds);
        
        console.log('✅ [DEBUG] Suggestions saved successfully:', suggestions.length);

        res.json({
            success: true,
            suggestions: suggestions
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error saving suggestions:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/suggestions/by-round-number/:roundNumber - Get suggestions from most recent Step3
// MUST be before /:roundId route to match correctly
// NOTE: This is a temporary solution. We should refactor to use (roundId, stepId) structure
router.get('/by-round-number/:roundNumber', async (req, res) => {
    try {
        const { roundNumber } = req.params;
        
        console.log('🔍 [DEBUG] Fetching suggestions for most recent Step3...');
        
        // Find the MOST RECENT Step3's round_id
        // Step4 immediately follows Step3, so we want the last Step3 that was created
        const BaseModel = require('../models/BaseModel');
        const baseModel = new BaseModel();
        
        const query = `
            SELECT id, round_number, created_at
            FROM rounds 
            WHERE step_name = 'step3intergroups'
            ORDER BY created_at DESC 
            LIMIT 1
        `;
        
        const row = await baseModel.db.get(query);
        
        if (!row) {
            console.warn('⚠️ [DEBUG] No step3intergroups round found');
            return res.json({
                success: true,
                suggestions: []
            });
        }
        
        console.log('🔍 [DEBUG] Found most recent step3intergroups round_id:', row.id, 'created_at:', row.created_at);
        const suggestions = await suggestionModel.getSuggestions(row.id);
        
        console.log('✅ [DEBUG] Suggestions fetched:', suggestions.length);

        res.json({
            success: true,
            suggestions: suggestions
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching suggestions:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/suggestions/:roundId - Get suggestions for a round
router.get('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching suggestions for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const suggestions = await suggestionModel.getSuggestions(roundId);
        
        console.log('✅ [DEBUG] Suggestions fetched:', suggestions.length);

        res.json({
            success: true,
            suggestions: suggestions
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching suggestions:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// DELETE /api/suggestions/:roundId - Delete suggestions for a round
router.delete('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Deleting suggestions for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        await suggestionModel.deleteSuggestions(roundId);
        
        console.log('✅ [DEBUG] Suggestions deleted successfully');

        res.json({
            success: true,
            message: 'Suggestions deleted successfully'
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error deleting suggestions:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;

