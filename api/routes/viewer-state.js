const express = require('express');
const router = express.Router();
const BaseModel = require('../models/BaseModel');
// Some models export classes, some export instances
const News = require('../models/News');
const Participant = require('../models/Participant');
const storyModel = require('../models/Story');
const eventActionModel = require('../models/EventAction');
const proposalModel = require('../models/Proposal');
const suggestionModel = require('../models/Suggestion');

const baseModel = new BaseModel();
const newsModel = new News();
const participantModel = new Participant();

/**
 * GET /api/viewer-state
 * 
 * Single comprehensive endpoint for viewer.
 * Returns ALL data in a flat structure - viewer decides what to show based on currentStep.
 * 
 * Response structure:
 * {
 *   success: true,
 *   data: {
 *     // App-level state
 *     currentStep: "step2internal",
 *     stageClass: "Step2Internal", 
 *     roundIndex: 1,
 *     roundId: 4,
 *     labId: 1,
 *     
 *     // Timer state
 *     timer: {
 *       status: "running" | "paused" | "stopped",
 *       remaining: 1200,
 *       endEpochMs: 1234567890,
 *       title: "مذاکرات درون گروهی"
 *     },
 *     
 *     // All data (flat structure)
 *     story: "...",                                      // Step1, Step2
 *     eventCard: { id, text, impacts },                 // Step1, Step2
 *     reporters: ["مهران", "زهرا", "حسنا"],            // All steps
 *     publics: ["...", "..."],                          // Step1
 *     proposals: [...],                                  // Step3
 *     suggestions: [...],                                // Step4
 *     scores: [...],                                     // Step5
 *     results: {...},                                    // Step5
 *     
 *     // News (for all stages that show news)
 *     news: {
 *       reporters: ["مهران", "زهرا", "حسنا"],
 *       items: {
 *         "مهران": ["خبر 1", "خبر 2"],
 *         "زهرا": ["خبر 3"],
 *         "حسنا": []
 *       }
 *     }
 *   }
 * }
 */
