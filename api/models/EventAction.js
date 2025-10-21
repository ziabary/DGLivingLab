const BaseModel = require('./BaseModel');

class EventAction extends BaseModel {
    constructor() {
        super('round_event_actions');
    }

    /**
     * Save an event action for a round
     * @param {number} roundId - The round ID
     * @param {Object} actionData - Event action data
     * @param {string} actionData.event_type - 'civil', 'support', or 'strike'
     * @param {number} actionData.proposal_id - The proposal ID
     * @param {string} [actionData.decision] - 'approved' or 'rejected' (for civil protests)
     * @param {number} [actionData.votes] - Vote count (for support/strike events)
     */
    async saveEventAction(roundId, actionData) {
        const sql = `
            INSERT INTO round_event_actions (
                round_id, event_type, proposal_id, decision, votes
            ) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(round_id, event_type) 
            DO UPDATE SET 
                proposal_id = excluded.proposal_id,
                decision = excluded.decision,
                votes = excluded.votes
        `;
        
        try {
            const result = await this.db.run(sql, [
                roundId,
                actionData.event_type,
                actionData.proposal_id,
                actionData.decision || null,
                actionData.votes || null
            ]);
            
            return { 
                success: true, 
                id: result.lastID,
                ...actionData 
            };
        } catch (error) {
            console.error('Error saving event action:', error);
            throw new Error(`Error saving event action: ${error.message}`);
        }
    }

    /**
     * Get event actions for a round
     * @param {number} roundId - The round ID
     */
    async getEventActions(roundId) {
        const sql = `
            SELECT * FROM round_event_actions 
            WHERE round_id = ?
            ORDER BY created_at DESC
        `;
        
        try {
            const actions = await this.db.all(sql, [roundId]);
            return actions;
        } catch (error) {
            console.error('Error getting event actions:', error);
            throw new Error(`Error getting event actions: ${error.message}`);
        }
    }

    /**
     * Get a specific event action by type
     * @param {number} roundId - The round ID
     * @param {string} eventType - Event type ('civil', 'support', 'strike')
     */
    async getEventActionByType(roundId, eventType) {
        const sql = `
            SELECT * FROM round_event_actions 
            WHERE round_id = ? AND event_type = ?
        `;
        
        try {
            const action = await this.db.get(sql, [roundId, eventType]);
            return action || null;
        } catch (error) {
            console.error('Error getting event action by type:', error);
            throw new Error(`Error getting event action by type: ${error.message}`);
        }
    }

    /**
     * Delete an event action
     * @param {number} roundId - The round ID
     * @param {string} eventType - Event type
     */
    async deleteEventAction(roundId, eventType) {
        const sql = `
            DELETE FROM round_event_actions 
            WHERE round_id = ? AND event_type = ?
        `;
        
        try {
            await this.db.run(sql, [roundId, eventType]);
            return { success: true };
        } catch (error) {
            console.error('Error deleting event action:', error);
            throw new Error(`Error deleting event action: ${error.message}`);
        }
    }
}

module.exports = new EventAction();


