const express = require('express');
const router = express.Router();
const database = require('../utils/database');

// GET /api/step2-state/:roundNumber - Get Step2Internal live state by round number
router.get('/:roundNumber', async (req, res) => {
    try {
        const { roundNumber } = req.params;
        
        console.log('🔍 [DEBUG] Fetching Step2 state for round_number:', roundNumber);
        
        if (roundNumber === undefined) {
            return res.status(400).json({
                success: false,
                error: 'Round number is required'
            });
        }

        // Get the Step1Intro round by round_number (to fetch event card)
        const step1Round = await database.get(`
            SELECT id FROM rounds
            WHERE step_name = 'step1intro' AND round_number = ?
            ORDER BY created_at DESC
            LIMIT 1
        `, [roundNumber]);
        
        console.log('🔍 [DEBUG] Found Step1 round:', step1Round);
        
        let eventCard = null;
        let story = null;
        
        if (step1Round) {
            const step1RoundId = step1Round.id;
            
            // Get event card from Step1
            eventCard = await database.get(`
                SELECT ec.* FROM event_cards ec
                JOIN round_events re ON ec.id = re.event_card_id
                WHERE re.round_id = ?
                LIMIT 1
            `, [step1RoundId]);
            
            console.log('🔍 [DEBUG] Event card:', eventCard);
            
            // Get story from Step1 (step2intro stage)
            story = await database.get(`
                SELECT story_text FROM round_stories
                WHERE round_id = ? AND stage = 'step2intro'
                ORDER BY created_at DESC
                LIMIT 1
            `, [step1RoundId]);
            
            console.log('🔍 [DEBUG] Story:', story ? 'Found (' + story.story_text.length + ' chars)' : 'Not found');
        }
        
        res.json({
            success: true,
            data: {
                eventCard: eventCard || null,
                story: story ? story.story_text : null
            }
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching Step2 state:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;

