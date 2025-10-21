const express = require('express');
const router = express.Router();
const Participant = require('../models/Participant');

const participantModel = new Participant();

// POST /api/participants - Add participants (reporters and publics) for a round
router.post('/', async (req, res) => {
    try {
        const { roundId, reporters, publics } = req.body;
        
        console.log('🔍 [DEBUG] Adding participants for round:', roundId);
        console.log('🔍 [DEBUG] Reporters:', reporters);
        console.log('🔍 [DEBUG] Publics:', publics);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        if (!Array.isArray(reporters) || !Array.isArray(publics)) {
            return res.status(400).json({
                success: false,
                error: 'Reporters and publics must be arrays'
            });
        }

        const participants = await participantModel.addParticipants(roundId, reporters, publics);
        
        console.log('✅ [DEBUG] Participants added successfully:', participants);

        res.json({
            success: true,
            participants: participants
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error adding participants:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/participants/:roundId - Get all participants for a round
router.get('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching participants for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const participants = await participantModel.getByRoundId(roundId);
        
        console.log('✅ [DEBUG] Participants fetched successfully:', participants);

        res.json({
            success: true,
            participants: participants
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching participants:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/participants/:roundId/grouped - Get participants grouped by role
router.get('/:roundId/grouped', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching grouped participants for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const grouped = await participantModel.getGroupedByRole(roundId);
        
        console.log('✅ [DEBUG] Grouped participants fetched:', grouped);

        res.json({
            success: true,
            data: grouped
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching grouped participants:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/participants/:roundId/reporters - Get only reporters for a round
router.get('/:roundId/reporters', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching reporters for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const reporters = await participantModel.getReporters(roundId);
        
        console.log('✅ [DEBUG] Reporters fetched:', reporters);

        res.json({
            success: true,
            reporters: reporters
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching reporters:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// DELETE /api/participants/:roundId - Delete all participants for a round
router.delete('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Deleting participants for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        await participantModel.deleteByRoundId(roundId);
        
        console.log('✅ [DEBUG] Participants deleted successfully');

        res.json({
            success: true,
            message: 'Participants deleted successfully'
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error deleting participants:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;

