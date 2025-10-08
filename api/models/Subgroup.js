const BaseModel = require('./BaseModel');

class Subgroup extends BaseModel {
    constructor() {
        super('subgroups');
    }

    async createSubgroup(groupId, subgroupData) {
        return await this.create({
            group_id: groupId,
            name: subgroupData.name,
            abstract_name: subgroupData.abstract_name,
            description: subgroupData.description,
            motivation: subgroupData.motivation,
            red_lines: subgroupData.red_lines,
            tasks: subgroupData.tasks
        });
    }

    async getSubgroupsByGroup(groupId) {
        return await this.findAll({ group_id: groupId }, 'name ASC');
    }

    async getAllSubgroupsWithHierarchy() {
        const sql = `
            SELECT 
                sg.*,
                g.name as group_name,
                g.id as group_id
            FROM subgroups sg
            JOIN groups g ON sg.group_id = g.id
            ORDER BY g.name, sg.name
        `;
        
        try {
            return await this.db.all(sql);
        } catch (error) {
            throw new Error(`Error getting all subgroups with hierarchy: ${error.message}`);
        }
    }

    async getSubgroupWithDetails(subgroupId) {
        const sql = `
            SELECT 
                sg.*,
                g.name as group_name,
                g.id as group_id,
                g.coeff_innovation,
                g.coeff_justice,
                g.coeff_sustainability
            FROM subgroups sg
            JOIN groups g ON sg.group_id = g.id
            WHERE sg.id = ?
        `;
        
        try {
            return await this.db.get(sql, [subgroupId]);
        } catch (error) {
            throw new Error(`Error getting subgroup with details: ${error.message}`);
        }
    }

    async getAvailableSubgroupsForRound(roundId) {
        // Get subgroups that haven't been assigned in this round yet
        const sql = `
            SELECT 
                sg.*,
                g.name as group_name
            FROM subgroups sg
            JOIN groups g ON sg.group_id = g.id
            WHERE sg.id NOT IN (
                SELECT a.subgroup_id 
                FROM assignments a 
                WHERE a.round_id = ?
            )
            ORDER BY g.name, sg.name
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting available subgroups for round: ${error.message}`);
        }
    }

    async getAssignedSubgroupsInRound(roundId) {
        const sql = `
            SELECT 
                a.*,
                sg.name as subgroup_name,
                sg.description,
                sg.motivation,
                sg.red_lines,
                sg.tasks,
                sg.abstract_name as subgroup_abstract_name,
                g.name as group_name,
                u.name as user_name
            FROM assignments a
            JOIN subgroups sg ON a.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            JOIN users u ON a.user_id = u.id
            WHERE a.round_id = ?
            ORDER BY g.name, sg.name
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting assigned subgroups in round: ${error.message}`);
        }
    }

    async getSubgroupDistributionByRound(roundId) {
        const sql = `
            SELECT 
                g.name as group_name,
                sg.name as subgroup_name,
                sg.abstract_name as subgroup_abstract_name,
                COUNT(a.id) as assigned_count,
                COUNT(sg.id) as total_subgroups
            FROM groups g
            JOIN subgroups sg ON g.id = sg.group_id
            LEFT JOIN assignments a ON sg.id = a.subgroup_id AND a.round_id = ?
            GROUP BY g.id, sg.id
            ORDER BY g.name, sg.name
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting subgroup distribution by round: ${error.message}`);
        }
    }
}

module.exports = new Subgroup();
