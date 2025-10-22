const express = require('express');
const router = express.Router();
const database = require('../utils/database');
const Card = require('../models/Card'); // Card is already an instance

// GET /api/step1-state/:roundNumber - Get Step1Intro live state by round number
router.get('/:roundNumber', async (req, res) => {
    try {
        const { roundNumber } = req.params;
        
        console.log('🔍 [DEBUG] Fetching Step1 state for round_number:', roundNumber);
        
        if (roundNumber === undefined) {
            return res.status(400).json({
                success: false,
                error: 'Round number is required'
            });
        }

        // Get the current Step1Intro round by round_number
        const currentRound = await database.get(`
            SELECT id FROM rounds
            WHERE step_name = 'step1intro' AND round_number = ?
            ORDER BY created_at DESC
            LIMIT 1
        `, [roundNumber]);
        
        console.log('🔍 [DEBUG] Found round:', currentRound);
        
        if (!currentRound) {
            // No step1intro round exists yet for this round number
            return res.json({
                success: true,
                data: {
                    eventCard: null,
                    reporters: [],
                    publics: []
                }
            });
        }
        
        const roundId = currentRound.id;

        // Get selected event card
        const eventCard = await database.get(`
            SELECT ec.* FROM event_cards ec
            JOIN round_events re ON ec.id = re.event_card_id
            WHERE re.round_id = ?
            LIMIT 1
        `, [roundId]);
        
        console.log('🔍 [DEBUG] Event card:', eventCard);

        // Get participants
        const participants = await database.all(`
            SELECT * FROM round_participants
            WHERE round_id = ?
            ORDER BY id ASC
        `, [roundId]);
        
        console.log('🔍 [DEBUG] Participants:', participants);
        
        // Group participants by role
        const reporters = participants.filter(p => p.role === 'reporter').map(p => p.name);
        const publics = participants.filter(p => p.role === 'public').map(p => p.name);
        
        // Get story for this round (step2intro stage)
        const story = await database.get(`
            SELECT story_text FROM round_stories
            WHERE round_id = ? AND stage = 'step2intro'
            ORDER BY created_at DESC
            LIMIT 1
        `, [roundId]);
        
        console.log('🔍 [DEBUG] Story:', story ? 'Found (' + story.story_text.length + ' chars)' : 'Not found');
        
        res.json({
            success: true,
            data: {
                roundId: roundId, // Database round ID where reporters/event card/story are stored
                eventCard: eventCard || null,
                reporters: reporters,
                publics: publics,
                story: story ? story.story_text : null
            }
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching Step1 state:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;

