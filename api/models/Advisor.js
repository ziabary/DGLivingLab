const BaseModel = require('./BaseModel');

class Advisor extends BaseModel {
    constructor() {
        super('advisors');
    }

    // Get all advisors for a round
    async getByRoundId(roundId) {
        const sql = `
            SELECT a.*, g.name as group_name 
            FROM ${this.tableName} a
            LEFT JOIN groups g ON a.group_id = g.id
            WHERE a.round_id = ?
            ORDER BY g.name, a.created_at ASC
        `;
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting advisors by round: ${error.message}`);
        }
    }

    // Get advisors grouped by group
    async getGroupedByGroup(roundId) {
        const sql = `
            SELECT a.*, g.name as group_name 
            FROM ${this.tableName} a
            LEFT JOIN groups g ON a.group_id = g.id
            WHERE a.round_id = ?
            ORDER BY g.name, a.created_at ASC
        `;
        try {
            const rows = await this.db.all(sql, [roundId]);
            
            // Group by group name
            const grouped = {};
            rows.forEach(row => {
                if (!grouped[row.group_name]) {
                    grouped[row.group_name] = [];
                }
                grouped[row.group_name].push({
                    id: row.id,
                    name: row.name,
                    created_at: row.created_at
                });
            });
            
            return grouped;
        } catch (error) {
            throw new Error(`Error getting grouped advisors: ${error.message}`);
        }
    }

    // Add advisor
    async addAdvisor(roundId, name, groupId) {
        try {
            // Check if group already has 2 advisors
            const countSql = `SELECT COUNT(*) as count FROM ${this.tableName} WHERE round_id = ? AND group_id = ?`;
            const result = await this.db.get(countSql, [roundId, groupId]);
            
            if (result.count >= 2) {
                throw new Error('Each group can have maximum 2 advisors');
            }
            
            return await this.create({
                round_id: roundId,
                name: name,
                group_id: groupId
            });
        } catch (error) {
            throw new Error(`Error adding advisor: ${error.message}`);
        }
    }

    // Delete advisor
    async deleteAdvisor(id) {
        const sql = `DELETE FROM ${this.tableName} WHERE id = ?`;
        try {
            const result = await this.db.run(sql, [id]);
            if (result.changes === 0) {
                throw new Error('Advisor not found');
            }
            return result;
        } catch (error) {
            throw new Error(`Error deleting advisor: ${error.message}`);
        }
    }

    // Delete all advisors for a round
    async deleteByRoundId(roundId) {
        const sql = `DELETE FROM ${this.tableName} WHERE round_id = ?`;
        try {
            return await this.db.run(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error deleting advisors by round: ${error.message}`);
        }
    }
}

module.exports = Advisor;


