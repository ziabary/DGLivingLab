const BaseModel = require('./BaseModel');

class Lab extends BaseModel {
    constructor() {
        super('labs');
    }

    async createLab(name) {
        return await this.create({
            name,
            status: 'active'
        });
    }

    async getActiveLabs() {
        return await this.findAll({ status: 'active' }, 'created_at DESC');
    }

    async getLabWithParticipants(labId) {
        const sql = `
            SELECT 
                l.*,
                json_group_array(
                    json_object(
                        'id', u.id,
                        'name', u.name,
                        'email', u.email
                    )
                ) as participants
            FROM labs l
            LEFT JOIN lab_participants lp ON l.id = lp.lab_id
            LEFT JOIN users u ON lp.user_id = u.id
            WHERE l.id = ?
            GROUP BY l.id
        `;
        
        try {
            const result = await this.db.get(sql, [labId]);
            if (result) {
                result.participants = JSON.parse(result.participants).filter(p => p.id !== null);
            }
            return result;
        } catch (error) {
            throw new Error(`Error getting lab with participants: ${error.message}`);
        }
    }

    async getLabWithRounds(labId) {
        const sql = `
            SELECT 
                l.*,
                json_group_array(
                    json_object(
                        'id', r.id,
                        'round_number', r.round_number,
                        'status', r.status,
                        'created_at', r.created_at,
                        'updated_at', r.updated_at
                    )
                ) as rounds
            FROM labs l
            LEFT JOIN rounds r ON l.id = r.lab_id
            WHERE l.id = ?
            GROUP BY l.id
        `;
        
        try {
            const result = await this.db.get(sql, [labId]);
            if (result) {
                result.rounds = JSON.parse(result.rounds).filter(r => r.id !== null);
            }
            return result;
        } catch (error) {
            throw new Error(`Error getting lab with rounds: ${error.message}`);
        }
    }

    async addParticipant(labId, userId) {
        const sql = 'INSERT OR IGNORE INTO lab_participants (lab_id, user_id) VALUES (?, ?)';
        try {
            await this.db.run(sql, [labId, userId]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error adding participant: ${error.message}`);
        }
    }

    async removeParticipant(labId, userId) {
        const sql = 'DELETE FROM lab_participants WHERE lab_id = ? AND user_id = ?';
        try {
            const result = await this.db.run(sql, [labId, userId]);
            return { success: true, removed: result.changes > 0 };
        } catch (error) {
            throw new Error(`Error removing participant: ${error.message}`);
        }
    }

    async getParticipants(labId) {
        const sql = `
            SELECT u.*, lp.created_at as joined_at
            FROM users u
            JOIN lab_participants lp ON u.id = lp.user_id
            WHERE lp.lab_id = ?
            ORDER BY lp.created_at ASC
        `;
        
        try {
            return await this.db.all(sql, [labId]);
        } catch (error) {
            throw new Error(`Error getting participants: ${error.message}`);
        }
    }

    async completeLab(labId) {
        return await this.update(labId, { status: 'completed' });
    }

    async cancelLab(labId) {
        return await this.update(labId, { status: 'cancelled' });
    }
}

module.exports = new Lab();
