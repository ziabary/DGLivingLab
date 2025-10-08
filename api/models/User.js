const BaseModel = require('./BaseModel');

class User extends BaseModel {
    constructor() {
        super('users');
    }

    async createUser(name, email = null) {
        return await this.create({
            name,
            email
        });
    }

    async findByName(name) {
        const sql = 'SELECT * FROM users WHERE name = ?';
        try {
            return await this.db.get(sql, [name]);
        } catch (error) {
            throw new Error(`Error finding user by name: ${error.message}`);
        }
    }

    async findByEmail(email) {
        const sql = 'SELECT * FROM users WHERE email = ?';
        try {
            return await this.db.get(sql, [email]);
        } catch (error) {
            throw new Error(`Error finding user by email: ${error.message}`);
        }
    }

    async getUsersWithLabParticipation() {
        const sql = `
            SELECT 
                u.*,
                COUNT(lp.lab_id) as lab_count,
                json_group_array(
                    json_object(
                        'lab_id', l.id,
                        'lab_name', l.name,
                        'lab_status', l.status,
                        'joined_at', lp.created_at
                    )
                ) as labs
            FROM users u
            LEFT JOIN lab_participants lp ON u.id = lp.user_id
            LEFT JOIN labs l ON lp.lab_id = l.id
            GROUP BY u.id
            ORDER BY u.name ASC
        `;
        
        try {
            const users = await this.db.all(sql);
            return users.map(user => {
                if (user.labs) {
                    user.labs = JSON.parse(user.labs).filter(lab => lab.lab_id !== null);
                } else {
                    user.labs = [];
                }
                return user;
            });
        } catch (error) {
            throw new Error(`Error getting users with lab participation: ${error.message}`);
        }
    }

    async getUserStats(userId) {
        const sql = `
            SELECT 
                u.*,
                COUNT(DISTINCT lp.lab_id) as total_labs,
                COUNT(DISTINCT a.round_id) as total_rounds,
                COUNT(DISTINCT v.id) as total_votes,
                COALESCE(AVG(rps.score), 0) as avg_satisfaction_score
            FROM users u
            LEFT JOIN lab_participants lp ON u.id = lp.user_id
            LEFT JOIN assignments a ON u.id = a.user_id
            LEFT JOIN votes v ON u.id = v.user_id
            LEFT JOIN round_player_satisfactions rps ON u.id = rps.user_id
            WHERE u.id = ?
            GROUP BY u.id
        `;
        
        try {
            return await this.db.get(sql, [userId]);
        } catch (error) {
            throw new Error(`Error getting user stats: ${error.message}`);
        }
    }
}

module.exports = new User();
