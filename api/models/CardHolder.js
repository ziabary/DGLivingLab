const BaseModel = require('./BaseModel');

class CardHolder extends BaseModel {
    constructor() {
        super('round_card_holders');
    }

    /**
     * Get all card holders for a specific round
     * @param {number} roundId - Round ID
     * @returns {Promise<Array>} Array of card holders
     */
    async getCardHoldersByRound(roundId) {
        const sql = `
            SELECT * FROM round_card_holders
            WHERE round_id = ?
            ORDER BY card_type, card_number
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting card holders by round: ${error.message}`);
        }
    }

    /**
     * Get card holders by type for a specific round
     * @param {number} roundId - Round ID
     * @param {string} cardType - 'vote' or 'story_compliance'
     * @returns {Promise<Array>} Array of card holders
     */
    async getCardHoldersByType(roundId, cardType) {
        const sql = `
            SELECT * FROM round_card_holders
            WHERE round_id = ? AND card_type = ?
            ORDER BY card_number
        `;
        
        try {
            return await this.db.all(sql, [roundId, cardType]);
        } catch (error) {
            throw new Error(`Error getting card holders by type: ${error.message}`);
        }
    }

    /**
     * Save card holders for a round (replaces existing ones)
     * @param {number} roundId - Round ID
     * @param {Array} cardHolders - Array of {name, cardType, cardNumber}
     * @returns {Promise<Object>} Result object
     */
    async saveCardHolders(roundId, cardHolders) {
        try {
            // Start transaction by deleting existing card holders for this round
            const deleteSql = 'DELETE FROM round_card_holders WHERE round_id = ?';
            await this.db.run(deleteSql, [roundId]);

            // Insert new card holders
            const insertSql = `
                INSERT INTO round_card_holders (round_id, name, card_type, card_number)
                VALUES (?, ?, ?, ?)
            `;

            for (const holder of cardHolders) {
                await this.db.run(insertSql, [
                    roundId,
                    holder.name,
                    holder.cardType,
                    holder.cardNumber
                ]);
            }

            return { 
                success: true, 
                message: `Saved ${cardHolders.length} card holders` 
            };
        } catch (error) {
            throw new Error(`Error saving card holders: ${error.message}`);
        }
    }

    /**
     * Delete all card holders for a specific round
     * @param {number} roundId - Round ID
     * @returns {Promise<Object>} Result object
     */
    async deleteCardHoldersByRound(roundId) {
        const sql = 'DELETE FROM round_card_holders WHERE round_id = ?';
        
        try {
            const result = await this.db.run(sql, [roundId]);
            return { 
                success: true, 
                deleted: result.changes 
            };
        } catch (error) {
            throw new Error(`Error deleting card holders: ${error.message}`);
        }
    }

    /**
     * Get summary of card holders for a round
     * @param {number} roundId - Round ID
     * @returns {Promise<Object>} Summary object with counts
     */
    async getCardHoldersSummary(roundId) {
        const sql = `
            SELECT 
                card_type,
                COUNT(*) as count
            FROM round_card_holders
            WHERE round_id = ?
            GROUP BY card_type
        `;
        
        try {
            const results = await this.db.all(sql, [roundId]);
            
            const summary = {
                vote: 0,
                story_compliance: 0,
                total: 0
            };
            
            results.forEach(row => {
                summary[row.card_type] = row.count;
                summary.total += row.count;
            });
            
            return summary;
        } catch (error) {
            throw new Error(`Error getting card holders summary: ${error.message}`);
        }
    }
}

module.exports = new CardHolder();

