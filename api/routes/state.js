const express = require('express');
const router = express.Router();
const database = require('../utils/database');

// Application state management endpoints using rounds table

// Helper function to map step_name to (round_id, step_id)
function getStepMapping(stepName) {
    const mappings = {
        // Round 0: Welcome & Intro
        'welcome': { roundId: 0, stepId: 1 },
        'introduction': { roundId: 0, stepId: 2 },
        'intro': { roundId: 0, stepId: 2 },
        
        // Game rounds 1-4: Steps 1-5
        'step1intro': { stepId: 1 },
        'step1': { stepId: 1 },
        'step2internal': { stepId: 2 },
        'step2': { stepId: 2 },
        'step3intergroups': { stepId: 3 },
        'step3': { stepId: 3 },
        'step4voting': { stepId: 4 },
        'step4': { stepId: 4 },
        'step5result': { stepId: 5 },
        'step5': { stepId: 5 },
        'stepresult': { stepId: 5 },
        
        // Round 5: Final
        'final': { roundId: 5, stepId: 1 }
    };
    
    return mappings[stepName] || { roundId: 0, stepId: 1 };
}

// Helper function to determine if we should increment roundId
// Only increment on: intro→step1, step5→step1, step5→final
function shouldIncrementRound(prevStepName, newStepName) {
    // intro → step1: 0 → 1
    if ((prevStepName === 'intro' || prevStepName === 'introduction') && 
        (newStepName === 'step1intro' || newStepName === 'step1')) {
        return true;
    }
    
    // step5 → step1: N → N+1
    if ((prevStepName === 'step5result' || prevStepName === 'step5' || prevStepName === 'stepresult') &&
        (newStepName === 'step1intro' || newStepName === 'step1')) {
        return true;
    }
    
    // step5 → final: N → 5
    if ((prevStepName === 'step5result' || prevStepName === 'step5' || prevStepName === 'stepresult') &&
        newStepName === 'final') {
        return true;
    }
    
    return false;
}

