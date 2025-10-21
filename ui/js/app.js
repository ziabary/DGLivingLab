// Import modules
import Timer from "./timer.js";
import { stopSiren } from "./siren.js";
import NewsModule from "./news-module.js";
import WelcomeStage from "./stages/WelcomeStage.js";
import IntroductionStage from "./stages/IntroductionStage.js";
import Step1Intro from "./stages/Step1Intro.js";
import Step2Internal from "./stages/Step2Internal.js";
import Step3InterGroups from "./stages/Step3InterGroups.js";
import Step4Voting from "./stages/Step4Voting.js";
import Step5Result from "./stages/Step5Result.js";
import FinalResultStage from "./stages/FinalResultStage.js";
import { getApplicationState, saveApplicationState, updateApplicationState } from "./api.js";

// Main Application with Timer Module (Viewer Mode - Read-Only)
export class App {
    constructor() {
        this.timer = null;
        this.newsModule = null;
        this.currentStage = null;
        this.roundIndex = 0; // 0..2
        this.currentRoundId = 1; // Database round ID (will be set based on roundIndex + 1 or from state)
        this.labId = null; // Lab ID from database
        this.lastPersistedState = null; // Track last persisted state to avoid unnecessary saves
        this.isInitialized = false; // Flag to prevent multiple initialization
        this.isRestoring = false; // Flag to prevent persistence during restoration
        this.allowHashRouting = false; // Flag to prevent hash routing during initialization
        this.isViewerMode = true; // Viewer mode - read-only, no state persistence
        this.pollInterval = null; // State polling interval
        this.initialize().catch(console.error);
    }

    async initialize() {
    console.log("DG-LivingLab App initialized (Viewer Mode)");
        
        // Initialize timer module (read-only in viewer mode)
        this.timer = new Timer();
        // Viewer mode: no persistence, no event handlers
        // Timer state is read from server
        
        // Initialize news module
        this.newsModule = new NewsModule();
        
    // ALWAYS check database first, ignore URL hash completely
    console.log("=== Initialization: Checking database for state ===");
    const result = await getApplicationState();
    console.log("Database result:", result);
    
    if (result.success && result.data) {
      // Database has state - restore it
      console.log("Database has state, restoring...");
      const restored = await this.restoreState(result);
      if (restored) {
        console.log("State restored successfully from database");
      } else {
        console.log("Failed to restore state, starting fresh");
        this.gotoStage(new WelcomeStage({ autoStart: false, showNews: false }));
      }
    } else {
      // Database is empty - start fresh from welcome
      console.log("Database is empty, starting fresh from welcome");
      // Clear any URL hash since we're starting fresh
      if (window.location.hash) {
        console.log("Clearing URL hash:", window.location.hash);
        window.history.replaceState(null, null, window.location.pathname);
      }
      this.gotoStage(new WelcomeStage({ autoStart: false, showNews: false }));
    }
    
    // Handle URL routing for future navigation (after initialization)
    this.handleRouting();
    
    this.isInitialized = true;
    this.allowHashRouting = true; // Enable hash routing after initialization
    
    // Start polling for state updates in viewer mode
    this.startStatePolling();
  }

