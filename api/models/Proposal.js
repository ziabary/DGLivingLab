const BaseModel = require('./BaseModel');

class Proposal extends BaseModel {
    constructor() {
        super('proposals');
    }

    async createProposal(text, scores = {}) {
        return await this.create({
            text,
            score_innovation: scores.innovation || 0,
            score_justice: scores.justice || 0,
            score_sustainability: scores.sustainability || 0
        });
    }

    async getProposalsByRound(roundId) {
        const sql = `
            SELECT 
                p.*,
                COALESCE(rap.votes_for, 0) as votes_for,
                COALESCE(rap.votes_against, 0) as votes_against,
                COALESCE(rap.votes_abstain, 0) as votes_abstain,
                COALESCE(rap.approved, 0) as approved
            FROM proposals p
            LEFT JOIN round_approved_proposals rap ON p.id = rap.proposal_id AND rap.round_id = ?
            ORDER BY p.id ASC
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting proposals by round: ${error.message}`);
        }
    }

    async getAvailableProposals(roundId) {
        // Get proposals that haven't been used in this lab yet
        const sql = `
            SELECT p.* FROM proposals p
            WHERE p.id NOT IN (
                SELECT DISTINCT rap.proposal_id 
                FROM round_approved_proposals rap
                JOIN rounds r ON rap.round_id = r.id
                JOIN labs l ON r.lab_id = l.id
                WHERE l.id = (
                    SELECT lab_id FROM rounds WHERE id = ?
                )
            )
            ORDER BY p.id ASC
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting available proposals: ${error.message}`);
        }
    }

    async getProposalWithSubgroupSatisfactions(proposalId) {
        const sql = `
            SELECT 
                p.*,
                json_group_array(
                    json_object(
                        'subgroup_id', sg.id,
                        'subgroup_name', sg.name,
                        'group_name', g.name,
                        'satisfaction_score', sps.score
                    )
                ) as subgroup_satisfactions
            FROM proposals p
            LEFT JOIN subgroup_proposal_satisfactions sps ON p.id = sps.proposal_id
            LEFT JOIN subgroups sg ON sps.subgroup_id = sg.id
            LEFT JOIN groups g ON sg.group_id = g.id
            WHERE p.id = ?
            GROUP BY p.id
        `;
        
        try {
            const result = await this.db.get(sql, [proposalId]);
            if (result && result.subgroup_satisfactions) {
                result.subgroup_satisfactions = JSON.parse(result.subgroup_satisfactions)
                    .filter(ss => ss.subgroup_id !== null);
            } else if (result) {
                result.subgroup_satisfactions = [];
            }
            return result;
        } catch (error) {
            throw new Error(`Error getting proposal with subgroup satisfactions: ${error.message}`);
        }
    }

    async setSubgroupSatisfaction(subgroupId, proposalId, score) {
        const sql = `
            INSERT OR REPLACE INTO subgroup_proposal_satisfactions 
            (subgroup_id, proposal_id, score) 
            VALUES (?, ?, ?)
        `;
        
        try {
            await this.db.run(sql, [subgroupId, proposalId, score]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error setting subgroup satisfaction: ${error.message}`);
        }
    }

    async getSubgroupSatisfactions(proposalId) {
        const sql = `
            SELECT 
                sps.*,
                sg.name as subgroup_name,
                g.name as group_name
            FROM subgroup_proposal_satisfactions sps
            JOIN subgroups sg ON sps.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            WHERE sps.proposal_id = ?
            ORDER BY g.name, sg.name
        `;
        
        try {
            return await this.db.all(sql, [proposalId]);
        } catch (error) {
            throw new Error(`Error getting subgroup satisfactions: ${error.message}`);
        }
    }
}

module.exports = new Proposal();
