// Control Panel Application
import Timer from "./timer.js";
import NewsModule from "./news-module.js";
import WelcomeStage from "./stages/WelcomeStage.js";
import IntroductionStage from "./stages/IntroductionStage.js";
import Step1Intro from "./stages/Step1Intro.js";
import Step2Internal from "./stages/Step2Internal.js";
import Step3InterGroups from "./stages/Step3InterGroups.js";
import Step4Voting from "./stages/Step4Voting.js";
import Step5Result from "./stages/Step5Result.js";
import FinalResultStage from "./stages/FinalResultStage.js";
import { getApplicationState, updateApplicationState } from "./api.js";

class ControlPanelApp {
    constructor() {
        this.timer = null;
        this.currentStage = null;
        
        // ✅ Centrally managed state from backend
        this.roundId = 0; // Logical round (0=welcome/intro, 1-4=game rounds, 5=final)
        this.stepId = 1; // Step within round (1-5)
        this.dbRoundId = null; // Current step's database primary key
        this.step1DbRoundId = null; // Step1's database ID (for participants, news, event cards)
        this.step3DbRoundId = null; // Step3's database ID (for suggestions)
        this.labId = null;
        
        this.lastPersistedState = null;
        this.isInitialized = false;
        this.isRestoring = false;
        this.isAuthenticated = false;
        this.isReviewMode = false;
        
        this.initAuth();
    }
    
