const BaseModel = require('./BaseModel');

class Suggestion extends BaseModel {
    constructor() {
        super('round_suggestions');
    }

    // Save suggestions for a round
    async saveSuggestions(roundId, proposalIds) {
        try {
            // First, delete existing suggestions for this round
            await this.db.run(`DELETE FROM ${this.tableName} WHERE round_id = ?`, [roundId]);
            
            // Then insert new suggestions
            const results = [];
            for (const proposalId of proposalIds) {
                const result = await this.create({
                    round_id: roundId,
                    proposal_id: proposalId
                });
                results.push(result);
            }
            
            return results;
        } catch (error) {
            throw new Error(`Error saving suggestions: ${error.message}`);
        }
    }

    // Get suggestions for a round
    async getSuggestions(roundId) {
        const sql = `
            SELECT 
                p.id as id,
                rs.proposal_id,
                p.text,
                p.short,
                p.score_innovation,
                p.score_justice,
                p.score_sustainability
            FROM ${this.tableName} rs
            JOIN proposals p ON rs.proposal_id = p.id
            WHERE rs.round_id = ?
            ORDER BY p.id ASC
        `;
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting suggestions: ${error.message}`);
        }
    }

    // Delete suggestions for a round
    async deleteSuggestions(roundId) {
        const sql = `DELETE FROM ${this.tableName} WHERE round_id = ?`;
        try {
            return await this.db.run(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error deleting suggestions: ${error.message}`);
        }
    }
}

module.exports = Suggestion;

