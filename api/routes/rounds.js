const express = require('express');
const router = express.Router();
const Round = require('../models/Round');
const Vote = require('../models/Vote');
const Score = require('../models/Score');
const Card = require('../models/Card');
const Proposal = require('../models/Proposal');

// GET /api/rounds/:id - Get round details
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const round = await Round.getRoundWithDetails(id);
        
        if (!round) {
            return res.status(404).json({ success: false, error: 'Round not found' });
        }

        res.json({ success: true, data: round });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/rounds/:id/status - Update step status
router.put('/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!['pending', 'active', 'paused', 'completed', 'cancelled'].includes(status)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid status. Must be pending, active, paused, completed, or cancelled' 
            });
        }

        const step = await Round.update(id, { status });
        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/start - Start step
router.post('/:id/start', async (req, res) => {
    try {
        const { id } = req.params;
        const step = await Round.startStep(id);
        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/pause - Pause step
router.post('/:id/pause', async (req, res) => {
    try {
        const { id } = req.params;
        const step = await Round.pauseStep(id);
        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/resume - Resume step
router.post('/:id/resume', async (req, res) => {
    try {
        const { id } = req.params;
        const step = await Round.resumeStep(id);
        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/complete - Complete step
router.post('/:id/complete', async (req, res) => {
    try {
        const { id } = req.params;
        const step = await Round.completeStep(id);
        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/assignments - Get round assignments
router.get('/:id/assignments', async (req, res) => {
    try {
        const { id } = req.params;
        const assignments = await Round.getAssignments(id);
        res.json({ success: true, data: assignments });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/assignments - Assign subgroup to user
router.post('/:id/assignments', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId, subgroupId } = req.body;

        if (!userId || !subgroupId) {
            return res.status(400).json({ 
                success: false, 
                error: 'User ID and Subgroup ID are required' 
            });
        }

        const result = await Round.assignSubgroup(id, userId, subgroupId);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/available-subgroups - Get available subgroups for assignment
router.get('/:id/available-subgroups', async (req, res) => {
    try {
        const { id } = req.params;
        const Subgroup = require('../models/Subgroup');
        const subgroups = await Subgroup.getAvailableSubgroupsForRound(id);
        res.json({ success: true, data: subgroups });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/subgroup-distribution - Get subgroup distribution
router.get('/:id/subgroup-distribution', async (req, res) => {
    try {
        const { id } = req.params;
        const Subgroup = require('../models/Subgroup');
        const distribution = await Subgroup.getSubgroupDistributionByRound(id);
        res.json({ success: true, data: distribution });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/draw-event-card - Draw event card for round
router.post('/:id/draw-event-card', async (req, res) => {
    try {
        const { id } = req.params;
        const { eventCardId } = req.body;

        let cardId = eventCardId;
        
        // If no specific card requested, draw random
        if (!cardId) {
            const randomCard = await Card.getRandomEventCard(id);
            if (!randomCard) {
                return res.status(404).json({ 
                    success: false, 
                    error: 'No available event cards for this lab' 
                });
            }
            cardId = randomCard.id;
        }

        const result = await Round.drawEventCard(id, cardId);
        const card = await Card.db.get('SELECT * FROM event_cards WHERE id = ?', [cardId]);
        
        res.json({ success: true, data: { ...result, card } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/draw-impact-card - Draw impact card for round
router.post('/:id/draw-impact-card', async (req, res) => {
    try {
        const { id } = req.params;
        const { impactCardId } = req.body;

        let cardId = impactCardId;
        
        // If no specific card requested, draw random
        if (!cardId) {
            const randomCard = await Card.getRandomImpactCard(id);
            if (!randomCard) {
                return res.status(404).json({ 
                    success: false, 
                    error: 'No available impact cards for this lab' 
                });
            }
            cardId = randomCard.id;
        }

        const result = await Round.drawImpactCard(id, cardId);
        const card = await Card.db.get('SELECT * FROM impact_cards WHERE id = ?', [cardId]);
        
        res.json({ success: true, data: { ...result, card } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/activate-society-event - Activate society event
router.post('/:id/activate-society-event', async (req, res) => {
    try {
        const { id } = req.params;
        const { societyEventId, details } = req.body;

        if (!societyEventId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Society event ID is required' 
            });
        }

        const result = await Round.activateSocietyEvent(id, societyEventId, details);
        const event = await Card.db.get('SELECT * FROM society_events WHERE id = ?', [societyEventId]);
        
        res.json({ success: true, data: { ...result, event } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/cards - Get all cards for round
router.get('/:id/cards', async (req, res) => {
    try {
        const { id } = req.params;
        const cards = await Card.getRoundCards(id);
        res.json({ success: true, data: cards });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/proposals - Get proposals for round
router.get('/:id/proposals', async (req, res) => {
    try {
        const { id } = req.params;
        const proposals = await Proposal.getProposalsByRound(id);
        res.json({ success: true, data: proposals });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/available-proposals - Get available proposals for round
router.get('/:id/available-proposals', async (req, res) => {
    try {
        const { id } = req.params;
        const proposals = await Proposal.getAvailableProposals(id);
        res.json({ success: true, data: proposals });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/voting-results - Get voting results for round
router.get('/:id/voting-results', async (req, res) => {
    try {
        const { id } = req.params;
        const results = await Vote.getVotingResults(id);
        res.json({ success: true, data: results });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/approved-proposals - Get approved proposals for a specific round
router.get('/:id/approved-proposals', async (req, res) => {
    try {
        const { id } = req.params;
        const approvedProposals = await Vote.getApprovedProposals(id);
        res.json({ success: true, data: approvedProposals });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/lab/:labId/approved-proposals - Get all approved proposals for a lab
router.get('/lab/:labId/approved-proposals', async (req, res) => {
    try {
        const { labId } = req.params;
        const sql = `
            SELECT 
                rvr.*,
                p.text as proposal_text,
                p.short as proposal_short,
                p.score_innovation,
                p.score_justice,
                p.score_sustainability,
                r.round_id,
                r.step_name
            FROM round_voting_results rvr
            JOIN proposals p ON rvr.proposal_id = p.id
            JOIN rounds r ON rvr.round_id = r.id
            WHERE r.lab_id = ? AND rvr.approved = 1
            ORDER BY r.round_id ASC, rvr.votes_for DESC
        `;
        
        const approvedProposals = await Round.db.all(sql, [labId]);
        res.json({ success: true, data: approvedProposals });
    } catch (error) {
        console.error('❌ Error fetching approved proposals:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/scores - Get scores for round
router.get('/:id/scores', async (req, res) => {
    try {
        const { id } = req.params;
        const { type = 'both' } = req.query; // 'group', 'player', or 'both'

        const result = {};

        if (type === 'group' || type === 'both') {
            result.groupScores = await Score.getGroupScores(id);
        }

        if (type === 'player' || type === 'both') {
            result.playerScores = await Score.getPlayerSatisfactions(id);
        }

        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rounds/:id/calculate-scores - Calculate and save scores
router.post('/:id/calculate-scores', async (req, res) => {
    try {
        const { id } = req.params;
        
        // Calculate both group scores and player satisfactions
        const groupScores = await Score.calculateGroupScores(id);
        const playerScores = await Score.calculatePlayerSatisfactions(id);

        res.json({ 
            success: true, 
            data: { 
                groupScores, 
                playerScores,
                message: 'Scores calculated and saved successfully'
            } 
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/:id/voting-summary - Get voting summary
router.get('/:id/voting-summary', async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await Vote.getVotingSummary(id);
        res.json({ success: true, data: summary });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/lab/:labId/steps - Get all steps for a lab
router.get('/lab/:labId/steps', async (req, res) => {
    try {
        const { labId } = req.params;
        const steps = await Round.getStepsByLab(labId);
        res.json({ success: true, data: steps });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/lab/:labId/current-step - Get current active step
router.get('/lab/:labId/current-step', async (req, res) => {
    try {
        const { labId } = req.params;
        const currentStep = await Round.getCurrentStep(labId);
        res.json({ success: true, data: currentStep });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/lab/:labId/step/:stepName - Get step by name
router.get('/lab/:labId/step/:stepName', async (req, res) => {
    try {
        const { labId, stepName } = req.params;
        const step = await Round.getStepByName(labId, stepName);
        
        if (!step) {
            return res.status(404).json({ success: false, error: 'Step not found' });
        }

        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/lab/:labId/step-order/:stepOrder - Get step by order
router.get('/lab/:labId/step-order/:stepOrder', async (req, res) => {
    try {
        const { labId, stepOrder } = req.params;
        const step = await Round.getStepByOrder(labId, parseInt(stepOrder));
        
        if (!step) {
            return res.status(404).json({ success: false, error: 'Step not found' });
        }

        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rounds/lab/:labId/step-status - Get step status
router.get('/lab/:labId/step-status', async (req, res) => {
    try {
        const { labId } = req.params;
        const { stepName, stepOrder } = req.query;
        const step = await Round.getStepStatus(labId, stepName, stepOrder ? parseInt(stepOrder) : null);
        res.json({ success: true, data: step });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