// GET /api/state - Get current application state
router.get('/', async (req, res) => {
    try {
        // Get the most recent round/step (any status except 'cancelled')
        const currentRound = await database.get(`
            SELECT * FROM rounds 
            WHERE status IN ('active', 'paused', 'pending', 'finished') 
            ORDER BY created_at DESC 
            LIMIT 1
        `);
        
        console.log("📖 GET /api/state - currentRound:", currentRound ? {
            id: currentRound.id,
            round_id: currentRound.round_id,
            step_id: currentRound.step_id,
            step_name: currentRound.step_name,
            status: currentRound.status
        } : null);
        
        if (!currentRound) {
            return res.json({ 
                success: true, 
                data: null,
                message: 'No rounds found in database'
            });
        }
        
        // ✅ CENTRAL DB ROUND ID MANAGEMENT
        // Calculate all dbRoundId values that stages might need
        const roundId = currentRound.round_id;
        const stepId = currentRound.step_id;
        const dbRoundId = currentRound.id;
        
        let step1DbRoundId = null;
        let step3DbRoundId = null;
        let step4DbRoundId = null;
        
        if (stepId === 1) {
            // We're in Step1, use current dbRoundId
            step1DbRoundId = dbRoundId;
        } else if (roundId > 0) {
            // We're past Step1, look up the Step1 dbRoundId for this logical round
            const step1Round = await database.get(`
                SELECT id FROM rounds
                WHERE round_id = ? AND step_id = 1
                ORDER BY created_at DESC
                LIMIT 1
            `, [roundId]);
            step1DbRoundId = step1Round ? step1Round.id : null;
        }
        
        // Look up Step3 dbRoundId if we're at or past Step3
        if (stepId >= 3 && roundId > 0) {
            const step3Round = await database.get(`
                SELECT id FROM rounds
                WHERE round_id = ? AND step_id = 3
                ORDER BY created_at DESC
                LIMIT 1
            `, [roundId]);
            step3DbRoundId = step3Round ? step3Round.id : null;
        }
        // Look up Step4 dbRoundId if we're at or past Step4
        if (stepId >= 4 && roundId > 0) {
            const step4Round = await database.get(`
                SELECT id FROM rounds
                WHERE round_id = ? AND step_id = 4
                ORDER BY created_at DESC
                LIMIT 1
            `, [roundId]);
            step4DbRoundId = step4Round ? step4Round.id : null;
        }
        
        // Build state data from current round
        const stateData = {
            labId: currentRound.lab_id,
            roundId, // Logical round ID (0, 1, 2, 3, 4, 5)
            stepId, // Step ID within round (1-5)
            
            // ✅ Centrally managed database IDs
            dbRoundId, // Current step's database ID
            step1DbRoundId, // Step1's database ID for this round (for participants, news, event cards)
            step3DbRoundId, // Step3's database ID for this round (for suggestions) - null if not reached yet
            step4DbRoundId, // Step4's database ID for this round (for voting results)
            
            currentStep: currentRound.step_name,
            status: currentRound.status,
            startedAt: currentRound.started_at,
            pausedAt: currentRound.paused_at,
            continuedAt: currentRound.continued_at,
            finishedAt: currentRound.finished_at,
            durationMinutes: currentRound.duration_minutes,
            actualDurationSeconds: currentRound.actual_duration_seconds
        };
        
        console.log("📤 GET /api/state - Centralized dbRoundId management:", {
            roundId: stateData.roundId,
            stepId: stateData.stepId,
            dbRoundId: stateData.dbRoundId,
            step1DbRoundId: stateData.step1DbRoundId,
            step3DbRoundId: stateData.step3DbRoundId
        });
        
        res.json({ 
            success: true, 
            data: stateData 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// POST /api/state - Save application state (create new lab session)
router.post('/', async (req, res) => {
    try {
        const { stateData } = req.body;
        
        if (!stateData) {
            return res.status(400).json({ 
                success: false, 
                error: 'State data is required' 
            });
        }
        
        // Create a new lab session
        const labResult = await database.run(`
            INSERT INTO labs (name, status) 
            VALUES (?, 'active')
        `, ['DG-LivingLab Session']);
        
        const labId = labResult.id;
        
        // Map step_name to (round_id, step_id)
        const stepMapping = getStepMapping(stateData.currentStep || 'welcome');
        const roundId = stepMapping.roundId !== undefined ? stepMapping.roundId : 0;
        const stepId = stepMapping.stepId || 1;
        
        // Create initial round/step
        const roundResult = await database.run(`
            INSERT INTO rounds (
                lab_id, round_id, step_id, step_name, 
                status, started_at, duration_minutes
            ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
        `, [
            labId, 
            roundId,
            stepId,
            stateData.currentStep || 'welcome',
            'active',
            stateData.durationMinutes || 30
        ]);
        
        console.log("🆕 POST - Created new lab session - roundId:", roundId, "stepId:", stepId);
        
        res.json({ 
            success: true, 
            data: { 
                id: roundResult.id,
                labId: labId,
                roundId: roundId,
                stepId: stepId,
                message: 'New lab session created successfully' 
            } 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// PUT /api/state - Update current application state
router.put('/', async (req, res) => {
    try {
        const { stateData } = req.body;
        
        if (!stateData) {
            return res.status(400).json({ 
                success: false, 
                error: 'State data is required' 
            });
        }
        
        // Find the current active or most recent round
        const currentRound = await database.get(`
            SELECT * FROM rounds 
            WHERE status IN ('active', 'pending', 'paused') 
            ORDER BY created_at DESC 
            LIMIT 1
        `);
        
        if (!currentRound) {
            // No round exists, create a new one
            console.log("No round found, creating new lab session");
            
            // Create a new lab session
            const labResult = await database.run(`
                INSERT INTO labs (name, status) 
                VALUES (?, 'active')
            `, ['DG-LivingLab Session']);
            
            const labId = labResult.id;
            
            // Map step_name to (round_id, step_id)
            const stepMapping = getStepMapping(stateData.currentStep || 'welcome');
            const roundId = stepMapping.roundId !== undefined ? stepMapping.roundId : 0;
            const stepId = stepMapping.stepId || 1;
            
            // Create initial round
            const roundResult = await database.run(`
                INSERT INTO rounds (
                    lab_id, round_id, step_id, step_name, 
                    status, started_at, duration_minutes
                ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
            `, [
                labId, 
                roundId,
                stepId,
                stateData.currentStep || 'welcome',
                stateData.status || 'active',
                stateData.durationMinutes || 30
            ]);
            
            console.log("🆕 Created initial round - roundId:", roundId, "stepId:", stepId, "step:", stateData.currentStep);
            
            return res.json({ 
                success: true, 
                data: { 
                    id: roundResult.id, 
                    labId: labId,
                    roundId: roundId,
                    stepId: stepId,
                    message: 'New lab session created' 
                } 
            });
        }
        
        // Check if this is a new step (different from current step)
        const isNewStep = stateData.currentStep && stateData.currentStep !== currentRound.step_name;
        
        console.log("🔍 PUT /api/state - isNewStep:", isNewStep);
        console.log("🔍 PUT /api/state - incoming step:", stateData.currentStep, "current step:", currentRound.step_name);
        console.log("🔍 PUT /api/state - current roundId:", currentRound.round_id, "stepId:", currentRound.step_id);
        
        if (isNewStep) {
            // Create a new round entry for the new step
            console.log("✨ New step detected, creating new round entry");
            
            // Mark current round as finished
            await database.run(`
                UPDATE rounds 
                SET status = 'finished', finished_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [currentRound.id]);
            
            console.log("🏁 Finished old round id:", currentRound.id);
            
            // Determine new roundId and stepId
            const stepMapping = getStepMapping(stateData.currentStep);
            let newRoundId = currentRound.round_id;
            let newStepId = stepMapping.stepId || 1;
            
            // Check if we should increment roundId
            if (shouldIncrementRound(currentRound.step_name, stateData.currentStep)) {
                if (stateData.currentStep === 'final') {
                    newRoundId = 5; // Final is always round 5
                } else {
                    newRoundId = currentRound.round_id + 1;
                }
                console.log("🔼 Incrementing roundId:", currentRound.round_id, "→", newRoundId);
            }
            
            // For steps with fixed roundId (welcome, intro, final), use that
            if (stepMapping.roundId !== undefined) {
                newRoundId = stepMapping.roundId;
            }
            
            // Create new round for the new step
            const newRoundResult = await database.run(`
                INSERT INTO rounds (
                    lab_id, round_id, step_id, step_name, 
                    status, started_at, duration_minutes, actual_duration_seconds
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                currentRound.lab_id,
                newRoundId,
                newStepId,
                stateData.currentStep,
                stateData.status || 'active',
                stateData.startedAt || new Date().toISOString(),
                stateData.durationMinutes || currentRound.duration_minutes,
                stateData.actualDurationSeconds || currentRound.actual_duration_seconds
            ]);
            
            console.log("🆕 Created new round entry - dbId:", newRoundResult.id, "roundId:", newRoundId, "stepId:", newStepId);
            
            // ✅ Calculate centralized dbRoundId values for new round
            let step1DbRoundId = null;
            let step3DbRoundId = null;
            let step4DbRoundId = null;
            
            if (newStepId === 1) {
                step1DbRoundId = newRoundResult.id;
            } else if (newRoundId > 0) {
                const step1Round = await database.get(`
                    SELECT id FROM rounds WHERE round_id = ? AND step_id = 1 ORDER BY created_at DESC LIMIT 1
                `, [newRoundId]);
                step1DbRoundId = step1Round ? step1Round.id : null;
            }
            
            if (newStepId >= 3 && newRoundId > 0) {
                const step3Round = await database.get(`
                    SELECT id FROM rounds WHERE round_id = ? AND step_id = 3 ORDER BY created_at DESC LIMIT 1
                `, [newRoundId]);
                step3DbRoundId = step3Round ? step3Round.id : null;
            }
            if (newStepId >= 4 && newRoundId > 0) {
                const step4Round = await database.get(`
                    SELECT id FROM rounds WHERE round_id = ? AND step_id = 4 ORDER BY created_at DESC LIMIT 1
                `, [newRoundId]);
                step4DbRoundId = step4Round ? step4Round.id : null;
            }
            
            return res.json({ 
                success: true, 
                data: { 
                    id: newRoundResult.id, 
                    labId: currentRound.lab_id,
                    roundId: newRoundId,
                    stepId: newStepId,
                    step1DbRoundId,
                    step3DbRoundId,
                    step4DbRoundId,
                    message: 'New round entry created for step' 
                } 
            });
        } else {
            // Update the current round with new state
            await database.run(`
                UPDATE rounds 
                SET 
                    status = ?,
                    started_at = ?,
                    paused_at = ?,
                    continued_at = ?,
                    finished_at = ?,
                    duration_minutes = ?,
                    actual_duration_seconds = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [
                stateData.status || currentRound.status,
                stateData.startedAt || currentRound.started_at,
                stateData.pausedAt || currentRound.paused_at,
                stateData.continuedAt || currentRound.continued_at,
                stateData.finishedAt || currentRound.finished_at,
                stateData.durationMinutes || currentRound.duration_minutes,
                stateData.actualDurationSeconds || currentRound.actual_duration_seconds,
                currentRound.id
            ]);
        }
        
        // ✅ Calculate centralized dbRoundId values after update
        let step1DbRoundId = null;
        let step3DbRoundId = null;
        let step4DbRoundId = null;
        
        if (currentRound.step_id === 1) {
            step1DbRoundId = currentRound.id;
        } else if (currentRound.round_id > 0) {
            const step1Round = await database.get(`
                SELECT id FROM rounds WHERE round_id = ? AND step_id = 1 ORDER BY created_at DESC LIMIT 1
            `, [currentRound.round_id]);
            step1DbRoundId = step1Round ? step1Round.id : null;
        }
        
        if (currentRound.step_id >= 3 && currentRound.round_id > 0) {
            const step3Round = await database.get(`
                SELECT id FROM rounds WHERE round_id = ? AND step_id = 3 ORDER BY created_at DESC LIMIT 1
            `, [currentRound.round_id]);
            step3DbRoundId = step3Round ? step3Round.id : null;
        }
        if (currentRound.step_id >= 4 && currentRound.round_id > 0) {
            const step4Round = await database.get(`
                SELECT id FROM rounds WHERE round_id = ? AND step_id = 4 ORDER BY created_at DESC LIMIT 1
            `, [currentRound.round_id]);
            step4DbRoundId = step4Round ? step4Round.id : null;
        }
        
        // ✅ ALWAYS return current state values (single source of truth)
        res.json({ 
            success: true, 
            data: { 
                id: currentRound.id,
                labId: currentRound.lab_id,
                roundId: currentRound.round_id,
                stepId: currentRound.step_id,
                step1DbRoundId,
                step3DbRoundId,
                step4DbRoundId,
                message: 'State updated successfully' 
            } 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// DELETE /api/state - Clear application state
router.delete('/', async (req, res) => {
    try {
        // Mark all active rounds as cancelled
        await database.run(`
            UPDATE rounds 
            SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP 
            WHERE status = 'active'
        `);
        
        res.json({ 
            success: true, 
            data: { 
                message: 'Application state cleared successfully' 
            } 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

module.exports = router;
