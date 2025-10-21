const BaseModel = require('./BaseModel');

class Story extends BaseModel {
    constructor() {
        super('round_stories');
    }

    /**
     * Save a story for a round
     * @param {number} roundId - The round ID
     * @param {string} stage - 'step2intro' or 'step5result'
     * @param {string} storyText - The generated story text
     */
    async saveStory(roundId, stage, storyText) {
        const sql = `
            INSERT INTO round_stories (round_id, stage, story_text)
            VALUES (?, ?, ?)
            ON CONFLICT(round_id, stage) 
            DO UPDATE SET 
                story_text = excluded.story_text,
                updated_at = CURRENT_TIMESTAMP
        `;
        
        try {
            const result = await this.db.run(sql, [roundId, stage, storyText]);
            return { 
                success: true, 
                id: result.lastID,
                roundId,
                stage,
                storyText
            };
        } catch (error) {
            console.error('Error saving story:', error);
            throw new Error(`Error saving story: ${error.message}`);
        }
    }

    /**
     * Get a story for a specific round and stage
     * @param {number} roundId - The round ID
     * @param {string} stage - 'step2intro' or 'step5result'
     */
    async getStory(roundId, stage) {
        const sql = `
            SELECT * FROM round_stories 
            WHERE round_id = ? AND stage = ?
        `;
        
        try {
            const story = await this.db.get(sql, [roundId, stage]);
            return story || null;
        } catch (error) {
            console.error('Error getting story:', error);
            throw new Error(`Error getting story: ${error.message}`);
        }
    }

    /**
     * Get all stories for a lab
     * @param {number} labId - The lab ID
     */
    async getStoriesByLab(labId) {
        const sql = `
            SELECT rs.*, r.round_number, r.step_name
            FROM round_stories rs
            JOIN rounds r ON rs.round_id = r.id
            WHERE r.lab_id = ?
            ORDER BY r.round_number ASC, rs.stage ASC
        `;
        
        try {
            const stories = await this.db.all(sql, [labId]);
            return stories;
        } catch (error) {
            console.error('Error getting stories by lab:', error);
            throw new Error(`Error getting stories by lab: ${error.message}`);
        }
    }

    /**
     * Get previous round stories for the same lab
     * @param {number} currentRoundId - The current round ID
     */
    async getPreviousStories(currentRoundId) {
        const sql = `
            SELECT rs.*, r.round_number
            FROM round_stories rs
            JOIN rounds r ON rs.round_id = r.id
            WHERE r.lab_id = (
                SELECT lab_id FROM rounds WHERE id = ?
            )
            AND r.id < ?
            AND r.round_number < (
                SELECT round_number FROM rounds WHERE id = ?
            )
            ORDER BY r.round_number ASC, rs.stage ASC
        `;
        
        try {
            const stories = await this.db.all(sql, [currentRoundId, currentRoundId, currentRoundId]);
            return stories;
        } catch (error) {
            console.error('Error getting previous stories:', error);
            throw new Error(`Error getting previous stories: ${error.message}`);
        }
    }
}

module.exports = new Story();


