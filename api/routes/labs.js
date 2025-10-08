const express = require('express');
const router = express.Router();
const Lab = require('../models/Lab');
const Round = require('../models/Round');
const User = require('../models/User');

// GET /api/labs - Get all labs
router.get('/', async (req, res) => {
    try {
        const labs = await Lab.getActiveLabs();
        res.json({ success: true, data: labs });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/labs/:id - Get specific lab with details
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const lab = await Lab.getLabWithRounds(id);
        
        if (!lab) {
            return res.status(404).json({ success: false, error: 'Lab not found' });
        }

        // Get participants
        const participants = await Lab.getParticipants(id);
        lab.participants = participants;

        res.json({ success: true, data: lab });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/labs - Create new lab
router.post('/', async (req, res) => {
    try {
        const { name } = req.body;
        
        if (!name) {
            return res.status(400).json({ success: false, error: 'Lab name is required' });
        }

        const lab = await Lab.createLab(name);
        res.status(201).json({ success: true, data: lab });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/labs/:id - Update lab
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (status !== undefined) updateData.status = status;

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields to update' });
        }

        const lab = await Lab.update(id, updateData);
        res.json({ success: true, data: lab });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/labs/:id - Delete lab
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await Lab.delete(id);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/labs/:id/participants - Add participant to lab
router.post('/:id/participants', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ success: false, error: 'User ID is required' });
        }

        // Check if user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        const result = await Lab.addParticipant(id, userId);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/labs/:id/participants/:userId - Remove participant from lab
router.delete('/:id/participants/:userId', async (req, res) => {
    try {
        const { id, userId } = req.params;
        const result = await Lab.removeParticipant(id, userId);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/labs/:id/participants - Get lab participants
router.get('/:id/participants', async (req, res) => {
    try {
        const { id } = req.params;
        const participants = await Lab.getParticipants(id);
        res.json({ success: true, data: participants });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/labs/:id/workflow - Create complete lab workflow
router.post('/:id/workflow', async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if workflow already exists
        const existingSteps = await Round.getStepsByLab(id);
        if (existingSteps.length > 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'Workflow already exists for this lab' 
            });
        }

        const steps = await Round.createLabWorkflow(id);
        res.status(201).json({ success: true, data: steps });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/labs/:id/rounds - Create new round for lab
router.post('/:id/rounds', async (req, res) => {
    try {
        const { id } = req.params;
        const { roundNumber, durationMinutes } = req.body;

        // Get next round number if not provided
        let nextRoundNumber = roundNumber;
        if (!nextRoundNumber) {
            nextRoundNumber = await Round.getNextRoundNumber(id);
        }

        // Check if round already exists
        const existingRounds = await Round.getRoundsByLab(id);
        const roundExists = existingRounds.some(r => r.round_number === nextRoundNumber);
        
        if (roundExists) {
            return res.status(400).json({ 
                success: false, 
                error: `Round ${nextRoundNumber} already exists for this lab` 
            });
        }

        const round = await Round.createRound(id, nextRoundNumber, durationMinutes);
        res.status(201).json({ success: true, data: round });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/labs/:id/rounds - Get all rounds for lab
router.get('/:id/rounds', async (req, res) => {
    try {
        const { id } = req.params;
        const rounds = await Round.getRoundsByLab(id);
        res.json({ success: true, data: rounds });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/labs/:id/complete - Complete lab
router.post('/:id/complete', async (req, res) => {
    try {
        const { id } = req.params;
        const lab = await Lab.completeLab(id);
        res.json({ success: true, data: lab });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/labs/:id/cancel - Cancel lab
router.post('/:id/cancel', async (req, res) => {
    try {
        const { id } = req.params;
        const lab = await Lab.cancelLab(id);
        res.json({ success: true, data: lab });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
