const BaseModel = require('./BaseModel');

class Participant extends BaseModel {
    constructor() {
        super('round_participants');
    }

    // Add participants for a round (replaces existing)
    async addParticipants(roundId, reporters, publics) {
        try {
            // Delete existing participants for this round first
            await this.deleteByRoundId(roundId);
            
            const participants = [];
            
            // Add reporters
            for (const name of reporters) {
                if (name && name.trim()) {
                    await this.create({
                        round_id: roundId,
                        name: name.trim(),
                        role: 'reporter'
                    });
                    participants.push({ name: name.trim(), role: 'reporter' });
                }
            }
            
            // Add public members
            for (const name of publics) {
                if (name && name.trim()) {
                    await this.create({
                        round_id: roundId,
                        name: name.trim(),
                        role: 'public'
                    });
                    participants.push({ name: name.trim(), role: 'public' });
                }
            }
            
            return participants;
        } catch (error) {
            throw new Error(`Error adding participants: ${error.message}`);
        }
    }

    // Get all participants by round ID
    async getByRoundId(roundId) {
        const sql = `SELECT * FROM ${this.tableName} WHERE round_id = ? ORDER BY role, id`;
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting participants by round: ${error.message}`);
        }
    }

    // Get participants grouped by role
    async getGroupedByRole(roundId) {
        const sql = `SELECT name, role FROM ${this.tableName} WHERE round_id = ? ORDER BY role, id`;
        try {
            const rows = await this.db.all(sql, [roundId]);
            
            // Group by role
            const grouped = {
                reporters: [],
                publics: []
            };
            
            rows.forEach(row => {
                if (row.role === 'reporter') {
                    grouped.reporters.push(row.name);
                } else if (row.role === 'public') {
                    grouped.publics.push(row.name);
                }
            });
            
            return grouped;
        } catch (error) {
            throw new Error(`Error getting grouped participants: ${error.message}`);
        }
    }

    // Get only reporters for a round
    async getReporters(roundId) {
        const sql = `SELECT name FROM ${this.tableName} WHERE round_id = ? AND role = 'reporter' ORDER BY id`;
        try {
            const rows = await this.db.all(sql, [roundId]);
            return rows.map(row => row.name);
        } catch (error) {
            throw new Error(`Error getting reporters: ${error.message}`);
        }
    }

    // Get only public members for a round
    async getPublics(roundId) {
        const sql = `SELECT name FROM ${this.tableName} WHERE round_id = ? AND role = 'public' ORDER BY id`;
        try {
            const rows = await this.db.all(sql, [roundId]);
            return rows.map(row => row.name);
        } catch (error) {
            throw new Error(`Error getting publics: ${error.message}`);
        }
    }

    // Delete all participants for a round
    async deleteByRoundId(roundId) {
        const sql = `DELETE FROM ${this.tableName} WHERE round_id = ?`;
        try {
            return await this.db.run(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error deleting participants by round: ${error.message}`);
        }
    }
}

module.exports = Participant;

