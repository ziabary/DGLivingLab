const express = require('express');
const router = express.Router();
const EventAction = require('../models/EventAction');

// POST /api/event-actions/:roundId - Save event action for a round
router.post('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const actionData = req.body;
        
        if (!actionData.event_type || !actionData.proposal_id) {
            return res.status(400).json({ 
                success: false, 
                error: 'event_type and proposal_id are required' 
            });
        }
        
        // Validate event type
        if (!['civil', 'support', 'strike'].includes(actionData.event_type)) {
            return res.status(400).json({ 
                success: false, 
                error: 'event_type must be civil, support, or strike' 
            });
        }
        
        // For civil protests, decision is required
        if (actionData.event_type === 'civil' && !actionData.decision) {
            return res.status(400).json({ 
                success: false, 
                error: 'decision (approved/rejected) is required for civil protests' 
            });
        }
        
        // For other event types, votes should be provided
        if ((actionData.event_type === 'support' || actionData.event_type === 'strike') 
            && actionData.votes === undefined) {
            return res.status(400).json({ 
                success: false, 
                error: 'votes count is required for support/strike events' 
            });
        }
        
        const result = await EventAction.saveEventAction(roundId, actionData);
        res.json({ success: true, data: result });
    } catch (error) {
        console.error('Error saving event action:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/event-actions/:roundId - Get all event actions for a round
router.get('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const actions = await EventAction.getEventActions(roundId);
        res.json({ success: true, data: actions });
    } catch (error) {
        console.error('Error getting event actions:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/event-actions/:roundId/:eventType - Get specific event action
router.get('/:roundId/:eventType', async (req, res) => {
    try {
        const { roundId, eventType } = req.params;
        const action = await EventAction.getEventActionByType(roundId, eventType);
        res.json({ success: true, data: action });
    } catch (error) {
        console.error('Error getting event action:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/event-actions/:roundId/:eventType - Delete event action
router.delete('/:roundId/:eventType', async (req, res) => {
    try {
        const { roundId, eventType } = req.params;
        await EventAction.deleteEventAction(roundId, eventType);
        res.json({ success: true });
    } catch (error) {
        console.error('Error deleting event action:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;


