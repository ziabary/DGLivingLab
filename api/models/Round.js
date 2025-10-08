const BaseModel = require('./BaseModel');

class Round extends BaseModel {
    constructor() {
        super('rounds');
    }

    async createStep(labId, stepName, stepOrder, roundNumber = null, durationMinutes = null) {
        return await this.create({
            lab_id: labId,
            step_name: stepName,
            step_order: stepOrder,
            round_number: roundNumber,
            duration_minutes: durationMinutes,
            status: 'pending'
        });
    }

    async createRound(labId, roundNumber, durationMinutes = null) {
        return await this.createStep(labId, `step${roundNumber}`, roundNumber, roundNumber, durationMinutes);
    }

    async getStepsByLab(labId) {
        return await this.findAll({ lab_id: labId }, 'step_order ASC');
    }

    async getRoundsByLab(labId) {
        return await this.findAll({ lab_id: labId, round_number: { $ne: null } }, 'step_order ASC');
    }

    async getCurrentStep(labId) {
        const sql = `
            SELECT * FROM rounds 
            WHERE lab_id = ? AND status = 'active' 
            ORDER BY step_order ASC 
            LIMIT 1
        `;
        
        try {
            return await this.db.get(sql, [labId]);
        } catch (error) {
            throw new Error(`Error getting current step: ${error.message}`);
        }
    }

    async getCurrentRound(labId) {
        const sql = `
            SELECT * FROM rounds 
            WHERE lab_id = ? AND status = 'active' AND round_number IS NOT NULL
            ORDER BY step_order ASC 
            LIMIT 1
        `;
        
        try {
            return await this.db.get(sql, [labId]);
        } catch (error) {
            throw new Error(`Error getting current round: ${error.message}`);
        }
    }

    async getNextStepOrder(labId) {
        const sql = `
            SELECT MAX(step_order) as max_order 
            FROM rounds 
            WHERE lab_id = ?
        `;
        
        try {
            const result = await this.db.get(sql, [labId]);
            return (result.max_order || 0) + 1;
        } catch (error) {
            throw new Error(`Error getting next step order: ${error.message}`);
        }
    }

    async getNextRoundNumber(labId) {
        const sql = `
            SELECT MAX(round_number) as max_round 
            FROM rounds 
            WHERE lab_id = ? AND round_number IS NOT NULL
        `;
        
        try {
            const result = await this.db.get(sql, [labId]);
            return (result.max_round || 0) + 1;
        } catch (error) {
            throw new Error(`Error getting next round number: ${error.message}`);
        }
    }

    async startStep(stepId) {
        const now = new Date().toISOString();
        return await this.update(stepId, { 
            status: 'active',
            started_at: now,
            updated_at: now
        });
    }

    async pauseStep(stepId) {
        const now = new Date().toISOString();
        return await this.update(stepId, { 
            status: 'paused',
            paused_at: now,
            updated_at: now
        });
    }

    async resumeStep(stepId) {
        const now = new Date().toISOString();
        return await this.update(stepId, { 
            status: 'active',
            continued_at: now,
            updated_at: now
        });
    }

    async completeStep(stepId) {
        const now = new Date().toISOString();
        
        // Calculate actual duration if step was started
        const step = await this.findById(stepId);
        let actualDurationSeconds = null;
        
        if (step.started_at) {
            const startTime = new Date(step.started_at);
            const endTime = new Date(now);
            
            // Calculate total time minus paused periods
            let totalPausedSeconds = 0;
            
            // Simple calculation - in a real implementation you'd track multiple pause/resume cycles
            if (step.paused_at && step.continued_at) {
                const pausedTime = new Date(step.paused_at);
                const resumedTime = new Date(step.continued_at);
                totalPausedSeconds = (resumedTime - pausedTime) / 1000;
            }
            
            actualDurationSeconds = Math.round((endTime - startTime) / 1000) - totalPausedSeconds;
        }
        
        return await this.update(stepId, { 
            status: 'completed',
            finished_at: now,
            actual_duration_seconds: actualDurationSeconds,
            updated_at: now
        });
    }

    async startRound(roundId) {
        return await this.startStep(roundId);
    }

    async pauseRound(roundId) {
        return await this.pauseStep(roundId);
    }

    async resumeRound(roundId) {
        return await this.resumeStep(roundId);
    }

    async completeRound(roundId) {
        return await this.completeStep(roundId);
    }

    async createLabWorkflow(labId) {
        const workflow = [
            { stepName: 'welcome', stepOrder: 1, durationMinutes: null },
            { stepName: 'intro', stepOrder: 2, durationMinutes: 5 },
            { stepName: 'step1', stepOrder: 3, durationMinutes: 15 },
            { stepName: 'step2', stepOrder: 4, durationMinutes: 15 },
            { stepName: 'step3', stepOrder: 5, durationMinutes: 15 },
            { stepName: 'voting', stepOrder: 6, durationMinutes: 10 },
            { stepName: 'result', stepOrder: 7, durationMinutes: 5 },
            { stepName: 'step1', stepOrder: 8, durationMinutes: 15, roundNumber: 2 },
            { stepName: 'step2', stepOrder: 9, durationMinutes: 15, roundNumber: 2 },
            { stepName: 'step3', stepOrder: 10, durationMinutes: 15, roundNumber: 2 },
            { stepName: 'voting', stepOrder: 11, durationMinutes: 10, roundNumber: 2 },
            { stepName: 'result', stepOrder: 12, durationMinutes: 5, roundNumber: 2 },
            { stepName: 'step1', stepOrder: 13, durationMinutes: 15, roundNumber: 3 },
            { stepName: 'step2', stepOrder: 14, durationMinutes: 15, roundNumber: 3 },
            { stepName: 'step3', stepOrder: 15, durationMinutes: 15, roundNumber: 3 },
            { stepName: 'voting', stepOrder: 16, durationMinutes: 10, roundNumber: 3 },
            { stepName: 'result', stepOrder: 17, durationMinutes: 5, roundNumber: 3 },
            { stepName: 'final', stepOrder: 18, durationMinutes: null }
        ];

        const createdSteps = [];
        
        for (const step of workflow) {
            const createdStep = await this.createStep(
                labId,
                step.stepName,
                step.stepOrder,
                step.roundNumber || null,
                step.durationMinutes
            );
            createdSteps.push(createdStep);
        }

        return createdSteps;
    }

