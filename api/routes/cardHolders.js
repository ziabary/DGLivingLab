const express = require('express');
const router = express.Router();
const CardHolder = require('../models/CardHolder');

// GET /api/card-holders/:roundId - Get all card holders for a round
router.get('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const cardHolders = await CardHolder.getCardHoldersByRound(roundId);
        res.json({ success: true, cardHolders });
    } catch (error) {
        console.error('Error getting card holders:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/card-holders/:roundId/:cardType - Get card holders by type
router.get('/:roundId/:cardType', async (req, res) => {
    try {
        const { roundId, cardType } = req.params;
        
        if (!['vote', 'story_compliance'].includes(cardType)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid card type. Must be "vote" or "story_compliance"' 
            });
        }
        
        const cardHolders = await CardHolder.getCardHoldersByType(roundId, cardType);
        res.json({ success: true, cardHolders });
    } catch (error) {
        console.error('Error getting card holders by type:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/card-holders/:roundId - Save card holders for a round
router.post('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const { cardHolders } = req.body;
        
        if (!Array.isArray(cardHolders)) {
            return res.status(400).json({ 
                success: false, 
                error: 'cardHolders must be an array' 
            });
        }
        
        // Validate each card holder
        for (const holder of cardHolders) {
            if (!holder.name || !holder.cardType || holder.cardNumber === undefined) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'Each card holder must have name, cardType, and cardNumber' 
                });
            }
            
            if (!['vote', 'story_compliance'].includes(holder.cardType)) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'cardType must be "vote" or "story_compliance"' 
                });
            }
            
            if (holder.cardNumber < 1 || holder.cardNumber > 10) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'cardNumber must be between 1 and 10' 
                });
            }
        }
        
        const result = await CardHolder.saveCardHolders(roundId, cardHolders);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error saving card holders:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/card-holders/:roundId - Delete all card holders for a round
router.delete('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const result = await CardHolder.deleteCardHoldersByRound(roundId);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error deleting card holders:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/card-holders/:roundId/summary - Get summary of card holders
router.get('/:roundId/summary', async (req, res) => {
    try {
        const { roundId } = req.params;
        const summary = await CardHolder.getCardHoldersSummary(roundId);
        res.json({ success: true, summary });
    } catch (error) {
        console.error('Error getting card holders summary:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;

