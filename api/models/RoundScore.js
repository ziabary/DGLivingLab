const BaseModel = require('./BaseModel');

class RoundScore extends BaseModel {
    constructor() {
        super('round_final_scores');
    }

    // Save final scores for a round
    async saveRoundScores(roundId, scores) {
        try {
            // Delete existing scores for this round
            await this.db.run(`DELETE FROM ${this.tableName} WHERE round_id = ?`, [roundId]);
            
            // Insert new scores
            const results = [];
            for (const [groupName, score] of Object.entries(scores)) {
                const result = await this.create({
                    round_id: roundId,
                    group_name: groupName,
                    final_score: Math.round(score)
                });
                results.push(result);
            }
            
            return results;
        } catch (error) {
            throw new Error(`Error saving round scores: ${error.message}`);
        }
    }

    // Get final scores for a round
    async getRoundScores(roundId) {
        const sql = `
            SELECT 
                group_name,
                final_score
            FROM ${this.tableName}
            WHERE round_id = ?
        `;
        try {
            const rows = await this.db.all(sql, [roundId]);
            
            // Convert to object format
            const scores = {};
            for (const row of rows) {
                scores[row.group_name] = row.final_score;
            }
            
            return scores;
        } catch (error) {
            throw new Error(`Error getting round scores: ${error.message}`);
        }
    }

    // Get all round scores for a lab
    async getLabScores(labId) {
        const sql = `
            SELECT 
                r.round_number,
                rfs.group_name,
                rfs.final_score
            FROM ${this.tableName} rfs
            JOIN rounds r ON rfs.round_id = r.id
            WHERE r.lab_id = ? AND r.round_number IS NOT NULL
            ORDER BY r.round_number ASC
        `;
        try {
            const rows = await this.db.all(sql, [labId]);
            
            // Convert to rounds array format
            const rounds = {};
            for (const row of rows) {
                if (!rounds[row.round_number]) {
                    rounds[row.round_number] = {
                        round: row.round_number,
                        scores: {}
                    };
                }
                rounds[row.round_number].scores[row.group_name] = row.final_score;
            }
            
            return Object.values(rounds);
        } catch (error) {
            throw new Error(`Error getting lab scores: ${error.message}`);
        }
    }
}

module.exports = RoundScore;

