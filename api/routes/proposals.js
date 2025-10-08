const express = require('express');
const router = express.Router();
const Proposal = require('../models/Proposal');

// GET /api/proposals - Get all proposals
router.get('/', async (req, res) => {
    try {
        const proposals = await Proposal.findAll({}, 'id ASC');
        res.json({ success: true, data: proposals });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/proposals/:id - Get specific proposal
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { withSubgroupSatisfactions = false } = req.query;
        
        let proposal;
        if (withSubgroupSatisfactions === 'true') {
            proposal = await Proposal.getProposalWithSubgroupSatisfactions(id);
        } else {
            proposal = await Proposal.findById(id);
        }
        
        if (!proposal) {
            return res.status(404).json({ success: false, error: 'Proposal not found' });
        }

        res.json({ success: true, data: proposal });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/proposals - Create new proposal
router.post('/', async (req, res) => {
    try {
        const { text, scores = {} } = req.body;
        
        if (!text) {
            return res.status(400).json({ success: false, error: 'Proposal text is required' });
        }

        const proposal = await Proposal.createProposal(text, scores);
        res.status(201).json({ success: true, data: proposal });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/proposals/:id - Update proposal
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { text, score_innovation, score_justice, score_sustainability } = req.body;

        const updateData = {};
        if (text !== undefined) updateData.text = text;
        if (score_innovation !== undefined) updateData.score_innovation = score_innovation;
        if (score_justice !== undefined) updateData.score_justice = score_justice;
        if (score_sustainability !== undefined) updateData.score_sustainability = score_sustainability;

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields to update' });
        }

        const proposal = await Proposal.update(id, updateData);
        res.json({ success: true, data: proposal });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/proposals/:id - Delete proposal
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await Proposal.delete(id);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/proposals/:id/subgroup-satisfactions - Get subgroup satisfactions for proposal
router.get('/:id/subgroup-satisfactions', async (req, res) => {
    try {
        const { id } = req.params;
        const satisfactions = await Proposal.getSubgroupSatisfactions(id);
        res.json({ success: true, data: satisfactions });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/proposals/:id/subgroup-satisfactions - Set subgroup satisfaction for proposal
router.post('/:id/subgroup-satisfactions', async (req, res) => {
    try {
        const { id } = req.params;
        const { subgroupId, score } = req.body;

        if (!subgroupId || score === undefined) {
            return res.status(400).json({ 
                success: false, 
                error: 'subgroupId and score are required' 
            });
        }

        const result = await Proposal.setSubgroupSatisfaction(subgroupId, id, score);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/proposals/:id/subgroup-satisfactions/:subgroupId - Update subgroup satisfaction
router.put('/:id/subgroup-satisfactions/:subgroupId', async (req, res) => {
    try {
        const { id, subgroupId } = req.params;
        const { score } = req.body;

        if (score === undefined) {
            return res.status(400).json({ 
                success: false, 
                error: 'score is required' 
            });
        }

        const result = await Proposal.setSubgroupSatisfaction(subgroupId, id, score);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/proposals/:id/subgroup-satisfactions/:subgroupId - Delete subgroup satisfaction
router.delete('/:id/subgroup-satisfactions/:subgroupId', async (req, res) => {
    try {
        const { id, subgroupId } = req.params;
        const sql = 'DELETE FROM subgroup_proposal_satisfactions WHERE proposal_id = ? AND subgroup_id = ?';
        const result = await Proposal.db.run(sql, [id, subgroupId]);
        
        if (result.changes === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'Subgroup satisfaction not found' 
            });
        }

        res.json({ success: true, data: { deletedId: `${id}-${subgroupId}` } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
