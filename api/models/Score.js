const BaseModel = require('./BaseModel');

class Score extends BaseModel {
    constructor() {
        super('round_group_scores');
    }

    async calculateGroupScores(roundId) {
        try {
            // Get all groups
            const groups = await this.db.all('SELECT * FROM groups');
            
            // Get approved proposals for this round
            const approvedProposals = await this.db.all(`
                SELECT p.*, rvr.votes_for, rvr.votes_against, rvr.votes_abstain
                FROM proposals p
                JOIN round_voting_results rvr ON p.id = rvr.proposal_id
                WHERE rvr.round_id = ? AND rvr.approved = 1
            `, [roundId]);

            // Get event card impacts
            const eventCard = await this.db.get(`
                SELECT ec.* FROM event_cards ec
                JOIN round_events re ON ec.id = re.event_card_id
                WHERE re.round_id = ?
            `, [roundId]);

            // Get impact card effects
            const impactCard = await this.db.get(`
                SELECT ic.* FROM impact_cards ic
                JOIN round_impact_cards ric ON ic.id = ric.impact_card_id
                WHERE ric.round_id = ?
            `, [roundId]);

            // Get penalties for this round
            const penalties = await this.db.all(`
                SELECT * FROM penalties WHERE round_id = ?
            `, [roundId]);

            // Calculate scores for each group
            const groupScores = [];

            for (const group of groups) {
                let innovation = 0;
                let justice = 0;
                let sustainability = 0;

                // Calculate scores from approved proposals
                for (const proposal of approvedProposals) {
                    innovation += proposal.score_innovation * group.coeff_innovation;
                    justice += proposal.score_justice * group.coeff_justice;
                    sustainability += proposal.score_sustainability * group.coeff_sustainability;
                }

                // Add event card impacts
                if (eventCard) {
                    innovation += eventCard.impact_innovation * group.coeff_innovation;
                    justice += eventCard.impact_justice * group.coeff_justice;
                    sustainability += eventCard.impact_sustainability * group.coeff_sustainability;
                }

                // Add impact card effects
                if (impactCard) {
                    innovation += impactCard.impact_innovation * group.coeff_innovation;
                    justice += impactCard.impact_justice * group.coeff_justice;
                    sustainability += impactCard.impact_sustainability * group.coeff_sustainability;
                }

                // Subtract penalties for this group
                const groupPenalties = penalties.filter(p => 
                    p.entity_type === 'group' && p.entity_id === group.id
                );
                const penaltyDeduction = groupPenalties.reduce((sum, p) => sum + p.deduction, 0);

                const total = innovation + justice + sustainability - penaltyDeduction;

                groupScores.push({
                    round_id: roundId,
                    group_id: group.id,
                    innovation: Math.round(innovation),
                    justice: Math.round(justice),
                    sustainability: Math.round(sustainability),
                    total: Math.round(total)
                });
            }

            // Save group scores
            await this.saveGroupScores(roundId, groupScores);

            return groupScores;
        } catch (error) {
            throw new Error(`Error calculating group scores: ${error.message}`);
        }
    }

