const express = require('express');
const router = express.Router();
const database = require('../utils/database');

// Application state management endpoints using rounds table

// GET /api/state - Get current application state
router.get('/', async (req, res) => {
    try {
        // Get the most recent round/step (any status except 'finished' or 'cancelled')
        const currentRound = await database.get(`
            SELECT * FROM rounds 
            WHERE status IN ('active', 'paused', 'pending') 
            ORDER BY created_at DESC 
            LIMIT 1
        `);
        
        console.log("📖 GET /api/state - currentRound:", currentRound ? {
            id: currentRound.id,
            step_name: currentRound.step_name,
            round_number: currentRound.round_number,
            status: currentRound.status
        } : null);
        
        if (!currentRound) {
            return res.json({ 
                success: true, 
                data: null,
                message: 'No active, paused, or pending round found'
            });
        }
        
        // Get all rounds for the same lab to build complete state
        const allRounds = await database.all(`
            SELECT * FROM rounds 
            WHERE lab_id = ? 
            ORDER BY step_order ASC
        `, [currentRound.lab_id]);
        
        // Calculate roundId for frontend (logical round number)
        // Welcome and Intro: roundId = 0
        // Step1-Step5: roundId = round_number (1, 2, or 3)
        const stepName = currentRound.step_name || 'welcome';
        const isWelcomeOrIntro = stepName === 'welcome' || stepName === 'introduction' || stepName === 'intro';
        const roundId = isWelcomeOrIntro ? 0 : (currentRound.round_number ?? 0);
        
        // Build state data from rounds
        const stateData = {
            labId: currentRound.lab_id,
            roundId: roundId, // Logical round ID (0 for Welcome/Intro, 1-3 for game rounds)
            dbRoundId: currentRound.id, // Database primary key for querying data
            currentStep: stepName,
            currentRoundNumber: currentRound.round_number,
            roundIndex: currentRound.round_number ?? 0,
            status: currentRound.status,
            startedAt: currentRound.started_at,
            pausedAt: currentRound.paused_at,
            continuedAt: currentRound.continued_at,
            finishedAt: currentRound.finished_at,
            durationMinutes: currentRound.duration_minutes,
            actualDurationSeconds: currentRound.actual_duration_seconds,
            allRounds: allRounds
        };
        
        console.log("📤 GET /api/state - returning roundId:", stateData.roundId, "roundIndex:", stateData.roundIndex);
        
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
        
            // Create initial round/step
            const roundResult = await database.run(`
                INSERT INTO rounds (
                    lab_id, step_name, step_order, round_number, 
                    status, started_at, duration_minutes
                ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
            `, [
                labId, 
                stateData.currentStep || 'welcome',
                stateData.stepOrder ?? 0,
                stateData.roundIndex ?? 0,
                'active',
                stateData.durationMinutes || 30
            ]);
        
        res.json({ 
            success: true, 
            data: { 
                labId: labId,
                roundId: roundResult.id,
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
            
            // Create initial round
            const roundResult = await database.run(`
                INSERT INTO rounds (
                    lab_id, step_name, step_order, round_number, 
                    status, started_at, duration_minutes
                ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
            `, [
                labId, 
                stateData.currentStep || 'welcome',
                stateData.stepOrder ?? 0,
                stateData.roundIndex ?? 0,
                stateData.status || 'active',
                stateData.durationMinutes || 30
            ]);
            
            return res.json({ 
                success: true, 
                data: { 
                    id: roundResult.id, 
                    labId: labId,
                    message: 'New lab session created' 
                } 
            });
        }
        
        // Check if this is a new step (different from current step)
        const isNewStep = stateData.currentStep && stateData.currentStep !== currentRound.step_name;
        
        console.log("🔍 PUT /api/state - isNewStep:", isNewStep, "incoming step:", stateData.currentStep, "current step:", currentRound.step_name);
        console.log("🔍 PUT /api/state - incoming roundIndex:", stateData.roundIndex, "current roundIndex:", currentRound.round_number);
        
        if (isNewStep) {
            // Create a new round for the new step
            console.log("✨ New step detected, creating new round");
            
            // Mark current round as finished
            await database.run(`
                UPDATE rounds 
                SET status = 'finished', finished_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [currentRound.id]);
            
            console.log("🏁 Finished old round id:", currentRound.id);
            
            // Create new round for the new step
            const newRoundResult = await database.run(`
                INSERT INTO rounds (
                    lab_id, step_name, step_order, round_number, 
                    status, started_at, duration_minutes, actual_duration_seconds
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                currentRound.lab_id,
                stateData.currentStep,
                stateData.stepOrder ?? (currentRound.step_order + 1),
                stateData.roundIndex ?? currentRound.round_number,
                stateData.status || 'active',
                stateData.startedAt || new Date().toISOString(),
                stateData.durationMinutes || currentRound.duration_minutes,
                stateData.actualDurationSeconds || currentRound.actual_duration_seconds
            ]);
            
            console.log("🆕 Created new round id:", newRoundResult.id, "with roundIndex:", stateData.roundIndex ?? currentRound.round_number);
            
            return res.json({ 
                success: true, 
                data: { 
                    id: newRoundResult.id, 
                    labId: currentRound.lab_id,
                    message: 'New round created for step' 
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
        
        res.json({ 
            success: true, 
            data: { 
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
