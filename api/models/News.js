const BaseModel = require('./BaseModel');

class News extends BaseModel {
    constructor() {
        super('news');
    }

    // Get news by round ID
    async getByRoundId(roundId) {
        const sql = `SELECT * FROM ${this.tableName} WHERE round_id = ? ORDER BY created_at ASC`;
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting news by round: ${error.message}`);
        }
    }

    // Get news grouped by reporter for a round
    async getGroupedByReporter(roundId) {
        const sql = `SELECT reporter_name, content FROM ${this.tableName} WHERE round_id = ? ORDER BY created_at ASC`;
        try {
            const rows = await this.db.all(sql, [roundId]);
            
            // Group by reporter name
            const grouped = {};
            rows.forEach(row => {
                if (!grouped[row.reporter_name]) {
                    grouped[row.reporter_name] = [];
                }
                grouped[row.reporter_name].push(row.content);
            });
            
            return grouped;
        } catch (error) {
            throw new Error(`Error getting grouped news: ${error.message}`);
        }
    }

    // Add news item
    async addNews(roundId, reporterName, content) {
        try {
            return await this.create({
                round_id: roundId,
                reporter_name: reporterName,
                content: content
            });
        } catch (error) {
            throw new Error(`Error adding news: ${error.message}`);
        }
    }

    // Delete all news for a round
    async deleteByRoundId(roundId) {
        const sql = `DELETE FROM ${this.tableName} WHERE round_id = ?`;
        try {
            return await this.db.run(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error deleting news by round: ${error.message}`);
        }
    }
}

module.exports = News;

