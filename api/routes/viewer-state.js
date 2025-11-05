const express = require('express');
const router = express.Router();
const BaseModel = require('../models/BaseModel');
// Some models export classes, some export instances
const News = require('../models/News');
const Participant = require('../models/Participant');
const storyModel = require('../models/Story');
const eventActionModel = require('../models/EventAction');
const proposalModel = require('../models/Proposal');
const Suggestion = require('../models/Suggestion');

const baseModel = new BaseModel();
const newsModel = new News();
const participantModel = new Participant();
const suggestionModel = new Suggestion();
const voteModel = require('../models/Vote');
const cardModel = require('../models/Card');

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
 *     roundId: 1,           // Logical round (0, 1, 2, 3, 4, 5)
 *     stepId: 2,            // Step within round (1-5)
 *     dbRoundId: 4,         // Database primary key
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
                r.id as db_round_id,
                r.round_id,
                r.step_id,
                r.step_name,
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
        console.log('📺 [VIEWER-STATE] Current state:', {
            dbRoundId: state.db_round_id,
            roundId: state.round_id,
            stepId: state.step_id,
            stepName: state.step_name
        });
        
        // Extract state values
        const currentStep = state.step_name || 'welcome';
        const roundId = state.round_id; // Logical round (0, 1, 2, 3, 4, 5)
        const stepId = state.step_id; // Step within round (1-5)
        const labId = state.lab_id;
        const dbRoundId = state.db_round_id; // Database primary key for querying data
        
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
                title: getStageTitle(currentStep, roundId)
            };
        } else if (state.status === 'paused') {
            timerState = {
                status: 'paused',
                remaining: state.actual_duration_seconds || 0,
                endEpochMs: null,
                title: getStageTitle(currentStep, roundId)
            };
        }
        
        // ✅ CENTRAL DB ROUND ID MANAGEMENT
        // Calculate all dbRoundId values that stages might need
        let step1DbRoundId = null;
        let step3DbRoundId = null;
        let step4DbRoundId = null;
        
        if (stepId === 1) {
            // We're in Step1, use current dbRoundId
            step1DbRoundId = dbRoundId;
        } else if (roundId > 0) {
            // We're past Step1, look up the Step1 dbRoundId for this logical round
            step1DbRoundId = await findDataRoundIdNew(roundId);
        }
        
        // Look up Step3 dbRoundId if we're at or past Step3
        if (stepId >= 3 && roundId > 0) {
            step3DbRoundId = await findStep3RoundId(roundId);
        }
        // Look up Step4 dbRoundId if we're at or past Step4
        if (stepId >= 4 && roundId > 0) {
            step4DbRoundId = await findStep4RoundId(roundId);
        }
        
        console.log('📺 [VIEWER-STATE] Centralized dbRoundId management:', {
            currentStep,
            roundId,
            stepId,
            dbRoundId,
            step1DbRoundId,
            step3DbRoundId,
            step4DbRoundId
        });
        
        // Build comprehensive response with flat structure
        const response = {
            success: true,
            data: {
                // App-level state
                currentStep,
                stageClass: getStageClass(currentStep),
                roundId, // Logical round (0, 1, 2, 3, 4, 5)
                stepId, // Step within round (1-5)
                
                // ✅ Centrally managed database IDs
                dbRoundId, // Current step's database ID
                step1DbRoundId, // Step1's database ID for this round (for participants, news, event cards)
                step3DbRoundId, // Step3's database ID for this round (for suggestions) - null if not reached yet
                step4DbRoundId, // Step4's database ID (voting)
                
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
                votingResults: {}, // { proposalId: { votesFor, votesAgainst, votesAbstain, totalVoters, approved } }
                scores: [],
                results: null,
                news: null
            }
        };
        
        // Load data based on current step
        // ✅ Use centrally managed dbRoundId values
        if (currentStep === 'step1intro' || currentStep === 'step1') {
            const step1Data = await loadStep1Data(roundId, step1DbRoundId);
            if (step1Data) {
                response.data.story = step1Data.story;
                response.data.eventCard = step1Data.eventCard;
                response.data.reporters = step1Data.reporters;
                response.data.publics = step1Data.publics;
            }
            response.data.news = await loadNewsData(step1DbRoundId);
        } else if (currentStep === 'step2internal' || currentStep === 'step2') {
            const step2Data = await loadStep2Data(roundId, step1DbRoundId);
            if (step2Data) {
                response.data.story = step2Data.story;
                response.data.eventCard = step2Data.eventCard;
                response.data.reporters = step2Data.reporters;
            }
            // For step2, use step1DbRoundId (where reporters and news are saved)
            response.data.news = await loadNewsData(step1DbRoundId);
        } else if (currentStep === 'step3intergroups' || currentStep === 'step3') {
            const step3Data = await loadStep3Data(roundId, step1DbRoundId);
            if (step3Data) {
                response.data.story = step3Data.story;
                response.data.eventCard = step3Data.eventCard;
                response.data.proposals = step3Data.proposals;
                response.data.reporters = step3Data.reporters;
                response.data.terrorMode = step3Data.terrorMode;
            }
            // For step3, use step1DbRoundId for news
            response.data.news = await loadNewsData(step1DbRoundId);
        } else if (currentStep === 'step4voting' || currentStep === 'step4') {
            // For Step4:
            // - Suggestions are saved in Step3 (use step3DbRoundId)
            // - Voting results are saved to the current round (use dbRoundId)
            const step4Data = await loadStep4Data(roundId, step3DbRoundId, dbRoundId);
            if (step4Data) {
                response.data.suggestions = step4Data.suggestions;
                response.data.votingResults = step4Data.votingResults;
            }
        } else if (currentStep === 'step5result' || currentStep === 'step5') {
            const step5Data = await loadStep5Data(roundId, step1DbRoundId, step4DbRoundId, dbRoundId);
            if (step5Data) {
                response.data.scores = step5Data.scores;
                response.data.results = step5Data.results;
                response.data.reporters = step5Data.reporters;
                response.data.cards = step5Data.cards;
                response.data.approvedProposals = step5Data.approvedProposals;
                response.data.roundCards = step5Data.roundCards;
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

// Find the Step1 database round_id for a given logical roundId
// Setup data (participants, event card) is stored in Step1 (stepId=1)
async function findDataRoundIdNew(roundId) {
    try {
        const query = `
            SELECT id 
            FROM rounds 
            WHERE round_id = ? AND step_id = 1
            ORDER BY created_at DESC 
            LIMIT 1
        `;
        
        const row = await baseModel.db.get(query, [roundId]);
        
        if (row) {
            console.log('📺 [findDataRoundIdNew] Found Step1 dbRoundId:', row.id, 'for roundId:', roundId);
            return row.id;
        }
        
        console.warn('⚠️ [findDataRoundIdNew] No Step1 found for roundId:', roundId);
        return null;
    } catch (error) {
        console.error('❌ [findDataRoundIdNew] Error:', error);
        return null;
    }
}

async function findStep3RoundId(roundId) {
    try {
        // Query to find Step3 (stepId=3) for the given roundId
        console.log('📺 [findStep3RoundId] Searching for Step3 with roundId:', roundId);
        
        const query = `
            SELECT id, round_id, step_id, step_name, created_at
            FROM rounds 
            WHERE round_id = ? AND step_id = 3
            ORDER BY created_at DESC 
            LIMIT 1
        `;
        
        const row = await baseModel.db.get(query, [roundId]);
        
        if (row) {
            console.log('✅ [findStep3RoundId] Found Step3:', row);
            return row.id;
        }
        
        console.warn('⚠️ [findStep3RoundId] No Step3 found for roundId:', roundId);
        
        return null;
    } catch (error) {
        console.error('❌ [findStep3RoundId] Error:', error);
        return null;
    }
}

async function findStep4RoundId(roundId) {
    try {
        console.log('📺 [findStep4RoundId] Searching for Step4 with roundId:', roundId);
        const query = `
            SELECT id, round_id, step_id, step_name, created_at
            FROM rounds 
            WHERE round_id = ? AND step_id = 4
            ORDER BY created_at DESC 
            LIMIT 1
        `;
        const row = await baseModel.db.get(query, [roundId]);
        if (row) {
            console.log('✅ [findStep4RoundId] Found Step4:', row);
            return row.id;
        }
        console.warn('⚠️ [findStep4RoundId] No Step4 found for roundId:', roundId);
        return null;
    } catch (error) {
        console.error('❌ [findStep4RoundId] Error:', error);
        return null;
    }
}

async function loadStep1Data(roundId, dbRoundId) {
    try {
        console.log('📺 [loadStep1Data] Called with roundId:', roundId, 'dbRoundId:', dbRoundId);
        
        // Load story (using dbRoundId for database queries - that's where stories are saved)
        const story = await storyModel.getStory(dbRoundId, 'step2intro');
        console.log('📺 [loadStep1Data] Story result:', story ? `Found (${story.story_text?.length || 0} chars)` : 'Not found');
        
        // Load selected event card from round_events table
        const eventCard = await baseModel.db.get(`
            SELECT ec.* FROM event_cards ec
            JOIN round_events re ON ec.id = re.event_card_id
            WHERE re.round_id = ?
            LIMIT 1
        `, [dbRoundId]);
        console.log('📺 [loadStep1Data] Event card:', eventCard ? 'Found' : 'Not found');
        
        // Load reporters and publics
        const reporters = await participantModel.getReporters(dbRoundId);
        const publics = await participantModel.getPublics(dbRoundId);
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

async function loadStep2Data(roundId, dbRoundId) {
    try {
        console.log('📺 [loadStep2Data] Called with roundId:', roundId, 'dbRoundId:', dbRoundId);
        
        // Load story (using dbRoundId from Step1 - that's where stories are saved)
        const story = await storyModel.getStory(dbRoundId, 'step2intro');
        console.log('📺 [loadStep2Data] Story result:', story ? `Found (${story.story_text?.length || 0} chars)` : 'Not found');
        
        // Load selected event card from round_events table (using dbRoundId from Step1)
        const eventCard = await baseModel.db.get(`
            SELECT ec.* FROM event_cards ec
            JOIN round_events re ON ec.id = re.event_card_id
            WHERE re.round_id = ?
            LIMIT 1
        `, [dbRoundId]);
        console.log('📺 [loadStep2Data] Event card:', eventCard ? 'Found' : 'Not found');
        
        // Load reporters (using dbRoundId from Step1)
        const reporters = await participantModel.getReporters(dbRoundId);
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

async function loadStep3Data(roundId, dbRoundId) {
    try {
        console.log('📺 [loadStep3Data] Called with roundId:', roundId, 'dbRoundId:', dbRoundId);
        
        // Load story (using dbRoundId from Step1 - same as Step2)
        const story = await storyModel.getStory(dbRoundId, 'step2intro');
        console.log('📺 [loadStep3Data] Story result:', story ? `Found (${story.story_text?.length || 0} chars)` : 'Not found');
        
        // Load selected event card from round_events table (using dbRoundId from Step1)
        const eventCard = await baseModel.db.get(`
            SELECT ec.* FROM event_cards ec
            JOIN round_events re ON ec.id = re.event_card_id
            WHERE re.round_id = ?
            LIMIT 1
        `, [dbRoundId]);
        console.log('📺 [loadStep3Data] Event card:', eventCard ? 'Found' : 'Not found');
        
        // Check for terror mode (666 event) - use dbRoundId from Step1
        const terrorEvent = await eventActionModel.getEventActions(dbRoundId);
        const isTerrorMode = terrorEvent && terrorEvent.some(e => e.event_type === 'terror' || e.proposal_id === 666);
        console.log('📺 [loadStep3Data] Terror mode:', isTerrorMode);
        
        // Load proposals (using dbRoundId from Step1)
        const proposals = await proposalModel.getProposalsByRound(dbRoundId);
        
        // Load reporters (using dbRoundId from Step1)
        const reporters = await participantModel.getReporters(dbRoundId);
        
        const result = {
            story: story ? story.story_text : null,
            eventCard: eventCard || null,
            proposals: proposals || [],
            reporters: reporters || [],
            terrorMode: isTerrorMode
        };
        console.log('📺 [loadStep3Data] Returning:', result);
        
        return result;
    } catch (error) {
        console.error('Error loading Step3 data:', error);
        return null;
    }
}

async function loadStep4Data(roundId, suggestionsRoundId, votingRoundId) {
    try {
        console.log('📺 [loadStep4Data] Called with roundId:', roundId, 'suggestionsRoundId:', suggestionsRoundId, 'votingRoundId:', votingRoundId);
        
        // Load suggestions from Step3's round_id
        const suggestions = await suggestionModel.getSuggestions(suggestionsRoundId);
        console.log('📺 [loadStep4Data] Suggestions:', suggestions?.length || 0, 'items from roundId:', suggestionsRoundId);
        
        // Load voting results from current round (Step4's dbRoundId)
        const votingResultsArray = await voteModel.getVotingResults(votingRoundId);
        console.log('📺 [loadStep4Data] Voting results:', votingResultsArray?.length || 0, 'items from roundId:', votingRoundId);
        
        // Convert voting results array to object keyed by proposal_id for easy lookup
        const votingResults = {};
        if (votingResultsArray && votingResultsArray.length > 0) {
            votingResultsArray.forEach(vote => {
                votingResults[vote.proposal_id] = {
                    votesFor: vote.votes_for,
                    votesAgainst: vote.votes_against,
                    votesAbstain: vote.votes_abstain,
                    totalVoters: vote.total_voters,
                    approved: vote.approved === 1
                };
            });
        }
        
        const result = {
            suggestions: suggestions || [],
            votingResults: votingResults
        };
        console.log('📺 [loadStep4Data] Returning:', result.suggestions.length, 'suggestions,', Object.keys(result.votingResults).length, 'voting results');
        
        return result;
    } catch (error) {
        console.error('❌ [loadStep4Data] Error:', error);
        return null;
    }
}

async function loadStep5Data(roundId, step1DbRoundId, step4DbRoundId, dbRoundId) {
    try {
        console.log('📺 [loadStep5Data] Called:', { roundId, step1DbRoundId, step4DbRoundId, dbRoundId });
        
        // Load round cards (event and impact cards) using Card model union query
        const cards = await cardModel.getRoundCards(step1DbRoundId || dbRoundId);
        console.log('📺 [loadStep5Data] Found cards:', cards.length);
        
        // Load approved proposals for this round
        const approvedProposalsQuery = `
            SELECT 
                rvr.proposal_id,
                p.text,
                p.short,
                p.score_sustainability,
                p.score_justice,
                p.score_innovation,
                rvr.votes_for,
                rvr.votes_against,
                rvr.votes_abstain,
                rvr.total_voters,
                rvr.approved
            FROM round_voting_results rvr
            JOIN proposals p ON rvr.proposal_id = p.id
            WHERE rvr.round_id = ? AND rvr.approved = 1
            ORDER BY rvr.votes_for DESC
        `;
        
        const approvedProposals = await baseModel.db.all(approvedProposalsQuery, [step4DbRoundId || dbRoundId]);
        console.log('📺 [loadStep5Data] Found approved proposals:', approvedProposals.length);
        
        // Load final scores for this round
        const scoresQuery = `
            SELECT 
                group_name,
                final_score
            FROM round_final_scores
            WHERE round_id = ?
            ORDER BY final_score DESC
        `;
        
        const scores = await baseModel.db.all(scoresQuery, [dbRoundId]);
        console.log('📺 [loadStep5Data] Found scores:', scores.length);
        
        // Load reporters for this round
        const reportersQuery = `
            SELECT DISTINCT name
            FROM participants
            WHERE round_id = ? AND role = 'reporter'
            ORDER BY name
        `;
        
        const reporters = await baseModel.db.all(reportersQuery, [dbRoundId]);
        console.log('📺 [loadStep5Data] Found reporters:', reporters.length);
        
        return {
            cards: cards,
            approvedProposals: approvedProposals,
            roundCards: cards, // Alias for compatibility
            scores: scores,
            results: {
                groupScores: scores,
                approvedProposals: approvedProposals,
                cards: cards
            },
            reporters: reporters.map(r => r.name)
        };
    } catch (error) {
        console.error('Error loading Step5 data:', error);
        return null;
    }
}

async function loadNewsData(roundId) {
    try {
        console.log('📺 [loadNewsData] Called with roundId:', roundId);
        
        // Use getGroupedByReporterWithIds to include news IDs for edit/delete functionality
        const newsGrouped = await newsModel.getGroupedByReporterWithIds(roundId);
        console.log('📺 [loadNewsData] Grouped news with IDs:', newsGrouped);
        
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
function getStageTitle(stepName, roundId) {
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
    if (roundId > 0 && ['step1intro', 'step1', 'step2internal', 'step2', 'step3intergroups', 'step3', 'step4voting', 'step4', 'step5result', 'step5'].includes(stepName)) {
        const roundLabels = ['', 'دور اول', 'دور دوم', 'دور سوم', 'دور چهارم'];
        const roundLabel = roundLabels[roundId] || `دور ${roundId}`;
        return `${roundLabel} - ${baseTitle}`;
    }
    
    return baseTitle;
}

module.exports = router;

