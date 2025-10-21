// Control Panel Application
import Timer from "./timer.js";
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
        this.roundIndex = 0;
        this.currentRoundId = 1;
        this.labId = null;
        this.lastPersistedState = null;
        this.isInitialized = false;
        this.isRestoring = false;
        this.isAuthenticated = false;
        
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
        
        // Initialize news module
        this.newsModule = null; // Control panel doesn't need news module initially
        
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
            console.log("Database has state, restoring...");
            const restored = await this.restoreState(result);
            if (restored) {
                console.log("State restored successfully from database");
            } else {
                console.log("Failed to restore state, starting fresh");
                this.gotoStage(new WelcomeStage({ autoStart: false }));
            }
        } else {
            console.log("Database is empty, starting fresh from welcome");
            this.gotoStage(new WelcomeStage({ autoStart: false }));
        }
        
        this.isInitialized = true;
    }
    
    getStageClassFromStepName(stepName) {
        switch (stepName) {
            case 'welcome':
                return 'WelcomeStage';
            case 'intro':
            case 'introduction':
                return 'IntroductionStage';
            case 'step1':
                return 'Step1Intro';
            case 'step2':
                return 'Step2Internal';
            case 'step3':
                return 'Step3InterGroups';
            case 'voting':
                return 'Step4Voting';
            case 'result':
                return 'Step5Result';
            case 'final':
                return 'FinalResultStage';
            default:
                return 'WelcomeStage';
        }
    }
    
    async gotoStage(stage, options = {}) {
        const { skipTimerInit = false } = options;
        console.log("gotoStage called:", stage.constructor.name, "isInitialized:", this.isInitialized);
        
        this.currentStage = stage;
        stage.setApp(this);
        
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
                    await this.persistState(true);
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
            btn.style.display = stage.shouldShowTimerButton() ? "" : "none";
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
        
        // Persist state on stage change
        if (!savedDuringAutoStart) {
            this.persistState();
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
    
    onStageComplete(stage) {
        console.log("⏭️ onStageComplete called for stage:", stage.constructor.name, "current roundIndex:", this.roundIndex);
        
        if (stage instanceof IntroductionStage) {
            this.roundIndex = 0;
            this.currentRoundId = this.roundIndex + 1;
            console.log("🔄 Starting round 0, currentRoundId:", this.currentRoundId);
            this.gotoStage(new Step1Intro({ roundIndex: this.roundIndex }));
            return;
        }
        
        if (stage instanceof Step3InterGroups) {
            console.log("🗳️ Moving to voting stage");
            this.gotoStage(new Step4Voting());
            return;
        }
        
        if (stage instanceof Step4Voting) {
            console.log("📊 Moving to result stage for round:", this.roundIndex);
            this.gotoStage(new Step5Result({ roundIndex: this.roundIndex }));
            return;
        }
        
        if (stage instanceof Step5Result) {
            if (this.roundIndex < 2) {
                console.log("🔄 Current roundIndex:", this.roundIndex, "-> incrementing to:", this.roundIndex + 1);
                this.roundIndex++;
                this.currentRoundId = this.roundIndex + 1;
                console.log("✅ New roundIndex:", this.roundIndex, "currentRoundId:", this.currentRoundId);
                this.gotoStage(new Step1Intro({ roundIndex: this.roundIndex }));
            } else {
                console.log("🏁 Moving to final result");
                this.gotoStage(new FinalResultStage());
            }
            return;
        }
        
        if (stage instanceof Step2Internal) {
            console.log("🔄 Moving from Step2 to Step3");
            this.gotoStage(new Step3InterGroups({ roundIndex: this.roundIndex }));
            return;
        }
    }
    
    async persistState(force = false) {
        try {
            console.log("persistState called with force:", force, "isRestoring:", this.isRestoring);
            
            if (this.isRestoring && !force) {
                console.log("Skipping persistence during restoration");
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
                    roundIndex: this.currentStage.roundIndex,
                } : null,
                roundIndex: this.roundIndex,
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
            }
        } catch (e) {
            console.warn("Persist failed", e);
        }
    }
    
    async restoreState(apiResult = null) {
        try {
            console.log("=== restoreState called ===");
            this.isRestoring = true;
            
            const result = apiResult || await getApplicationState();
            console.log("API result for restoreState:", result);
            let state = null;
            
            if (result.success && result.data) {
                console.log("Converting API data to frontend state...");
                const roundsData = result.data;
                state = {
                    stageClass: this.getStageClassFromStepName(roundsData.currentStep),
                    stageOptions: {
                        durationMinutes: roundsData.durationMinutes,
                        roundIndex: roundsData.roundIndex
                    },
                    roundIndex: roundsData.roundIndex,
                    timerEndEpochMs: roundsData.startedAt ? new Date(roundsData.startedAt).getTime() + (roundsData.actualDurationSeconds * 1000) : null,
                    isTimerRunning: roundsData.status === 'active',
                    isTimerPaused: roundsData.status === 'paused',
                    timeRemaining: roundsData.startedAt ? Math.max(0, Math.floor((new Date(roundsData.startedAt).getTime() + (roundsData.actualDurationSeconds * 1000) - Date.now()) / 1000)) : roundsData.actualDurationSeconds
                };
                console.log("Converted state:", state);
            } else {
                console.log("No API data found, starting fresh");
                return false;
            }
            
            if (!state) return false;
            
            this.roundIndex = state.roundIndex ?? 0;
            this.currentRoundId = state.roundId || (this.roundIndex + 1);
            this.labId = result.data?.labId || null;
            
            let stage = null;
            switch (state.stageClass) {
                case "WelcomeStage":
                    stage = new WelcomeStage(state.stageOptions || {});
                    break;
                case "IntroductionStage":
                    stage = new IntroductionStage(state.stageOptions || {});
                    break;
                case "Step1Intro":
                    stage = new Step1Intro(state.stageOptions || {});
                    break;
                case "Step2Internal":
                    stage = new Step2Internal(state.stageOptions || {});
                    break;
                case "Step3InterGroups":
                    stage = new Step3InterGroups(state.stageOptions || {});
                    break;
                case "Step4Voting":
                    stage = new Step4Voting(state.stageOptions || {});
                    break;
                case "Step5Result":
                    stage = new Step5Result(state.stageOptions || {});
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
            }
            
            this.isRestoring = false;
            return true;
        } catch (e) {
            console.warn("Restore failed", e);
            this.isRestoring = false;
            return false;
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
    window.controlApp = new ControlPanelApp();
    console.log("Control Panel App ready!");
});

export default ControlPanelApp;