    async saveGroupScores(roundId, scores) {
        // Clear existing scores for this round
        await this.db.run('DELETE FROM round_group_scores WHERE round_id = ?', [roundId]);

        // Insert new scores
        const sql = `
            INSERT INTO round_group_scores 
            (round_id, group_id, innovation, justice, sustainability, total) 
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        try {
            for (const score of scores) {
                await this.db.run(sql, [
                    score.round_id,
                    score.group_id,
                    score.innovation,
                    score.justice,
                    score.sustainability,
                    score.total
                ]);
            }
            return { success: true, count: scores.length };
        } catch (error) {
            throw new Error(`Error saving group scores: ${error.message}`);
        }
    }

    async getGroupScores(roundId) {
        const sql = `
            SELECT 
                rgs.*,
                g.name as group_name,
                g.coeff_innovation,
                g.coeff_justice,
                g.coeff_sustainability
            FROM round_group_scores rgs
            JOIN groups g ON rgs.group_id = g.id
            WHERE rgs.round_id = ?
            ORDER BY rgs.total DESC, g.name ASC
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting group scores: ${error.message}`);
        }
    }

    async calculatePlayerSatisfactions(roundId) {
        try {
            // Get all participants in this round
            const participants = await this.db.all(`
                SELECT DISTINCT a.user_id, a.subgroup_id
                FROM assignments a
                WHERE a.round_id = ?
            `, [roundId]);

            // Get approved proposals
            const approvedProposals = await this.db.all(`
                SELECT p.* FROM proposals p
                JOIN round_approved_proposals rap ON p.id = rap.proposal_id
                WHERE rap.round_id = ? AND rap.approved = 1
            `, [roundId]);

            // Get subgroup-specific satisfaction scores
            const subgroupSatisfactions = await this.db.all(`
                SELECT * FROM subgroup_proposal_satisfactions
                WHERE proposal_id IN (${approvedProposals.map(p => p.id).join(',')})
            `);

            const playerScores = [];

            for (const participant of participants) {
                let totalScore = 0;

                // Calculate satisfaction based on subgroup-specific scores
                for (const proposal of approvedProposals) {
                    const satisfaction = subgroupSatisfactions.find(ss => 
                        ss.subgroup_id === participant.subgroup_id && ss.proposal_id === proposal.id
                    );
                    
                    if (satisfaction) {
                        totalScore += satisfaction.score;
                    }
                }

                // Get penalties for this user
                const penalties = await this.db.all(`
                    SELECT SUM(deduction) as total_penalty
                    FROM penalties 
                    WHERE round_id = ? AND entity_type = 'user' AND entity_id = ?
                `, [roundId, participant.user_id]);

                const penaltyDeduction = penalties[0]?.total_penalty || 0;
                totalScore -= penaltyDeduction;

                playerScores.push({
                    round_id: roundId,
                    user_id: participant.user_id,
                    score: Math.round(totalScore)
                });
            }

            // Save player satisfactions
            await this.savePlayerSatisfactions(roundId, playerScores);

            return playerScores;
        } catch (error) {
            throw new Error(`Error calculating player satisfactions: ${error.message}`);
        }
    }

    async savePlayerSatisfactions(roundId, scores) {
        // Clear existing satisfactions for this round
        await this.db.run('DELETE FROM round_player_satisfactions WHERE round_id = ?', [roundId]);

        // Insert new satisfactions
        const sql = `
            INSERT INTO round_player_satisfactions (round_id, user_id, score) 
            VALUES (?, ?, ?)
        `;

        try {
            for (const score of scores) {
                await this.db.run(sql, [score.round_id, score.user_id, score.score]);
            }
            return { success: true, count: scores.length };
        } catch (error) {
            throw new Error(`Error saving player satisfactions: ${error.message}`);
        }
    }

    async getPlayerSatisfactions(roundId) {
        const sql = `
            SELECT 
                rps.*,
                u.name as user_name,
                sg.name as subgroup_name,
                g.name as group_name
            FROM round_player_satisfactions rps
            JOIN users u ON rps.user_id = u.id
            JOIN assignments a ON rps.round_id = a.round_id AND rps.user_id = a.user_id
            JOIN subgroups sg ON a.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            WHERE rps.round_id = ?
            ORDER BY rps.score DESC, u.name ASC
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting player satisfactions: ${error.message}`);
        }
    }

    async getLabSummary(labId) {
        const sql = `
            SELECT 
                r.round_number,
                r.status as round_status,
                g.name as group_name,
                rgs.innovation,
                rgs.justice,
                rgs.sustainability,
                rgs.total
            FROM rounds r
            JOIN round_group_scores rgs ON r.id = rgs.round_id
            JOIN groups g ON rgs.group_id = g.id
            WHERE r.lab_id = ?
            ORDER BY r.round_number, rgs.total DESC
        `;
        
        try {
            return await this.db.all(sql, [labId]);
        } catch (error) {
            throw new Error(`Error getting lab summary: ${error.message}`);
        }
    }
}

module.exports = new Score();
