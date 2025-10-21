const express = require('express');
const router = express.Router();
const database = require('../utils/database');
const RoundScore = require('../models/RoundScore');

const roundScoreModel = new RoundScore();

// GET /api/scores/players/:labId - Calculate and get player scores for all rounds
router.get('/players/:labId', async (req, res) => {
    try {
        const { labId } = req.params;
        
        console.log('📊 Calculating player scores for lab:', labId);
        
        // Get all rounds for this lab
        const rounds = await database.all(`
            SELECT id, round_number, step_name
            FROM rounds
            WHERE lab_id = ? AND round_number IS NOT NULL
            ORDER BY round_number ASC
        `, [labId]);
        
        if (rounds.length === 0) {
            return res.json({
                success: true,
                players: []
            });
        }
        
        console.log('🔍 Found rounds:', rounds.map(r => `Round ${r.round_number} (id: ${r.id})`));
        
        // Get all player profiles (assuming they're stored for the first round)
        const firstRound = rounds[0];
        const players = await database.all(`
            SELECT 
                pp.id,
                pp.player_number,
                pp.name,
                pp.subgroup_id,
                sg.name as subgroup_name,
                g.name as group_name
            FROM player_profiles pp
            JOIN subgroups sg ON pp.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            WHERE pp.round_id = ?
            ORDER BY pp.player_number
        `, [firstRound.id]);
        
        console.log('👥 Found players:', players.length);
        
        // Calculate scores for each player
        const playerScores = [];
        
        for (const player of players) {
            const playerScore = {
                name: player.name,
                playerNumber: player.player_number,
                rounds: {},
                totalScore: 0
            };
            
            // For each round, calculate the player's score
            for (const round of rounds) {
                const roundNumber = round.round_number;
                
                // Get player's subgroup for this round (may change between rounds)
                // For now, we'll use the same subgroup for all rounds
                // In a real implementation, you might store subgroup assignments per round
                const subgroupId = player.subgroup_id;
                const groupName = player.group_name;
                const subgroupName = player.subgroup_name;
                
                // Get approved proposals for this round
                const approvedProposals = await database.all(`
                    SELECT 
                        rvr.proposal_id,
                        p.text,
                        p.short
                    FROM round_voting_results rvr
                    JOIN proposals p ON rvr.proposal_id = p.id
                    WHERE rvr.round_id = ? AND rvr.approved = 1
                `, [round.id]);
                
                console.log(`🔍 Round ${roundNumber}: Found ${approvedProposals.length} approved proposals`);
                
                // Calculate score for this round
                let roundScore = 0;
                const proposalScores = [];
                
                for (const proposal of approvedProposals) {
                    // Get satisfaction score for this subgroup and proposal
                    const satisfaction = await database.get(`
                        SELECT score
                        FROM subgroup_proposal_satisfactions
                        WHERE subgroup_id = ? AND proposal_id = ?
                    `, [subgroupId, proposal.proposal_id]);
                    
                    const score = satisfaction ? satisfaction.score : 0;
                    roundScore += score;
                    
                    if (score !== 0) {
                        proposalScores.push({
                            proposalId: proposal.proposal_id,
                            score: score
                        });
                    }
                }
                
                playerScore.rounds[`round${roundNumber}`] = {
                    group: groupName,
                    subgroup: subgroupName,
                    score: roundScore,
                    proposals: proposalScores
                };
                
                playerScore.totalScore += roundScore;
            }
            
            playerScores.push(playerScore);
        }
        
        // Sort by total score (descending)
        playerScores.sort((a, b) => b.totalScore - a.totalScore);
        
        console.log('✅ Calculated scores for', playerScores.length, 'players');
        
        res.json({
            success: true,
            players: playerScores
        });
    } catch (error) {
        console.error('❌ Error calculating player scores:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// POST /api/scores/round/:roundId - Save final scores for a round
router.post('/round/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const { scores } = req.body;
        
        console.log('💾 Saving scores for round:', roundId, scores);
        
        if (!scores || typeof scores !== 'object') {
            return res.status(400).json({
                success: false,
                error: 'Scores object is required'
            });
        }
        
        const results = await roundScoreModel.saveRoundScores(roundId, scores);
        
        console.log('✅ Scores saved successfully');
        
        res.json({
            success: true,
            message: 'Scores saved successfully',
            data: results
        });
    } catch (error) {
        console.error('❌ Error saving scores:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/scores/groups/:labId - Get group scores for all rounds
router.get('/groups/:labId', async (req, res) => {
    try {
        const { labId } = req.params;
        
        console.log('📊 Getting group scores for lab:', labId);
        
        // Try to get saved scores first
        const savedScores = await roundScoreModel.getLabScores(labId);
        
        if (savedScores && savedScores.length > 0) {
            console.log('✅ Using saved scores:', savedScores.length, 'rounds');
            return res.json({
                success: true,
                rounds: savedScores
            });
        }
        
        console.log('⚠️ No saved scores found, calculating from database...');
        
        // Get all rounds for this lab
        const rounds = await database.all(`
            SELECT id, round_number, step_name
            FROM rounds
            WHERE lab_id = ? AND round_number IS NOT NULL
            ORDER BY round_number ASC
        `, [labId]);
        
        if (rounds.length === 0) {
            return res.json({
                success: true,
                rounds: []
            });
        }
        
        const roundResults = [];
        
        // Multipliers for each group
        const multipliers = {
            'حاکمیت': { sustainability: 3, justice: 2, innovation: 1 },
            'بخش خصوصی': { sustainability: 2, justice: 1, innovation: 3 },
            'جامعه پژوهشی و فعالین اجتماعی': { sustainability: 2, justice: 2, innovation: 2 }
        };
        
        for (const round of rounds) {
            // Get approved proposals
            const approvedProposals = await database.all(`
                SELECT 
                    p.id,
                    p.score_innovation,
                    p.score_justice,
                    p.score_sustainability
                FROM round_voting_results rvr
                JOIN proposals p ON rvr.proposal_id = p.id
                WHERE rvr.round_id = ? AND rvr.approved = 1
            `, [round.id]);
            
            // Get event card
            const eventCard = await database.get(`
                SELECT 
                    ec.impact_innovation,
                    ec.impact_justice,
                    ec.impact_sustainability
                FROM round_events re
                JOIN event_cards ec ON re.event_card_id = ec.id
                WHERE re.round_id = ?
            `, [round.id]);
            
            // Get impact card
            const impactCard = await database.get(`
                SELECT 
                    ic.impact_innovation,
                    ic.impact_justice,
                    ic.impact_sustainability
                FROM round_impact_cards ric
                JOIN impact_cards ic ON ric.impact_card_id = ic.id
                WHERE ric.round_id = ?
            `, [round.id]);
            
            // Calculate scores for each group
            const groupScores = {};
            
            for (const [groupName, mult] of Object.entries(multipliers)) {
                let total = 0;
                
                // Add proposal scores
                for (const proposal of approvedProposals) {
                    total += (proposal.score_innovation || 0) * mult.innovation;
                    total += (proposal.score_justice || 0) * mult.justice;
                    total += (proposal.score_sustainability || 0) * mult.sustainability;
                }
                
                // Add event card scores
                if (eventCard) {
                    total += (eventCard.impact_innovation || 0) * mult.innovation;
                    total += (eventCard.impact_justice || 0) * mult.justice;
                    total += (eventCard.impact_sustainability || 0) * mult.sustainability;
                }
                
                // Add impact card scores
                if (impactCard) {
                    total += (impactCard.impact_innovation || 0) * mult.innovation;
                    total += (impactCard.impact_justice || 0) * mult.justice;
                    total += (impactCard.impact_sustainability || 0) * mult.sustainability;
                }
                
                groupScores[groupName] = total;
            }
            
            roundResults.push({
                round: round.round_number,
                scores: groupScores
            });
        }
        
        console.log('✅ Calculated group scores for', roundResults.length, 'rounds');
        
        res.json({
            success: true,
            rounds: roundResults
        });
    } catch (error) {
        console.error('❌ Error getting group scores:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;