  getStageClassFromStepName(stepName) {
    // Convert step names from rounds table to stage class names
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

  handleRouting() {
    // Check for URL hash routing
    const handleHashChange = () => {
      // Don't handle hash changes during initialization
      if (!this.allowHashRouting) {
        console.log('Hash routing disabled during initialization');
        return;
      }
      
      const hash = window.location.hash.substring(1); // Remove #
      console.log('Hash changed to:', hash);
      
      switch (hash) {
        case 'final':
        case 'finalresult':
        case 'final-results':
          this.gotoStage(new FinalResultStage());
          break;
        case 'welcome':
          this.gotoStage(new WelcomeStage({ autoStart: false, showNews: false }));
          break;
        case 'intro':
        case 'introduction':
          this.gotoStage(new IntroductionStage());
          break;
        case 'step1':
        case 'step1intro':
          this.gotoStage(new Step1Intro({ roundIndex: 0 }));
          break;
        case 'step2':
        case 'step2internal':
          this.gotoStage(new Step2Internal({ roundIndex: 0 }));
          break;
        case 'step3':
        case 'step3intergroups':
          this.gotoStage(new Step3InterGroups({ roundIndex: 0 }));
          break;
        case 'voting':
        case 'step4':
          this.gotoStage(new Step4Voting({ roundIndex: 0 }));
          break;
        case 'result':
        case 'step5':
        case 'stepresult':
          this.gotoStage(new Step5Result({ roundIndex: 0 }));
          break;
        default:
          // If no hash or unknown hash, don't change current stage
          break;
      }
    };

    // Listen for hash changes
    window.addEventListener('hashchange', handleHashChange);
    
    // Handle initial hash on page load
    if (window.location.hash) {
      handleHashChange();
    }
  }

  updateURL(stage) {
    // Map stage instances to URL hashes
    const stageToHash = {
      'WelcomeStage': 'welcome',
      'IntroductionStage': 'intro',
      'Step1Intro': 'step1',
      'Step2Internal': 'step2',
      'Step3InterGroups': 'step3',
      'Step4Voting': 'voting',
      'Step5Result': 'result',
      'FinalResultStage': 'final'
    };
    
    const stageName = stage.constructor.name;
    const hash = stageToHash[stageName] || '';
    
    // Update URL hash without triggering hashchange event
    if (window.location.hash !== `#${hash}`) {
      const currentHash = window.location.hash;
      window.location.hash = hash;
      
      // If hash didn't change, force update
      if (window.location.hash === currentHash) {
        window.history.replaceState(null, null, `#${hash}`);
      }
    }
  }

  async gotoStage(stage, options = {}) {
    const { skipTimerInit = false } = options;
    console.log("gotoStage called:", stage.constructor.name, "isInitialized:", this.isInitialized);
    
    // Ensure siren is stopped on stage enter
    try { stopSiren(); } catch (_) {}
    this.currentStage = stage;
    stage.setApp(this);
    
    // Update URL hash based on stage
    this.updateURL(stage);
    
    // Save state to database when transitioning to IntroductionStage
    // Remove duplicate save - persistState will handle it
    // if (stage instanceof IntroductionStage) {
    //   await this.saveStateToDatabase(stage);
    // }
    // Toggle news visibility (robust: body class + inline style)
    const newsFooter = document.getElementById("news-footer");
    const showNews = stage.shouldShowNews();
    if (showNews === false) {
      if (newsFooter) newsFooter.style.display = "none";
      document.body.classList.add("hide-news");
    } else {
      if (newsFooter) newsFooter.style.display = "";
      document.body.classList.remove("hide-news");
    }

    // Render
    this.timer.setContentModule(stage);
    this.timer.render(stage.getTitle());

    // Track if we saved state during timer auto-start
    let savedDuringAutoStart = false;

    // Timer behavior
    if (!skipTimerInit) {
      // Always reset previous timer/endEpoch to avoid carrying over stale deadline
      this.timer.stopTimer();
      if (stage.getDurationMinutes && stage.getDurationMinutes() > 0) {
        const durationSec = stage.getDurationMinutes();
        this.timer.setTitle(stage.getTitle());
        this.timer.setTime(durationSec);
        if (stage.shouldAutoStart && stage.shouldAutoStart()) {
          console.log("Auto-starting timer and saving state...");
          this.timer.startTimer(durationSec, stage.getTitle());
          // Force save state when timer starts
          await this.persistState(true);
          savedDuringAutoStart = true;
          console.log("State save completed");
        }
      } else {
        // No timer for this stage
        this.timer.setTitle(stage.getTitle());
      }
    }

    // Hide timer container for FinalResultStage (keep content area visible)
    const timerContainer = document.querySelector('.timer-container');
    if (timerContainer) {
      if (stage.constructor.name === 'FinalResultStage') {
        timerContainer.style.display = 'none';
        // Make page scrollable by removing max-height constraint
        document.body.style.overflow = 'auto';
        document.documentElement.style.overflow = 'auto';
      } else {
        timerContainer.style.display = 'flex';
        // Restore normal overflow behavior
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      }
    }

    // Persist state on stage change (after timer configured)
    // Only if we didn't already save during auto-start
    if (!savedDuringAutoStart) {
      this.persistState();
    }
  }

  // Flow control when a stage completes
  onStageComplete(stage) {
    // Determine next stage based on flow: intro -> step1 -> step2 -> step3 -> voting -> stepResult -> repeat (3 rounds) -> final
    console.log("⏭️ onStageComplete called for stage:", stage.constructor.name, "current roundIndex:", this.roundIndex);
    
    if (stage instanceof IntroductionStage) {
      this.roundIndex = 0;
      this.currentRoundId = this.roundIndex + 1;
      console.log("🔄 Starting round 0, currentRoundId:", this.currentRoundId);
      this.gotoStage(new Step1Intro({ roundIndex: this.roundIndex }));
      return;
    }

    if (stage instanceof Step3InterGroups) {
      // Next: voting
      console.log("🗳️ Moving to voting stage");
      this.gotoStage(new Step4Voting());
      return;
    }

    if (stage instanceof Step4Voting) {
      // Next: step result for current round
      console.log("📊 Moving to result stage for round:", this.roundIndex);
      this.gotoStage(new Step5Result({ roundIndex: this.roundIndex }));
      return;
    }

    if (stage instanceof Step5Result) {
      // Move to next step round or final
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

    // Auto step flow: step2 -> step3
    if (stage instanceof Step2Internal) {
      console.log("🔄 Moving from Step2 to Step3");
      this.gotoStage(new Step3InterGroups({ roundIndex: this.roundIndex }));
      return;
    }
  }

  // State polling for viewer mode
  startStatePolling() {
    if (!this.isViewerMode) return;
    
    console.log("Starting state polling for viewer mode...");
    
    // Poll every second
    this.pollInterval = setInterval(async () => {
      try {
        const result = await getApplicationState();
        if (result.success && result.data) {
          await this.syncStateFromServer(result.data);
        }
      } catch (error) {
        console.warn("State polling error:", error);
      }
    }, 1000);
  }
  
  stopStatePolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
  
  async syncStateFromServer(serverState) {
    try {
      // Check if state has meaningfully changed
      const currentStateKey = this.currentStage ? this.currentStage.constructor.name : null;
      const serverStageClass = this.getStageClassFromStepName(serverState.currentStep);
      
      // Check if stage changed
      if (currentStateKey !== serverStageClass) {
        console.log("🔄 Stage changed from", currentStateKey, "to", serverStageClass);
        await this.restoreState({ success: true, data: serverState });
        return;
      }
      
      // Update timer display with status classes
      const timerDisplay = document.getElementById('timer-display');
      if (timerDisplay) {
        // Remove all status classes
        timerDisplay.classList.remove('running', 'paused', 'stopped');
        
        // Add appropriate class based on server status
        if (serverState.status === 'active') {
          timerDisplay.classList.add('running');
        } else if (serverState.status === 'paused') {
          timerDisplay.classList.add('paused');
        } else {
          timerDisplay.classList.add('stopped');
        }
      }
      
      // Check if timer state changed
      if (this.timer) {
        const serverRunning = serverState.status === 'active';
        const serverPaused = serverState.status === 'paused';
        
        if (serverRunning && !this.timer.isRunning) {
          console.log("🔄 Timer started on server");
          const endEpochMs = serverState.startedAt ? 
            new Date(serverState.startedAt).getTime() + (serverState.actualDurationSeconds * 1000) : 
            Date.now() + (serverState.durationMinutes * 60 * 1000);
          this.timer.startWithEndEpoch(endEpochMs, this.currentStage?.getTitle() || "");
        } else if (serverPaused && !this.timer.isPaused) {
          console.log("🔄 Timer paused on server");
          const timeRemaining = serverState.startedAt ? 
            Math.max(0, Math.floor((new Date(serverState.startedAt).getTime() + (serverState.actualDurationSeconds * 1000) - Date.now()) / 1000)) : 
            serverState.actualDurationSeconds;
          this.timer.setTime(timeRemaining);
          this.timer.isRunning = false;
          this.timer.isPaused = true;
          this.timer.buttonState = "resume";
          this.timer.updateButton();
        } else if (!serverRunning && !serverPaused && this.timer.isRunning) {
          console.log("🔄 Timer stopped on server");
          this.timer.stopTimer();
        }
        
        // Sync remaining time from server
        if (serverRunning || serverPaused) {
          const serverTimeRemaining = serverState.startedAt ? 
            Math.max(0, Math.floor((new Date(serverState.startedAt).getTime() + (serverState.actualDurationSeconds * 1000) - Date.now()) / 1000)) : 
            serverState.actualDurationSeconds;
          
          // Update display if there's a significant difference (more than 2 seconds)
          if (Math.abs(this.timer.timeRemaining - serverTimeRemaining) > 2) {
            console.log("🔄 Syncing time from server:", serverTimeRemaining);
            this.timer.timeRemaining = serverTimeRemaining;
            this.timer.render();
          }
        }
      }
    } catch (error) {
      console.warn("Error syncing state from server:", error);
    }
  }
  
  // Persistence - only save on meaningful state changes
  async persistState(force = false) {
    // Viewer mode should not persist state
    if (this.isViewerMode) {
      console.log("Viewer mode: skipping state persistence");
      return;
    }
    
    try {
      console.log("persistState called with force:", force, "isRestoring:", this.isRestoring);
      
      // Don't persist during restoration unless forced
      if (this.isRestoring && !force) {
        console.log("Skipping persistence during restoration");
        return;
      }
      const currentState = {
        stageClass: this.currentStage
          ? this.currentStage.constructor.name
          : null,
        stageOptions: this.currentStage
          ? {
              durationMinutes: this.currentStage.getDurationMinutes(),
              title: this.currentStage.title,
              showNews: this.currentStage.shouldShowNews(),
              autoStart: this.currentStage.shouldAutoStart(),
              showTimerButton: this.currentStage.shouldShowTimerButton(),
              roundIndex: this.currentStage.roundIndex,
            }
          : null,
        roundIndex: this.roundIndex,
        timerEndEpochMs: this.timer.endEpochMs,
        isTimerRunning: this.timer.isRunning,
        isTimerPaused: this.timer.isPaused,
        timeRemaining: this.timer.timeRemaining,
      };
      
      console.log("Current state to save:", currentState);
      
      // Only save if state has meaningfully changed or if forced
      const stateKey = JSON.stringify(currentState);
      if (!force && this.lastPersistedState === stateKey) {
        console.log("Skipping save - no meaningful change");
        return; // No meaningful change, skip persistence
      }
      
      this.lastPersistedState = stateKey;
      
      // Use API to save state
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

  // Save state to database when transitioning to IntroductionStage
  async saveStateToDatabase(stage) {
    try {
      const state = {
        stageClass: stage.constructor.name,
        stageOptions: {
          durationMinutes: stage.getDurationMinutes(),
          title: stage.title,
          showNews: stage.shouldShowNews(),
          autoStart: stage.shouldAutoStart(),
          showTimerButton: stage.shouldShowTimerButton(),
          roundIndex: stage.roundIndex,
        },
        roundIndex: this.roundIndex,
        timerEndEpochMs: null, // Will be set when timer starts
        isTimerRunning: false,
        isTimerPaused: false,
        timeRemaining: stage.getDurationMinutes(),
      };
      
      // Save initial state to database
      const result = await saveApplicationState(state);
      if (!result.success) {
        console.warn("Failed to save state to database:", result.error);
      } else {
        console.log("State saved to database successfully");
      }
    } catch (e) {
      console.warn("Failed to save state to database:", e);
    }
  }

  async restoreState(apiResult = null) {
    try {
      console.log("=== restoreState called ===");
      this.isRestoring = true; // Prevent persistence during restoration
      
      // Use provided API result or get it fresh
      const result = apiResult || await getApplicationState();
      console.log("API result for restoreState:", result);
      let state = null;
      
      if (result.success && result.data) {
        console.log("Converting API data to frontend state...");
        // Convert rounds table data back to frontend state format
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
        // Don't fallback to localStorage for fresh databases
        return false;
      }
      
      if (!state) return false;
      
      this.roundIndex = state.roundIndex ?? 0;
      this.currentRoundId = state.roundId || (this.roundIndex + 1); // Set currentRoundId from state or calculate from roundIndex
      this.labId = result.data?.labId || null; // Set lab ID from API response

      // Recreate stage from class name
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

      // Do not re-initialize timer; we'll restore it below
      this.gotoStage(stage, { skipTimerInit: true });

      // Restore timer state accurately
      console.log("Restoring timer state:", {
        isTimerRunning: state.isTimerRunning,
        isTimerPaused: state.isTimerPaused,
        timerEndEpochMs: state.timerEndEpochMs,
        timeRemaining: state.timeRemaining
      });
      
      if (state.isTimerRunning && state.timerEndEpochMs) {
        console.log("Starting timer with end epoch:", state.timerEndEpochMs);
        this.timer.startWithEndEpoch(state.timerEndEpochMs, stage.getTitle());
      } else if (
        state.isTimerPaused &&
        typeof state.timeRemaining === "number"
      ) {
        console.log("Setting paused timer with remaining time:", state.timeRemaining);
        this.timer.setTime(state.timeRemaining);
        this.timer.isRunning = false;
        this.timer.isPaused = true;
        this.timer.buttonState = "resume";
        this.timer.updateButton();
      }
      
      this.isRestoring = false; // Reset flag after restoration
      return true;
    } catch (e) {
      console.warn("Restore failed", e);
      this.isRestoring = false; // Reset flag even on error
      return false;
    }
    }

    // Event handlers
    onEventCardSubmitted(cardNumber) {
    console.log("Event card submitted:", cardNumber);
        // Move to next stage or handle the submission
        // For now, just show an alert
        setTimeout(() => {
      alert("مرحله بعدی: مذاکرات درون‌گروهی");
        }, 1000);
    }

    // Public methods for external control
    startTimer(duration, title) {
        this.timer.startTimer(duration, title);
    }

    stopTimer() {
        this.timer.stopTimer();
    }

    getTimerStatus() {
        return this.timer.getStatus();
    }

    setStage(stage) {
    switch (stage) {
      case "welcome":
        this.gotoStage(new WelcomeStage({ autoStart: false }));
        break;
      case "introduction":
        this.gotoStage(new IntroductionStage());
        break;
      case "step1intro":
        this.gotoStage(new Step1Intro({ roundIndex: this.roundIndex }));
        break;
      case "step2internal":
        this.gotoStage(new Step2Internal({ roundIndex: this.roundIndex }));
        break;
      case "step3intergroups":
        this.gotoStage(new Step3InterGroups({ roundIndex: this.roundIndex }));
        break;
      case "voting":
        this.gotoStage(new Step4Voting({ roundIndex: this.roundIndex }));
        break;
      case "stepResult":
        this.gotoStage(new Step5Result({ roundIndex: this.roundIndex }));
                break;
      case "finalResult":
        this.gotoStage(new FinalResultStage());
                break;
            default:
        console.log("Unknown stage:", stage);
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
    window.app = new App();
  console.log("App ready!");
    
    // News module controls
    window.addNews = (text) => window.app.newsModule.addNewsItem(text);
    window.clearNews = () => window.app.newsModule.clearNews();
    window.refreshNews = () => window.app.newsModule.refreshNews();
});

// Export for global access
export default App;
