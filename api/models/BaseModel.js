const database = require('../utils/database');

class BaseModel {
    constructor(tableName) {
        this.tableName = tableName;
        this.db = database;
    }

    async create(data) {
        const keys = Object.keys(data);
        const values = Object.values(data);
        const placeholders = keys.map(() => '?').join(', ');
        const sql = `INSERT INTO ${this.tableName} (${keys.join(', ')}) VALUES (${placeholders})`;
        
        try {
            const result = await this.db.run(sql, values);
            return { id: result.id, ...data };
        } catch (error) {
            throw new Error(`Error creating ${this.tableName}: ${error.message}`);
        }
    }

    async findById(id) {
        const sql = `SELECT * FROM ${this.tableName} WHERE id = ?`;
        try {
            return await this.db.get(sql, [id]);
        } catch (error) {
            throw new Error(`Error finding ${this.tableName} by id: ${error.message}`);
        }
    }

    async findAll(conditions = {}, orderBy = 'id ASC') {
        let sql = `SELECT * FROM ${this.tableName}`;
        const params = [];

        if (Object.keys(conditions).length > 0) {
            const whereClause = Object.keys(conditions).map(key => `${key} = ?`).join(' AND ');
            sql += ` WHERE ${whereClause}`;
            params.push(...Object.values(conditions));
        }

        sql += ` ORDER BY ${orderBy}`;

        try {
            return await this.db.all(sql, params);
        } catch (error) {
            throw new Error(`Error finding all ${this.tableName}: ${error.message}`);
        }
    }

    async update(id, data) {
        const keys = Object.keys(data);
        const values = Object.values(data);
        const setClause = keys.map(key => `${key} = ?`).join(', ');
        const sql = `UPDATE ${this.tableName} SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
        
        try {
            const result = await this.db.run(sql, [...values, id]);
            if (result.changes === 0) {
                throw new Error(`${this.tableName} with id ${id} not found`);
            }
            return await this.findById(id);
        } catch (error) {
            throw new Error(`Error updating ${this.tableName}: ${error.message}`);
        }
    }

    async delete(id) {
        const sql = `DELETE FROM ${this.tableName} WHERE id = ?`;
        try {
            const result = await this.db.run(sql, [id]);
            if (result.changes === 0) {
                throw new Error(`${this.tableName} with id ${id} not found`);
            }
            return { success: true, deletedId: id };
        } catch (error) {
            throw new Error(`Error deleting ${this.tableName}: ${error.message}`);
        }
    }

    async count(conditions = {}) {
        let sql = `SELECT COUNT(*) as count FROM ${this.tableName}`;
        const params = [];

        if (Object.keys(conditions).length > 0) {
            const whereClause = Object.keys(conditions).map(key => `${key} = ?`).join(' AND ');
            sql += ` WHERE ${whereClause}`;
            params.push(...Object.values(conditions));
        }

        try {
            const result = await this.db.get(sql, params);
            return result.count;
        } catch (error) {
            throw new Error(`Error counting ${this.tableName}: ${error.message}`);
        }
    }
}

module.exports = BaseModel;
