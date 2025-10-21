const BaseModel = require('./BaseModel');

class PlayerProfile extends BaseModel {
    constructor() {
        super('player_profiles');
    }

    // Save or update player profile
    async savePlayerProfile(roundId, playerNumber, name, subgroupId) {
        try {
            // Check if player profile exists for this round and player number
            const existing = await this.db.get(
                `SELECT * FROM ${this.tableName} WHERE round_id = ? AND player_number = ?`,
                [roundId, playerNumber]
            );

            if (existing) {
                // Update existing profile
                await this.db.run(
                    `UPDATE ${this.tableName} 
                     SET name = ?, subgroup_id = ?, updated_at = CURRENT_TIMESTAMP 
                     WHERE round_id = ? AND player_number = ?`,
                    [name, subgroupId, roundId, playerNumber]
                );
                return { ...existing, name, subgroup_id: subgroupId };
            } else {
                // Create new profile
                return await this.create({
                    round_id: roundId,
                    player_number: playerNumber,
                    name: name,
                    subgroup_id: subgroupId
                });
            }
        } catch (error) {
            throw new Error(`Error saving player profile: ${error.message}`);
        }
    }

    // Batch save multiple player profiles
    async savePlayerProfiles(roundId, players) {
        try {
            const results = [];
            for (const player of players) {
                if (player.name && player.name.trim() && player.subgroupId) {
                    const result = await this.savePlayerProfile(
                        roundId,
                        player.playerNumber,
                        player.name.trim(),
                        player.subgroupId
                    );
                    results.push(result);
                }
            }
            return results;
        } catch (error) {
            throw new Error(`Error saving player profiles: ${error.message}`);
        }
    }

    // Get all player profiles for a round
    async getPlayerProfilesByRound(roundId) {
        const sql = `
            SELECT 
                pp.*,
                sg.name as subgroup_name,
                sg.abstract_name as subgroup_abstract_name,
                g.name as group_name
            FROM ${this.tableName} pp
            JOIN subgroups sg ON pp.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            WHERE pp.round_id = ?
            ORDER BY pp.player_number
        `;
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting player profiles by round: ${error.message}`);
        }
    }

    // Get player profile by player number
    async getPlayerProfileByNumber(roundId, playerNumber) {
        const sql = `
            SELECT 
                pp.*,
                sg.name as subgroup_name,
                sg.abstract_name as subgroup_abstract_name,
                g.name as group_name
            FROM ${this.tableName} pp
            JOIN subgroups sg ON pp.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            WHERE pp.round_id = ? AND pp.player_number = ?
        `;
        try {
            return await this.db.get(sql, [roundId, playerNumber]);
        } catch (error) {
            throw new Error(`Error getting player profile by number: ${error.message}`);
        }
    }

    // Get all existing player names (for suggestions)
    async getAllPlayerNames() {
        const sql = `SELECT DISTINCT name FROM ${this.tableName} ORDER BY name`;
        try {
            const rows = await this.db.all(sql);
            return rows.map(row => row.name);
        } catch (error) {
            throw new Error(`Error getting all player names: ${error.message}`);
        }
    }

    // Search for similar names
    async searchNames(query) {
        const sql = `
            SELECT DISTINCT name 
            FROM ${this.tableName} 
            WHERE name LIKE ? 
            ORDER BY name 
            LIMIT 10
        `;
        try {
            const rows = await this.db.all(sql, [`%${query}%`]);
            return rows.map(row => row.name);
        } catch (error) {
            throw new Error(`Error searching names: ${error.message}`);
        }
    }

    // Delete all player profiles for a round
    async deleteByRoundId(roundId) {
        const sql = `DELETE FROM ${this.tableName} WHERE round_id = ?`;
        try {
            return await this.db.run(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error deleting player profiles by round: ${error.message}`);
        }
    }

    // Get statistics for final result page
    async getPlayerStatistics(roundId) {
        const sql = `
            SELECT 
                g.name as group_name,
                sg.name as subgroup_name,
                COUNT(pp.id) as player_count,
                GROUP_CONCAT(pp.name, ', ') as player_names
            FROM ${this.tableName} pp
            JOIN subgroups sg ON pp.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            WHERE pp.round_id = ?
            GROUP BY g.id, sg.id
            ORDER BY g.name, sg.name
        `;
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting player statistics: ${error.message}`);
        }
    }
}

module.exports = PlayerProfile;

