const express = require('express');
const router = express.Router();
const Card = require('../models/Card');

// Event Cards Routes

// GET /api/cards/events - Get all event cards
router.get('/events', async (req, res) => {
    try {
        const cards = await Card.getAllEventCards();
        res.json({ success: true, data: cards });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/cards/events - Create event card
router.post('/events', async (req, res) => {
    try {
        const { text, impacts = {} } = req.body;
        
        if (!text) {
            return res.status(400).json({ success: false, error: 'Card text is required' });
        }

        const card = await Card.createEventCard(text, impacts);
        res.status(201).json({ success: true, data: card });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/cards/events/random/:roundId - Get random event card for round
router.get('/events/random/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const card = await Card.getRandomEventCard(roundId);
        
        if (!card) {
            return res.status(404).json({ 
                success: false, 
                error: 'No available event cards for this lab' 
            });
        }

        res.json({ success: true, data: card });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Impact Cards Routes

// GET /api/cards/impacts - Get all impact cards
router.get('/impacts', async (req, res) => {
    try {
        const cards = await Card.getAllImpactCards();
        res.json({ success: true, data: cards });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/cards/impacts - Create impact card
router.post('/impacts', async (req, res) => {
    try {
        const { text, impacts = {} } = req.body;
        
        if (!text) {
            return res.status(400).json({ success: false, error: 'Card text is required' });
        }

        const card = await Card.createImpactCard(text, impacts);
        res.status(201).json({ success: true, data: card });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/cards/impacts/random/:roundId - Get random impact card for round
router.get('/impacts/random/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const card = await Card.getRandomImpactCard(roundId);
        
        if (!card) {
            return res.status(404).json({ 
                success: false, 
                error: 'No available impact cards for this lab' 
            });
        }

        res.json({ success: true, data: card });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Society Events Routes

// GET /api/cards/society-events - Get all society events
router.get('/society-events', async (req, res) => {
    try {
        const events = await Card.getAllSocietyEvents();
        res.json({ success: true, data: events });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/cards/society-events - Create society event
router.post('/society-events', async (req, res) => {
    try {
        const { name, description, effectJson } = req.body;
        
        if (!name) {
            return res.status(400).json({ success: false, error: 'Event name is required' });
        }

        const event = await Card.createSocietyEvent(name, description, effectJson);
        res.status(201).json({ success: true, data: event });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/cards/society-events/random - Get random society event
router.get('/society-events/random', async (req, res) => {
    try {
        const event = await Card.getRandomSocietyEvent();
        
        if (!event) {
            return res.status(404).json({ 
                success: false, 
                error: 'No society events available' 
            });
        }

        res.json({ success: true, data: event });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Generic Card Routes

// GET /api/cards/round/:roundId - Get all cards for a round
router.get('/round/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const cards = await Card.getRoundCards(roundId);
        res.json({ success: true, data: cards });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/cards/all - Get all cards (events, impacts, society events)
router.get('/all', async (req, res) => {
    try {
        const [eventCards, impactCards, societyEvents] = await Promise.all([
            Card.getAllEventCards(),
            Card.getAllImpactCards(),
            Card.getAllSocietyEvents()
        ]);

        res.json({ 
            success: true, 
            data: { 
                eventCards, 
                impactCards, 
                societyEvents 
            } 
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
