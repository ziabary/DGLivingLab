const BaseModel = require('./BaseModel');

class Vote extends BaseModel {
    constructor() {
        super('round_voting_results');
    }

    async recordVotingResults(roundId, proposalId, votesFor, votesAgainst, votesAbstain, totalVoters) {
        // Calculate approval status and rate
        const approved = votesFor > votesAgainst;
        const approvalRate = totalVoters > 0 ? (votesFor / totalVoters) * 100 : 0;

        const sql = `
            INSERT OR REPLACE INTO round_voting_results 
            (round_id, proposal_id, votes_for, votes_against, votes_abstain, 
             total_voters, approved, approval_rate, updated_at) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `;
        
        try {
            await this.db.run(sql, [
                roundId, proposalId, votesFor, votesAgainst, votesAbstain,
                totalVoters, approved, approvalRate
            ]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error recording voting results: ${error.message}`);
        }
    }

    async getVotingResults(roundId) {
        const sql = `
            SELECT 
                rvr.*,
                p.text as proposal_text,
                p.score_innovation,
                p.score_justice,
                p.score_sustainability
            FROM round_voting_results rvr
            JOIN proposals p ON rvr.proposal_id = p.id
            WHERE rvr.round_id = ?
            ORDER BY rvr.votes_for DESC, p.id ASC
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting voting results: ${error.message}`);
        }
    }

    async getVotingResult(roundId, proposalId) {
        const sql = `
            SELECT 
                rvr.*,
                p.text as proposal_text,
                p.score_innovation,
                p.score_justice,
                p.score_sustainability
            FROM round_voting_results rvr
            JOIN proposals p ON rvr.proposal_id = p.id
            WHERE rvr.round_id = ? AND rvr.proposal_id = ?
        `;
        
        try {
            return await this.db.get(sql, [roundId, proposalId]);
        } catch (error) {
            throw new Error(`Error getting voting result: ${error.message}`);
        }
    }

    async getApprovedProposals(roundId) {
        const sql = `
            SELECT 
                rvr.*,
                p.text as proposal_text,
                p.score_innovation,
                p.score_justice,
                p.score_sustainability
            FROM round_voting_results rvr
            JOIN proposals p ON rvr.proposal_id = p.id
            WHERE rvr.round_id = ? AND rvr.approved = 1
            ORDER BY rvr.votes_for DESC, p.id ASC
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting approved proposals: ${error.message}`);
        }
    }

    async getVotingSummary(roundId) {
        const sql = `
            SELECT 
                COUNT(*) as total_proposals,
                SUM(votes_for) as total_votes_for,
                SUM(votes_against) as total_votes_against,
                SUM(votes_abstain) as total_votes_abstain,
                SUM(total_voters) as total_voters,
                COUNT(CASE WHEN approved = 1 THEN 1 END) as approved_proposals,
                AVG(approval_rate) as average_approval_rate
            FROM round_voting_results
            WHERE round_id = ?
        `;
        
        try {
            return await this.db.get(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting voting summary: ${error.message}`);
        }
    }

    async clearVotingResults(roundId) {
        const sql = 'DELETE FROM round_voting_results WHERE round_id = ?';
        try {
            await this.db.run(sql, [roundId]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error clearing voting results: ${error.message}`);
        }
    }

    async updateVotingResults(roundId, proposalId, votesFor, votesAgainst, votesAbstain, totalVoters) {
        // Calculate approval status and rate
        const approved = votesFor > votesAgainst;
        const approvalRate = totalVoters > 0 ? (votesFor / totalVoters) * 100 : 0;

        const sql = `
            UPDATE round_voting_results 
            SET votes_for = ?, votes_against = ?, votes_abstain = ?, 
                total_voters = ?, approved = ?, approval_rate = ?, updated_at = CURRENT_TIMESTAMP
            WHERE round_id = ? AND proposal_id = ?
        `;
        
        try {
            const result = await this.db.run(sql, [
                votesFor, votesAgainst, votesAbstain, totalVoters, approved, approvalRate,
                roundId, proposalId
            ]);
            
            if (result.changes === 0) {
                throw new Error('Voting result not found');
            }
            
            return { success: true };
        } catch (error) {
            throw new Error(`Error updating voting results: ${error.message}`);
        }
    }
}

module.exports = new Vote();
