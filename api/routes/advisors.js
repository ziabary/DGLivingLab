const express = require('express');
const router = express.Router();
const Advisor = require('../models/Advisor');

const advisorModel = new Advisor();

// GET /api/advisors/:roundId - Get all advisors for a specific round
router.get('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching advisors for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const advisors = await advisorModel.getByRoundId(roundId);
        
        console.log('✅ [DEBUG] Advisors fetched successfully:', advisors.length);

        res.json({
            success: true,
            advisors: advisors
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching advisors:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/advisors/:roundId/grouped - Get advisors grouped by group
router.get('/:roundId/grouped', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching grouped advisors for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const grouped = await advisorModel.getGroupedByGroup(roundId);
        
        console.log('✅ [DEBUG] Grouped advisors fetched:', Object.keys(grouped).length, 'groups');

        res.json({
            success: true,
            data: grouped
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching grouped advisors:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// POST /api/advisors - Add an advisor
router.post('/', async (req, res) => {
    try {
        const { roundId, name, groupId } = req.body;
        
        console.log('🔍 [DEBUG] Adding advisor:', { roundId, name, groupId });
        
        if (!roundId || !name || !groupId) {
            return res.status(400).json({
                success: false,
                error: 'roundId, name, and groupId are required'
            });
        }

        const advisor = await advisorModel.addAdvisor(roundId, name, groupId);
        
        console.log('✅ [DEBUG] Advisor added successfully:', advisor);

        res.json({
            success: true,
            advisor: advisor
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error adding advisor:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// DELETE /api/advisors/:id - Delete a specific advisor
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log('🔍 [DEBUG] Deleting advisor:', id);
        
        if (!id) {
            return res.status(400).json({
                success: false,
                error: 'Advisor ID is required'
            });
        }

        await advisorModel.deleteAdvisor(id);
        
        console.log('✅ [DEBUG] Advisor deleted successfully');

        res.json({
            success: true,
            message: 'Advisor deleted successfully'
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error deleting advisor:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// DELETE /api/advisors/round/:roundId - Delete all advisors for a round
router.delete('/round/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Deleting all advisors for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        await advisorModel.deleteByRoundId(roundId);
        
        console.log('✅ [DEBUG] All advisors deleted successfully');

        res.json({
            success: true,
            message: 'All advisors deleted successfully'
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error deleting advisors:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;