    async getStepByOrder(labId, stepOrder) {
        const sql = 'SELECT * FROM rounds WHERE lab_id = ? AND step_order = ?';
        try {
            return await this.db.get(sql, [labId, stepOrder]);
        } catch (error) {
            throw new Error(`Error getting step by order: ${error.message}`);
        }
    }

    async getStepByName(labId, stepName) {
        const sql = 'SELECT * FROM rounds WHERE lab_id = ? AND step_name = ? ORDER BY step_order DESC LIMIT 1';
        try {
            return await this.db.get(sql, [labId, stepName]);
        } catch (error) {
            throw new Error(`Error getting step by name: ${error.message}`);
        }
    }

    async getStepStatus(labId, stepName = null, stepOrder = null) {
        let sql = 'SELECT * FROM rounds WHERE lab_id = ?';
        const params = [labId];

        if (stepName) {
            sql += ' AND step_name = ?';
            params.push(stepName);
        }

        if (stepOrder) {
            sql += ' AND step_order = ?';
            params.push(stepOrder);
        }

        sql += ' ORDER BY step_order DESC LIMIT 1';

        try {
            return await this.db.get(sql, params);
        } catch (error) {
            throw new Error(`Error getting step status: ${error.message}`);
        }
    }

    async getRoundWithDetails(roundId) {
        const sql = `
            SELECT 
                r.*,
                l.name as lab_name,
                json_group_array(
                    json_object(
                        'id', u.id,
                        'name', u.name,
                        'subgroup_id', a.subgroup_id,
                        'subgroup_name', sg.name,
                        'subgroup_abstract_name', sg.abstract_name,
                        'group_name', g.name
                    )
                ) as assignments,
                json_object(
                    'id', ec.id,
                    'text', ec.text,
                    'impact_innovation', ec.impact_innovation,
                    'impact_justice', ec.impact_justice,
                    'impact_sustainability', ec.impact_sustainability
                ) as event_card,
                json_object(
                    'id', ic.id,
                    'text', ic.text,
                    'impact_innovation', ic.impact_innovation,
                    'impact_justice', ic.impact_justice,
                    'impact_sustainability', ic.impact_sustainability
                ) as impact_card
            FROM rounds r
            JOIN labs l ON r.lab_id = l.id
            LEFT JOIN assignments a ON r.id = a.round_id
            LEFT JOIN users u ON a.user_id = u.id
            LEFT JOIN subgroups sg ON a.subgroup_id = sg.id
            LEFT JOIN groups g ON sg.group_id = g.id
            LEFT JOIN round_events re ON r.id = re.round_id
            LEFT JOIN event_cards ec ON re.event_card_id = ec.id
            LEFT JOIN round_impact_cards ric ON r.id = ric.round_id
            LEFT JOIN impact_cards ic ON ric.impact_card_id = ic.id
            WHERE r.id = ?
            GROUP BY r.id
        `;
        
        try {
            const result = await this.db.get(sql, [roundId]);
            if (result) {
                result.assignments = JSON.parse(result.assignments).filter(a => a.id !== null);
                result.event_card = result.event_card.id ? result.event_card : null;
                result.impact_card = result.impact_card.id ? result.impact_card : null;
            }
            return result;
        } catch (error) {
            throw new Error(`Error getting round with details: ${error.message}`);
        }
    }

    async assignSubgroup(roundId, userId, subgroupId) {
        const sql = 'INSERT OR REPLACE INTO assignments (round_id, user_id, subgroup_id) VALUES (?, ?, ?)';
        try {
            await this.db.run(sql, [roundId, userId, subgroupId]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error assigning subgroup: ${error.message}`);
        }
    }

    async getAssignments(roundId) {
        const sql = `
            SELECT 
                a.*,
                u.name as user_name,
                sg.name as subgroup_name,
                sg.abstract_name as subgroup_abstract_name,
                g.name as group_name
            FROM assignments a
            JOIN users u ON a.user_id = u.id
            JOIN subgroups sg ON a.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            WHERE a.round_id = ?
            ORDER BY g.name, sg.name
        `;
        
        try {
            return await this.db.all(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting assignments: ${error.message}`);
        }
    }

    async drawEventCard(roundId, eventCardId) {
        const sql = 'INSERT OR REPLACE INTO round_events (round_id, event_card_id) VALUES (?, ?)';
        try {
            await this.db.run(sql, [roundId, eventCardId]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error drawing event card: ${error.message}`);
        }
    }

    async drawImpactCard(roundId, impactCardId) {
        const sql = 'INSERT OR REPLACE INTO round_impact_cards (round_id, impact_card_id) VALUES (?, ?)';
        try {
            await this.db.run(sql, [roundId, impactCardId]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error drawing impact card: ${error.message}`);
        }
    }

    async activateSocietyEvent(roundId, societyEventId, details = null) {
        const sql = 'INSERT INTO round_society_events (round_id, society_event_id, details) VALUES (?, ?, ?)';
        try {
            await this.db.run(sql, [roundId, societyEventId, details]);
            return { success: true };
        } catch (error) {
            throw new Error(`Error activating society event: ${error.message}`);
        }
    }
}

module.exports = new Round();