router.get('/', async (req, res) => {
    try {
        console.log('📺 [VIEWER-STATE] Request received');
        
        // Get current state from rounds table
        const stateQuery = `
            SELECT 
                r.id as round_id,
                r.round_number,
                r.step_name,
                r.step_order,
                r.duration_minutes,
                r.status,
                r.started_at,
                r.paused_at,
                r.actual_duration_seconds,
                l.id as lab_id,
                l.name as lab_name
            FROM rounds r
            LEFT JOIN labs l ON r.lab_id = l.id
            WHERE r.status IN ('active', 'pending', 'paused')
            ORDER BY r.created_at DESC
            LIMIT 1
        `;
        
        const stateRows = await baseModel.db.all(stateQuery);
        
        if (!stateRows || stateRows.length === 0) {
            // No active round
            return res.json({
                success: true,
                data: null,
                message: 'No active round'
            });
        }
        
        const state = stateRows[0];
        console.log('📺 [VIEWER-STATE] Current state:', state);
        
        // Convert database state to frontend format
        const currentStep = state.step_name || 'welcome';
        const roundIndex = state.round_number || 0;
        const roundId = state.round_id;
        const labId = state.lab_id;
        
        // Calculate timer state
        let timerState = {
            status: 'stopped',
            remaining: 0,
            endEpochMs: null,
            title: ''
        };
        
        if (state.status === 'active' && state.started_at) {
            const startedAt = new Date(state.started_at);
            const durationMs = (state.duration_minutes || 0) * 60 * 1000;
            const endEpochMs = startedAt.getTime() + durationMs;
            const now = Date.now();
            const remaining = Math.max(0, Math.floor((endEpochMs - now) / 1000));
            
            timerState = {
                status: 'running',
                remaining,
                endEpochMs,
                title: getStageTitle(currentStep, roundIndex)
            };
        } else if (state.status === 'paused') {
            timerState = {
                status: 'paused',
                remaining: state.actual_duration_seconds || 0,
                endEpochMs: null,
                title: getStageTitle(currentStep, roundIndex)
            };
        }
        
        // CRITICAL FIX: Need to find the actual data round_id for this round_number
        // The rounds table ID might not match the round_id used in other tables
        console.log('📺 [VIEWER-STATE] Looking up data round_id for round_number:', roundIndex);
        const dataRoundId = await findDataRoundId(roundIndex);
        console.log('📺 [VIEWER-STATE] Found data round_id:', dataRoundId, 'for round_number:', roundIndex);
        
        // Build comprehensive response with flat structure
        const response = {
            success: true,
            data: {
                // App-level state
                currentStep,
                stageClass: getStageClass(currentStep),
                roundIndex,
                roundId,
                labId,
                
                // Timer state
                timer: timerState,
                
                // All data (flat structure - viewer decides what to show)
                story: null,
                eventCard: null,
                reporters: [],
                publics: [],
                proposals: [],
                suggestions: [],
                scores: [],
                results: null,
                news: null
            }
        };
        
        // Load data based on current step
        // Use dataRoundId for querying actual data tables
        if (currentStep === 'step1intro' || currentStep === 'step1') {
            const step1Data = await loadStep1Data(roundIndex, dataRoundId);
            if (step1Data) {
                response.data.story = step1Data.story;
                response.data.eventCard = step1Data.eventCard;
                response.data.reporters = step1Data.reporters;
                response.data.publics = step1Data.publics;
            }
            response.data.news = await loadNewsData(dataRoundId);
        } else if (currentStep === 'step2internal' || currentStep === 'step2') {
            const step2Data = await loadStep2Data(roundIndex, dataRoundId);
            if (step2Data) {
                response.data.story = step2Data.story;
                response.data.eventCard = step2Data.eventCard;
                response.data.reporters = step2Data.reporters;
            }
            response.data.news = await loadNewsData(dataRoundId);
        } else if (currentStep === 'step3intergroups' || currentStep === 'step3') {
            const step3Data = await loadStep3Data(roundIndex, dataRoundId);
            if (step3Data) {
                response.data.proposals = step3Data.proposals;
                response.data.reporters = step3Data.reporters;
            }
            response.data.news = await loadNewsData(dataRoundId);
        } else if (currentStep === 'step4voting' || currentStep === 'step4') {
            const step4Data = await loadStep4Data(roundIndex, dataRoundId);
            if (step4Data) {
                response.data.suggestions = step4Data.suggestions;
                response.data.reporters = step4Data.reporters;
            }
        } else if (currentStep === 'step5result' || currentStep === 'step5') {
            const step5Data = await loadStep5Data(roundIndex, dataRoundId);
            if (step5Data) {
                response.data.scores = step5Data.scores;
                response.data.results = step5Data.results;
                response.data.reporters = step5Data.reporters;
            }
        }
        
        console.log('📺 [VIEWER-STATE] Response prepared, data keys:', Object.keys(response.data));
        res.json(response);
        
    } catch (error) {
        console.error('❌ [VIEWER-STATE] Error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Helper functions to load stage-specific data

// Find the step1intro round_id for a given round_number
// Setup data (participants, event card) is stored in the step1intro round
async function findDataRoundId(roundNumber) {
    try {
        // Query to find the step1intro round with matching round_number
        // This matches how step1-state.js does it
        const query = `
            SELECT id 
            FROM rounds 
            WHERE step_name = 'step1intro' AND round_number = ? 
            ORDER BY created_at DESC 
            LIMIT 1
        `;
        
        const row = await baseModel.db.get(query, [roundNumber]);
        
        if (row) {
            console.log('📺 [findDataRoundId] Found step1intro round_id:', row.id, 'for round_number:', roundNumber);
            return row.id;
        }
        
        console.warn('⚠️ [findDataRoundId] No step1intro round found for round_number:', roundNumber);
        return null;
    } catch (error) {
        console.error('❌ [findDataRoundId] Error:', error);
        return null;
    }
}

async function loadStep1Data(roundIndex, roundId) {
    try {
        console.log('📺 [loadStep1Data] Called with roundIndex:', roundIndex, 'roundId:', roundId);
        
        // Load story (using roundId and stage 'step2intro' - that's where stories are saved)
        const story = await storyModel.getStory(roundId, 'step2intro');
        console.log('📺 [loadStep1Data] Story result:', story ? `Found (${story.story_text?.length || 0} chars)` : 'Not found');
        
        // Load selected event card from round_events table
        const eventCard = await baseModel.db.get(`
            SELECT ec.* FROM event_cards ec
            JOIN round_events re ON ec.id = re.event_card_id
            WHERE re.round_id = ?
            LIMIT 1
        `, [roundId]);
        console.log('📺 [loadStep1Data] Event card:', eventCard ? 'Found' : 'Not found');
        
        // Load reporters and publics
        const reporters = await participantModel.getReporters(roundId);
        const publics = await participantModel.getPublics(roundId);
        console.log('📺 [loadStep1Data] Reporters:', reporters?.length || 0, 'Publics:', publics?.length || 0);
        
        const result = {
            story: story ? story.story_text : null,
            eventCard: eventCard || null,
            reporters: reporters || [],
            publics: publics || []
        };
        console.log('📺 [loadStep1Data] Returning story:', result.story ? `${result.story.length} chars` : 'null');
        
        return result;
    } catch (error) {
        console.error('Error loading Step1 data:', error);
        return null;
    }
}

async function loadStep2Data(roundIndex, roundId) {
    try {
        console.log('📺 [loadStep2Data] Called with roundIndex:', roundIndex, 'roundId:', roundId);
        
        // Load story (using 'step2intro' stage - that's where stories are saved)
        const story = await storyModel.getStory(roundId, 'step2intro');
        console.log('📺 [loadStep2Data] Story result:', story ? `Found (${story.story_text?.length || 0} chars)` : 'Not found');
        
        // Load selected event card from round_events table
        const eventCard = await baseModel.db.get(`
            SELECT ec.* FROM event_cards ec
            JOIN round_events re ON ec.id = re.event_card_id
            WHERE re.round_id = ?
            LIMIT 1
        `, [roundId]);
        console.log('📺 [loadStep2Data] Event card:', eventCard ? 'Found' : 'Not found');
        
        // Load reporters
        const reporters = await participantModel.getReporters(roundId);
        console.log('📺 [loadStep2Data] Reporters:', reporters);
        
        const result = {
            story: story ? story.story_text : null,
            eventCard: eventCard || null,
            reporters: reporters || []
        };
        console.log('📺 [loadStep2Data] Returning:', result);
        
        return result;
    } catch (error) {
        console.error('❌ Error loading Step2 data:', error);
        return null;
    }
}

async function loadStep3Data(roundIndex, roundId) {
    try {
        // Load proposals
        const proposals = await proposalModel.getProposalsByRound(roundId);
        
        // Load reporters
        const reporters = await participantModel.getReporters(roundId);
        
        return {
            proposals: proposals || [],
            reporters: reporters || []
        };
    } catch (error) {
        console.error('Error loading Step3 data:', error);
        return null;
    }
}

async function loadStep4Data(roundIndex, roundId) {
    try {
        // Load suggestions
        const suggestions = await suggestionModel.getSuggestions(roundId);
        
        return {
            suggestions: suggestions || []
        };
    } catch (error) {
        console.error('Error loading Step4 data:', error);
        return null;
    }
}

async function loadStep5Data(roundIndex, roundId) {
    try {
        // Load scores/results
        // TODO: Implement when scores model is ready
        
        return {
            scores: [],
            results: {}
        };
    } catch (error) {
        console.error('Error loading Step5 data:', error);
        return null;
    }
}

async function loadNewsData(roundId) {
    try {
        console.log('📺 [loadNewsData] Called with roundId:', roundId);
        
        const newsGrouped = await newsModel.getGroupedByReporter(roundId);
        console.log('📺 [loadNewsData] Grouped news:', newsGrouped);
        
        const reporters = Object.keys(newsGrouped);
        console.log('📺 [loadNewsData] Reporters:', reporters);
        
        const result = {
            reporters,
            items: newsGrouped
        };
        console.log('📺 [loadNewsData] Returning:', result);
        
        return result;
    } catch (error) {
        console.error('❌ Error loading news data:', error);
        return null;
    }
}

// Helper to convert step name to stage class
function getStageClass(stepName) {
    const mapping = {
        'welcome': 'WelcomeStage',
        'introduction': 'IntroductionStage',
        'step1intro': 'Step1Intro',
        'step1': 'Step1Intro',
        'step2internal': 'Step2Internal',
        'step2': 'Step2Internal',
        'step3intergroups': 'Step3InterGroups',
        'step3': 'Step3InterGroups',
        'step4voting': 'Step4Voting',
        'step4': 'Step4Voting',
        'step5result': 'Step5Result',
        'step5': 'Step5Result',
        'finalresult': 'FinalResultStage'
    };
    return mapping[stepName] || 'WelcomeStage';
}

// Helper to get stage title
function getStageTitle(stepName, roundIndex) {
    const titles = {
        'welcome': 'خوش آمدید',
        'introduction': 'معرفی',
        'step1intro': 'آشنایی با موقعیت',
        'step1': 'آشنایی با موقعیت',
        'step2internal': 'مذاکرات درون گروهی',
        'step2': 'مذاکرات درون گروهی',
        'step3intergroups': 'مذاکرات بین گروهی',
        'step3': 'مذاکرات بین گروهی',
        'step4voting': 'رأی‌گیری',
        'step4': 'رأی‌گیری',
        'step5result': 'نتایج',
        'step5': 'نتایج',
        'finalresult': 'نتایج نهایی'
    };
    
    const baseTitle = titles[stepName] || '';
    
    // Add round label for round-based steps
    if (roundIndex > 0 && ['step1intro', 'step1', 'step2internal', 'step2', 'step3intergroups', 'step3', 'step4voting', 'step4', 'step5result', 'step5'].includes(stepName)) {
        const roundLabels = ['', 'دور اول', 'دور دوم', 'دور سوم'];
        const roundLabel = roundLabels[roundIndex] || '';
        return `${roundLabel} - ${baseTitle}`;
    }
    
    return baseTitle;
}

module.exports = router;

