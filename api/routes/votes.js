const express = require('express');
const router = express.Router();
const Vote = require('../models/Vote');

// POST /api/votes - Record voting results for a proposal
router.post('/', async (req, res) => {
    try {
        const { roundId, proposalId, votesFor, votesAgainst, votesAbstain, totalVoters } = req.body;

        // Validate required fields
        if (!roundId || !proposalId || votesFor === undefined || votesAgainst === undefined || votesAbstain === undefined || totalVoters === undefined) {
            return res.status(400).json({ 
                success: false, 
                error: 'roundId, proposalId, votesFor, votesAgainst, votesAbstain, and totalVoters are required' 
            });
        }

        // Validate vote counts are non-negative
        if (votesFor < 0 || votesAgainst < 0 || votesAbstain < 0 || totalVoters < 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'Vote counts must be non-negative' 
            });
        }

        const result = await Vote.recordVotingResults(roundId, proposalId, votesFor, votesAgainst, votesAbstain, totalVoters);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/votes/round/:roundId - Get all voting results for a round
router.get('/round/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const results = await Vote.getVotingResults(roundId);
        res.json({ success: true, data: results });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/votes/round/:roundId - Record multiple voting results for a round
router.post('/round/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const { votes } = req.body;

        console.log('🔍 [DEBUG] Saving voting results for round:', roundId);
        console.log('🔍 [DEBUG] Number of votes:', votes?.length);

        if (!votes || !Array.isArray(votes) || votes.length === 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'Votes array is required and must not be empty' 
            });
        }

        // Save each vote
        const results = [];
        for (const vote of votes) {
            const result = await Vote.recordVotingResults(
                roundId, 
                vote.proposalId, 
                vote.votesFor, 
                vote.votesAgainst, 
                vote.votesAbstain, 
                vote.totalVoters
            );
            results.push(result);
        }

        console.log('✅ [DEBUG] All voting results saved successfully');

        res.json({ success: true, data: results });
    } catch (error) {
        console.error('❌ [DEBUG] Error saving voting results:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/votes/round/:roundId/proposal/:proposalId - Get voting result for a specific proposal
router.get('/round/:roundId/proposal/:proposalId', async (req, res) => {
    try {
        const { roundId, proposalId } = req.params;
        const result = await Vote.getVotingResult(roundId, proposalId);
        
        if (!result) {
            return res.status(404).json({ success: false, error: 'Voting result not found' });
        }
        
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/votes/round/:roundId/proposal/:proposalId - Update voting results for a proposal
router.put('/round/:roundId/proposal/:proposalId', async (req, res) => {
    try {
        const { roundId, proposalId } = req.params;
        const { votesFor, votesAgainst, votesAbstain, totalVoters } = req.body;

        // Validate required fields
        if (votesFor === undefined || votesAgainst === undefined || votesAbstain === undefined || totalVoters === undefined) {
            return res.status(400).json({ 
                success: false, 
                error: 'votesFor, votesAgainst, votesAbstain, and totalVoters are required' 
            });
        }

        const result = await Vote.updateVotingResults(roundId, proposalId, votesFor, votesAgainst, votesAbstain, totalVoters);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/votes/round/:roundId/approved - Get approved proposals
router.get('/round/:roundId/approved', async (req, res) => {
    try {
        const { roundId } = req.params;
        const approvedProposals = await Vote.getApprovedProposals(roundId);
        res.json({ success: true, data: approvedProposals });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/votes/round/:roundId - Clear all voting results for a round
router.delete('/round/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const result = await Vote.clearVotingResults(roundId);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/votes/round/:roundId/summary - Get voting summary
router.get('/round/:roundId/summary', async (req, res) => {
    try {
        const { roundId } = req.params;
        const summary = await Vote.getVotingSummary(roundId);
        res.json({ success: true, data: summary });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});


module.exports = router;
