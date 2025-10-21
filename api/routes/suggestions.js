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