    async initAuth() {
        const loginContainer = document.getElementById('login-container');
        const controlPanelContainer = document.getElementById('control-panel-container');
        const loginForm = document.getElementById('login-form');
        const logoutBtn = document.getElementById('logout-btn');
        const errorMessage = document.getElementById('error-message');
        
        // Check if already authenticated
        const verified = await this.verifyAuth();
        if (verified) 
            this.showControlPanel();
        
        // Handle login
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            
            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ username, password })
                });
                
                const result = await response.json();
                
                if (result.success) {
                    this.showControlPanel();
                } else {
                    errorMessage.classList.add('show');
                    setTimeout(() => errorMessage.classList.remove('show'), 3000);
                }
            } catch (error) {
                console.error('Login error:', error);
                errorMessage.classList.add('show');
                setTimeout(() => errorMessage.classList.remove('show'), 3000);
            }
        });
        
        // Handle logout
        logoutBtn.addEventListener('click', async () => {
            try {
                await fetch('/api/auth/logout', { method: 'POST' });
                this.hideControlPanel();
            } catch (error) {
                console.error('Logout error:', error);
            }
        });
    }
    
    async verifyAuth() {
        try {
            const response = await fetch('/api/auth/verify');
            const result = await response.json();
            return result.success && result.data.valid;
        } catch (error) {
            return false;
        }
    }
    
    showControlPanel() {
        document.getElementById('login-container').classList.add('hidden');
        document.body.classList.add('authenticated');
        this.isAuthenticated = true;
        this.initialize().catch(console.error);
    }
    
    hideControlPanel() {
        document.getElementById('login-container').classList.remove('hidden');
        document.body.classList.remove('authenticated');
        this.isAuthenticated = false;
    }
    
    async initialize() {
        console.log("Control Panel App initialized");
        
        // Initialize timer module
        this.timer = new Timer();
        
        // Initialize news module (needed for Step2Internal and later stages)
        this.newsModule = new NewsModule();
        
        // Set up event handlers for state changes
        this.timer.onPause = () => {
            this.updateTimerStatusClass();
            this.persistState(true);
        };
        this.timer.onResume = () => {
            this.updateTimerStatusClass();
            this.persistState(true);
        };
        this.timer.onFinish = () => {
            this.updateTimerStatusClass();
            this.persistState(true);
        };
        
        // Check database for state
        console.log("=== Initialization: Checking database for state ===");
        const result = await getApplicationState();
        console.log("Database result:", result);
        
        if (result.success && result.data) {
            console.log("Database has state, showing welcome with review option");
            console.log("Creating WelcomeStage with showReviewButton: true");
            // Show welcome stage with both buttons available
            await this.gotoStage(new WelcomeStage({ autoStart: false, showReviewButton: true }));
            // Don't persist state yet - let user choose between new or review
        } else {
            console.log("Database is empty, starting fresh from welcome");
            console.log("Creating WelcomeStage with showReviewButton: false");
            await this.gotoStage(new WelcomeStage({ autoStart: false, showReviewButton: false }));
            // Persist WelcomeStage to database so viewer syncs
            await this.persistState(true);
        }
        
        this.isInitialized = true;
    }
    
    // Helper method to get the database round ID for API queries
    getDatabaseRoundId() {
        return this.dbRoundId;
    }
    
    getStageClassFromStepName(stepName) {
        // Map database step names to stage class names
        // Step names are saved as: stageClass.toLowerCase().replace('stage', '')
        switch (stepName) {
            case 'welcome':
                return 'WelcomeStage';
            case 'intro':
            case 'introduction':
                return 'IntroductionStage';
            case 'step1':
            case 'step1intro':
                return 'Step1Intro';
            case 'step2':
            case 'step2internal':
                return 'Step2Internal';
            case 'step3':
            case 'step3intergroups':
                return 'Step3InterGroups';
            case 'voting':
            case 'step4voting':
                return 'Step4Voting';
            case 'result':
            case 'step5result':
                return 'Step5Result';
            case 'final':
            case 'finalresult':
                return 'FinalResultStage';
            default:
                console.warn('Unknown step name:', stepName, '- defaulting to WelcomeStage');
                return 'WelcomeStage';
        }
    }
    
    async gotoStage(stage, options = {}) {
        const { skipTimerInit = false } = options;
        console.log("gotoStage called:", stage.constructor.name, "isInitialized:", this.isInitialized);
        
        // Clean up old stage (stop polling, etc.)
        if (this.currentStage && typeof this.currentStage.onDestroy === 'function') {
            console.log("🧹 Cleaning up old stage:", this.currentStage.constructor.name);
            this.currentStage.onDestroy();
        }
        
        this.currentStage = stage;
        stage.setApp(this);
        
        // Toggle news visibility (robust: body class + inline style + hidden class)
        const newsFooter = document.getElementById("news-footer");
        const showNews = stage.shouldShowNews();
        if (showNews === false) {
            if (newsFooter) {
                newsFooter.style.display = "none";
                newsFooter.classList.add("hidden");
            }
            document.body.classList.add("hide-news");
            // Pause all news activities to save resources
            if (this.newsModule) {
                this.newsModule.pauseAll();
            }
        } else {
            if (newsFooter) {
                newsFooter.style.display = "";
                newsFooter.classList.remove("hidden");
            }
            document.body.classList.remove("hide-news");
            // Resume news activities
            if (this.newsModule && this.newsModule.newsItems && Object.keys(this.newsModule.newsItems).length > 0) {
                this.newsModule.resumeAll();
            }
        }
        
        // Render
        this.timer.setContentModule(stage);
        this.timer.render(stage.getTitle());
        
        let savedDuringAutoStart = false;
        
        // Timer behavior
        if (!skipTimerInit) {
            this.timer.stopTimer();
            if (stage.getDurationMinutes && stage.getDurationMinutes() > 0) {
                const durationSec = stage.getDurationMinutes();
                this.timer.setTitle(stage.getTitle());
                this.timer.setTime(durationSec);
                if (stage.shouldAutoStart && stage.shouldAutoStart()) {
                    console.log("Auto-starting timer and saving state...");
                    this.timer.startTimer(durationSec, stage.getTitle());
                    await this.persistState(true);  // This now updates roundId/stepId/dbRoundId directly from server response
                    savedDuringAutoStart = true;
                    console.log("State save completed");
                }
            } else {
                this.timer.setTitle(stage.getTitle());
            }
        }
        
        // Toggle timer button visibility
        const btn = document.getElementById("timer-control-btn");
        if (btn) {
            if (this.isReviewMode) {
                // In review mode, hide timer button and show next step button
                btn.style.display = "none";
                this.showReviewControls();
            } else {
                btn.style.display = stage.shouldShowTimerButton() ? "" : "none";
            }
        }
        
        // Update timer display status class
        this.updateTimerStatusClass();
        
        // Hide timer container for FinalResultStage
        const timerContainer = document.querySelector('.timer-container');
        if (timerContainer) {
            if (stage.constructor.name === 'FinalResultStage') {
                timerContainer.style.display = 'none';
            } else {
                timerContainer.style.display = 'flex';
            }
        }
        
        // Persist state on stage change (this updates roundId/stepId/dbRoundId from server response)
        if (!savedDuringAutoStart) {
            await this.persistState();
        }
    }
    
    updateTimerStatusClass() {
        const timerDisplay = document.getElementById('timer-display');
        if (timerDisplay) {
            // Remove all status classes
            timerDisplay.classList.remove('running', 'paused', 'stopped');
            
            // Add appropriate class based on timer state
            if (this.timer.isRunning) {
                timerDisplay.classList.add('running');
            } else if (this.timer.isPaused) {
                timerDisplay.classList.add('paused');
            } else {
                timerDisplay.classList.add('stopped');
            }
        }
    }
    
    async onStageComplete(stage) {
        console.log("⏭️ onStageComplete called for stage:", stage.constructor.name, "current roundId:", this.roundId, "stepId:", this.stepId);
        
        // Controller DOES NOT calculate roundId/stepId
        // It only sets the next stage, and backend (state.js) calculates roundId/stepId
        
        if (stage instanceof IntroductionStage) {
            console.log("🔄 Starting first round - moving to Step1");
            await this.gotoStage(new Step1Intro());
            return;
        }
        
        if (stage instanceof Step3InterGroups) {
            console.log("🗳️ Moving to voting stage");
            await this.gotoStage(new Step4Voting());
            return;
        }
        
        if (stage instanceof Step4Voting) {
            console.log("📊 Moving to result stage for round:", this.roundId);
            await this.gotoStage(new Step5Result());
            return;
        }
        
        if (stage instanceof Step5Result) {
            if (this.roundId < 4) {
                console.log("🔄 Moving to next round - backend will increment roundId");
                await this.gotoStage(new Step1Intro());
            } else {
                console.log("🏁 Moving to final result");
                await this.gotoStage(new FinalResultStage());
            }
            return;
        }
        
        if (stage instanceof Step2Internal) {
            console.log("🔄 Moving from Step2 to Step3");
            await this.gotoStage(new Step3InterGroups());
            return;
        }
        
        if (stage instanceof WelcomeStage) {
            console.log("🔄 Moving from Welcome to Introduction");
            await this.gotoStage(new IntroductionStage());
            return;
        }
    }
    
    async persistState(force = false) {
        try {
            console.log("persistState called with force:", force, "isRestoring:", this.isRestoring, "isReviewMode:", this.isReviewMode);
            
            if (this.isRestoring && !force) {
                console.log("Skipping persistence during restoration");
                return;
            }
            
            if (this.isReviewMode) {
                console.log("Skipping persistence in review mode");
                return;
            }
            
            const currentState = {
                stageClass: this.currentStage ? this.currentStage.constructor.name : null,
                stageOptions: this.currentStage ? {
                    durationMinutes: this.currentStage.getDurationMinutes(),
                    title: this.currentStage.title,
                    showNews: this.currentStage.shouldShowNews(),
                    autoStart: this.currentStage.shouldAutoStart(),
                    showTimerButton: this.currentStage.shouldShowTimerButton(),
                } : null,
                timerEndEpochMs: this.timer.endEpochMs,
                isTimerRunning: this.timer.isRunning,
                isTimerPaused: this.timer.isPaused,
                timeRemaining: this.timer.timeRemaining,
            };
            
            console.log("Current state to save:", currentState);
            
            const stateKey = JSON.stringify(currentState);
            if (!force && this.lastPersistedState === stateKey) {
                console.log("Skipping save - no meaningful change");
                return;
            }
            
            this.lastPersistedState = stateKey;
            
            const result = await updateApplicationState(currentState);
            if (!result.success) {
                console.warn("Failed to persist state:", result.error);
            } else {
                console.log("State persisted to database");
                // ✅ CRITICAL: Update ALL state values from server response (single source of truth)
                if (result.data) {
                    if (result.data.id) {
                        this.dbRoundId = result.data.id;
                    }
                    if (result.data.roundId !== undefined) {
                        this.roundId = result.data.roundId;
                    }
                    if (result.data.stepId !== undefined) {
                        this.stepId = result.data.stepId;
                    }
                    if (result.data.step1DbRoundId !== undefined) {
                        this.step1DbRoundId = result.data.step1DbRoundId;
                    }
                    if (result.data.step3DbRoundId !== undefined) {
                        this.step3DbRoundId = result.data.step3DbRoundId;
                    }
                    if (result.data.step4DbRoundId !== undefined) {
                        this.step4DbRoundId = result.data.step4DbRoundId;
                    }
                    if (result.data.labId !== undefined) {
                        this.labId = result.data.labId;
                    }
                    console.log("✅ State saved & synced from server:", {
                        roundId: this.roundId,
                        stepId: this.stepId,
                        dbRoundId: this.dbRoundId,
                        step1DbRoundId: this.step1DbRoundId,
                        step3DbRoundId: this.step3DbRoundId
                    });
                }
            }
        } catch (e) {
            console.warn("Persist failed", e);
        }
    }
    
    async restoreState(apiResult = null) {
        try {
            console.log("=== restoreState called (full restore) ===");
            this.isRestoring = true;
            
            const result = apiResult || await getApplicationState();
            console.log("API result for restoreState:", result);
            let state = null;
            
            if (result.success && result.data) {
                console.log("Converting API data to frontend state...");
                const roundsData = result.data;
                console.log("🔍 [DEBUG] Raw database data:", {
                    currentStep: roundsData.currentStep,
                    roundId: roundsData.roundId,
                    stepId: roundsData.stepId,
                    status: roundsData.status,
                    durationMinutes: roundsData.durationMinutes
                });
                
                // Calculate timeRemaining correctly based on timer status
                let timeRemaining = 0;
                const isPaused = roundsData.status === 'paused';
                const isRunning = roundsData.status === 'active';
                
                if (isPaused && roundsData.actualDurationSeconds) {
                    // When paused, actualDurationSeconds IS the remaining time (saved at pause)
                    timeRemaining = roundsData.actualDurationSeconds;
                    console.log("Paused timer: using saved remaining time:", timeRemaining);
                } else if (isRunning && roundsData.startedAt && roundsData.actualDurationSeconds) {
                    // Running: calculate from current time
                    const endTime = new Date(roundsData.startedAt).getTime() + (roundsData.actualDurationSeconds * 1000);
                    timeRemaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
                    console.log("Running timer: calculated remaining time:", timeRemaining);
                } else if (roundsData.durationMinutes) {
                    timeRemaining = roundsData.durationMinutes * 60;
                    console.log("Not started: using duration minutes:", timeRemaining);
                }
                
                state = {
                    stageClass: this.getStageClassFromStepName(roundsData.currentStep),
                    stageOptions: {
                        durationMinutes: roundsData.durationMinutes
                    },
                    timerEndEpochMs: (isRunning && roundsData.startedAt) ? new Date(roundsData.startedAt).getTime() + (roundsData.actualDurationSeconds * 1000) : null,
                    isTimerRunning: isRunning,
                    isTimerPaused: isPaused,
                    timeRemaining: timeRemaining
                };
                console.log("Converted state:", state);
            } else {
                console.log("No API data found, starting fresh");
                return false;
            }
            
            if (!state) return false;
            
            // ✅ Get authoritative values from server (single source of truth)
            this.roundId = result.data?.roundId ?? 0; // Logical round (0, 1, 2, 3, 4, 5)
            this.stepId = result.data?.stepId ?? 1; // Step within round (1-5)
            this.dbRoundId = result.data?.dbRoundId || null; // Current step's database primary key
            this.step1DbRoundId = result.data?.step1DbRoundId || null; // Step1's database ID
            this.step3DbRoundId = result.data?.step3DbRoundId || null; // Step3's database ID
            this.labId = result.data?.labId || null;
            
            console.log("🔍 [CONTROLLER] State restored from SERVER:", {
                stageClass: state.stageClass,
                roundId: this.roundId,
                stepId: this.stepId,
                dbRoundId: this.dbRoundId,
                step1DbRoundId: this.step1DbRoundId,
                step3DbRoundId: this.step3DbRoundId,
                labId: this.labId,
                stageOptions: state.stageOptions
            });
            
            let stage = null;
            switch (state.stageClass) {
                case "WelcomeStage":
                    stage = new WelcomeStage(state.stageOptions || {});
                    break;
                case "IntroductionStage":
                    stage = new IntroductionStage(state.stageOptions || {});
                    break;
                case "Step1Intro":
                    console.log("🎯 Creating Step1Intro");
                    stage = new Step1Intro();
                    break;
                case "Step2Internal":
                    stage = new Step2Internal();
                    break;
                case "Step3InterGroups":
                    stage = new Step3InterGroups();
                    break;
                case "Step4Voting":
                    stage = new Step4Voting();
                    break;
                case "Step5Result":
                    stage = new Step5Result();
                    break;
                case "FinalResultStage":
                    stage = new FinalResultStage(state.stageOptions || {});
                    break;
                default:
                    return false;
            }
            
            this.gotoStage(stage, { skipTimerInit: true });
            
            console.log("Restoring timer state:", {
                isTimerRunning: state.isTimerRunning,
                isTimerPaused: state.isTimerPaused,
                timerEndEpochMs: state.timerEndEpochMs,
                timeRemaining: state.timeRemaining
            });
            
            if (state.isTimerRunning && state.timerEndEpochMs) {
                console.log("Starting timer with end epoch:", state.timerEndEpochMs);
                this.timer.startWithEndEpoch(state.timerEndEpochMs, stage.getTitle());
            } else if (state.isTimerPaused && typeof state.timeRemaining === "number") {
                console.log("Setting paused timer with remaining time:", state.timeRemaining);
                this.timer.setTime(state.timeRemaining);
                this.timer.isRunning = false;
                this.timer.isPaused = true;
                this.timer.buttonState = "resume";
                this.timer.updateButton();
                this.timer.updateDisplay();
                this.timer.showPausedOverlay(); // Show paused overlay on restore
            } else if (!state.isTimerRunning && !state.isTimerPaused && typeof state.timeRemaining === "number") {
                // Timer not started yet
                console.log("Setting stopped timer with duration:", state.timeRemaining);
                this.timer.setTime(state.timeRemaining);
                this.timer.updateDisplay();
            }
            
            // Update timer status class after restoration
            this.updateTimerStatusClass();
            
            this.isRestoring = false;
            return true;
        } catch (e) {
            console.warn("Restore failed", e);
            this.isRestoring = false;
            return false;
        }
    }
    
    async enterReviewMode() {
        console.log("🔍 Entering review mode...");
        this.isReviewMode = true;
        
        // Check if there's existing data to review
        const result = await getApplicationState();
        if (result.success && result.data) {
            console.log("Found existing data, entering review mode");
            const restored = await this.restoreState(result);
            if (restored) {
                console.log("Review mode: State restored successfully from database");
                // In review mode, we don't auto-start timers or persist new state
                this.timer.stopTimer();
                this.updateTimerStatusClass();
            } else {
                console.log("Failed to restore state for review");
                await this.gotoStage(new WelcomeStage({ autoStart: false, showReviewButton: true }));
            }
        } else {
            console.log("No existing data found for review");
            // Show a message that there's no data to review
            await this.gotoStage(new WelcomeStage({ autoStart: false, showReviewButton: false }));
            // You could show a toast or alert here
            alert("هیچ داده‌ای برای مرور یافت نشد. لطفاً ابتدا یک جلسه جدید شروع کنید.");
        }
    }
    
    showReviewControls() {
        // Add review controls to the timer container
        const timerContainer = document.querySelector('.timer-container');
        if (timerContainer && !document.getElementById('review-controls')) {
            const reviewControls = document.createElement('div');
            reviewControls.id = 'review-controls';
            reviewControls.style.cssText = `
                display: flex;
                align-items: center;
                gap: 1rem;
                margin-left: 1rem;
            `;
            
            const nextStepBtn = document.createElement('button');
            nextStepBtn.className = 'btn';
            nextStepBtn.innerHTML = `
                <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z"/>
                </svg>
                <span class="btn-text">مرحله بعد</span>
            `;
            nextStepBtn.addEventListener('click', () => {
                this.nextReviewStep();
            });
            
            const exitReviewBtn = document.createElement('button');
            exitReviewBtn.className = 'btn';
            exitReviewBtn.style.background = 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)';
            exitReviewBtn.innerHTML = `
                <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                </svg>
                <span class="btn-text">خروج از مرور</span>
            `;
            exitReviewBtn.addEventListener('click', () => {
                this.exitReviewMode();
            });
            
            reviewControls.appendChild(nextStepBtn);
            reviewControls.appendChild(exitReviewBtn);
            timerContainer.appendChild(reviewControls);
        }
    }
    
    async nextReviewStep() {
        console.log("🔄 Moving to next step in review mode");
        // Get the next stage based on current stage
        if (this.currentStage) {
            await this.onStageComplete(this.currentStage);
        }
    }
    
    async exitReviewMode() {
        console.log("🚪 Exiting review mode");
        this.isReviewMode = false;
        
        // Remove review controls
        const reviewControls = document.getElementById('review-controls');
        if (reviewControls) {
            reviewControls.remove();
        }
        
        // Go back to welcome stage
        await this.gotoStage(new WelcomeStage({ autoStart: false, showReviewButton: true }));
    }
}

// Initialize app when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
    window.controlApp = new ControlPanelApp();
    console.log("Control Panel App ready!");
});

export default ControlPanelApp;

