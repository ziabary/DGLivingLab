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
        this.currentRoundId = 0; // Logical round ID (0 for Welcome/Intro, 1-3 for game rounds)
        this.dbRoundId = null; // Database primary key for current round (used for API queries in viewer)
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
    console.log("gotoStage called:", stage.constructor.name, "isInitialized:", this.isInitialized, "isViewerMode:", this.isViewerMode);
    
    // Ensure siren is stopped on stage enter
    try { stopSiren(); } catch (_) {}
    
    // Clean up old stage (stop polling, etc.)
    if (this.currentStage && typeof this.currentStage.onDestroy === 'function') {
      console.log("🧹 Cleaning up old stage:", this.currentStage.constructor.name);
      this.currentStage.onDestroy();
    }
    
    this.currentStage = stage;
    stage.setApp(this);
    
    // Update URL hash based on stage
    this.updateURL(stage);
    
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

    // Timer behavior - Viewer mode gets timer state from server only
    if (!skipTimerInit) {
      if (!this.isViewerMode) {
        // Control panel mode: Can initialize and start timers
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
      } else {
        // Viewer mode: Just set title, timer state comes from server sync
        console.log("Viewer mode: Skipping timer init, will sync from server");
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
    // Viewer mode: Stage transitions controlled by server only
    if (this.isViewerMode) {
      console.log("⏭️ onStageComplete called in viewer mode - ignoring, waiting for server update");
      return;
    }
    
    // Control panel mode: Determine next stage based on flow
    // intro -> step1 -> step2 -> step3 -> voting -> stepResult -> repeat (3 rounds) -> final
    console.log("⏭️ onStageComplete called for stage:", stage.constructor.name, "current roundIndex:", this.roundIndex);
    
    if (stage instanceof IntroductionStage) {
      // Start first round (roundIndex = 1)
      this.roundIndex = 1;
      this.currentRoundId = this.roundIndex;
      console.log("🔄 Starting first round, roundIndex:", this.roundIndex, ", currentRoundId:", this.currentRoundId);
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
      if (this.roundIndex < 3) {
        console.log("🔄 Current roundIndex:", this.roundIndex, "-> incrementing to:", this.roundIndex + 1);
        this.roundIndex++;
        this.currentRoundId = this.roundIndex;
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

  // State polling for viewer mode - uses comprehensive /api/viewer-state endpoint
  startStatePolling() {
    if (!this.isViewerMode) return;
    
    console.log("📺 [VIEWER] Starting state polling (comprehensive endpoint)...");
    
    // Poll every second
    this.pollInterval = setInterval(async () => {
      try {
        // Use the new comprehensive endpoint
        const response = await fetch('/api/viewer-state');
        const result = await response.json();
        
        if (!result.success) {
          console.warn("📺 [VIEWER] API error:", result.error);
          return;
        }
        
        if (!result.data) {
          // Server has no active rounds - reset to WelcomeStage
          console.log("🔄 [VIEWER] No active rounds on server - resetting to WelcomeStage");
          this.roundIndex = 0;
          this.currentRoundId = null;
          if (this.currentStage && !(this.currentStage instanceof WelcomeStage)) {
            await this.gotoStage(new WelcomeStage({ autoStart: false }));
          }
          return;
        }
        
        // Sync state from comprehensive server response
        await this.syncComprehensiveState(result.data);
        
      } catch (error) {
        console.warn("📺 [VIEWER] State polling error:", error);
      }
    }, 1000);
  }
  
  stopStatePolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
  
  // New comprehensive state sync from /api/viewer-state endpoint
  async syncComprehensiveState(viewerState) {
    try {
      console.log("📺 [VIEWER] Syncing comprehensive state:", {
        stageClass: viewerState.stageClass,
        roundIndex: viewerState.roundIndex,
        roundId: viewerState.roundId,
        dbRoundId: viewerState.dbRoundId,
        story: viewerState.story ? `${viewerState.story.length} chars` : 'null',
        eventCard: viewerState.eventCard ? 'present' : 'null',
        reporters: viewerState.reporters?.length || 0,
        publics: viewerState.publics?.length || 0,
        hasNews: !!viewerState.news
      });
      
      if (viewerState.story) {
        console.log("📺 [VIEWER] Story preview:", viewerState.story.substring(0, 100) + "...");
      }
      if (viewerState.news) {
        console.log("📺 [VIEWER] News items:", Object.keys(viewerState.news.items || {}).length, "reporters");
      }
      
      // Update app-level state
      this.roundIndex = viewerState.roundIndex ?? 0;
      this.currentRoundId = viewerState.roundId; // Logical round ID
      this.dbRoundId = viewerState.dbRoundId; // Database primary key for queries
      this.labId = viewerState.labId;
      
      // Check if stage changed
      const currentStateKey = this.currentStage ? this.currentStage.constructor.name : null;
      const serverStageClass = viewerState.stageClass;
      
      if (currentStateKey !== serverStageClass) {
        console.log("🔄 [VIEWER] Stage changed from", currentStateKey, "to", serverStageClass);
        // Recreate stage with server data
        await this.recreateStageFromViewerState(viewerState);
        return;
      }
      
      // Update timer state
      this.syncTimerFromViewerState(viewerState.timer);
      
      // Update stage-specific data
      if (this.currentStage) {
        // Pass comprehensive data to the stage
        if (this.currentStage.updateFromViewerState) {
          console.log("📺 [VIEWER] Calling updateFromViewerState on stage");
          this.currentStage.updateFromViewerState(viewerState);
        } else {
          console.warn("📺 [VIEWER] Stage doesn't have updateFromViewerState method");
        }
        
        // Update news if this stage shows news
        console.log('📺 [VIEWER] Checking news sync conditions:');
        console.log('  - shouldShowNews():', this.currentStage.shouldShowNews());
        console.log('  - viewerState.news:', viewerState.news);
        console.log('  - viewerState.reporters:', viewerState.reporters);
        console.log('  - this.newsModule:', this.newsModule);
        
        if (this.currentStage.shouldShowNews() && this.newsModule) {
          console.log("📺 [VIEWER] ✅ All conditions met, syncing news from viewer state");
          // Use reporters from top-level viewerState (all reporters), not from news (only reporters with news)
          const newsData = {
            reporters: viewerState.reporters || [],
            items: viewerState.news?.items || {}
          };
          this.syncNewsFromViewerState(newsData);
        } else {
          console.warn("⚠️ [VIEWER] News sync skipped - conditions not met");
        }
      }
      
    } catch (error) {
      console.error("📺 [VIEWER] Error syncing comprehensive state:", error);
    }
  }
  
  // Recreate stage from comprehensive viewer state
  async recreateStageFromViewerState(viewerState) {
    let stage = null;
    const stageOptions = { roundIndex: viewerState.roundIndex };
    
    switch (viewerState.stageClass) {
      case "WelcomeStage":
        stage = new WelcomeStage(stageOptions);
        break;
      case "IntroductionStage":
        stage = new IntroductionStage(stageOptions);
        break;
      case "Step1Intro":
        stage = new Step1Intro(stageOptions);
        break;
      case "Step2Internal":
        stage = new Step2Internal(stageOptions);
        break;
      case "Step3InterGroups":
        stage = new Step3InterGroups(stageOptions);
        break;
      case "Step4Voting":
        stage = new Step4Voting(stageOptions);
        break;
      case "Step5Result":
        stage = new Step5Result(stageOptions);
        break;
      case "FinalResultStage":
        stage = new FinalResultStage(stageOptions);
        break;
      default:
        console.warn("Unknown stage class:", viewerState.stageClass);
        return;
    }
    
    await this.gotoStage(stage, { skipTimerInit: true });
    
    // Sync timer after stage creation
    this.syncTimerFromViewerState(viewerState.timer);
    
    // Pass initial data to stage
    if (stage.updateFromViewerState) {
      stage.updateFromViewerState(viewerState);
    }
    
    // Update news if applicable
    if (stage.shouldShowNews() && this.newsModule) {
      // Use reporters from top-level viewerState (all reporters), not from news (only reporters with news)
      const newsData = {
        reporters: viewerState.reporters || [],
        items: viewerState.news?.items || {}
      };
      this.syncNewsFromViewerState(newsData);
    }
  }
  
  // Sync timer state from viewer state
  syncTimerFromViewerState(timerState) {
    if (!this.timer || !timerState) return;
    
    // Update timer display class
    const timerDisplay = document.getElementById('timer-display');
    if (timerDisplay) {
      timerDisplay.classList.remove('running', 'paused', 'stopped');
      timerDisplay.classList.add(timerState.status);
    }
    
    // Always update title if it changed
    if (timerState.title && this.timer.title !== timerState.title) {
      console.log('📺 [VIEWER] Updating timer title from', this.timer.title, 'to', timerState.title);
      this.timer.setTitle(timerState.title);
    }
    
    // Sync timer state
    if (timerState.status === 'running' && timerState.endEpochMs) {
      if (!this.timer.isRunning || Math.abs(this.timer.endEpochMs - timerState.endEpochMs) > 2000) {
        this.timer.startWithEndEpoch(timerState.endEpochMs, timerState.title);
        this.timer.hidePausedOverlay();
      }
    } else if (timerState.status === 'paused') {
      if (this.timer.isRunning) {
        this.timer.pauseTimer();
      }
      this.timer.setTime(timerState.remaining);
      this.timer.showPausedOverlay();
    } else if (timerState.status === 'stopped') {
      if (this.timer.isRunning) {
        this.timer.stopTimer();
      }
      this.timer.setTime(timerState.remaining);
      this.timer.hidePausedOverlay();
    }
  }
  
  // Sync news from viewer state
  syncNewsFromViewerState(newsData) {
    console.log('📺 [syncNewsFromViewerState] Called with newsData:', newsData);
    console.log('📺 [syncNewsFromViewerState] this.newsModule:', this.newsModule);
    
    if (!this.newsModule) {
      console.warn('⚠️ [syncNewsFromViewerState] No news module available');
      return;
    }
    
    if (!newsData) {
      console.warn('⚠️ [syncNewsFromViewerState] No news data provided');
      return;
    }
    
    // Check ALL changes BEFORE making any modifications
    // (because modifications can affect subsequent checks)
    
    const reportersChanged = JSON.stringify(this.newsModule.customReporterNames) !== JSON.stringify(newsData.reporters || []);
    const newsItemsChanged = JSON.stringify(this.newsModule.newsItems) !== JSON.stringify(newsData.items || {});
    
    const hasChanges = reportersChanged || newsItemsChanged;
    
    if (!hasChanges) {
      console.log('⏭️ [syncNewsFromViewerState] No changes detected, skipping update');
      return;
    }
    
    // Apply changes
    if (newsData.reporters && newsData.reporters.length > 0 && reportersChanged) {
      console.log('📺 [syncNewsFromViewerState] Reporter names changed, updating:', newsData.reporters);
      this.newsModule.updateReporterNames(newsData.reporters, true); // true = skip display update
    }
    
    if (newsData.items && newsItemsChanged) {
      console.log('📺 [syncNewsFromViewerState] News items changed, updating:', Object.keys(newsData.items), 'reporters with', Object.values(newsData.items).flat().length, 'total items');
      this.newsModule.newsItems = newsData.items;
    }
    
    // Update display once after all changes
    console.log('✅ [syncNewsFromViewerState] Changes detected, updating display');
    this.newsModule.updateDisplay();
  }
  
  async syncStateFromServer(serverState) {
    try {
      // Always update roundIndex and currentRoundId from server
      if (serverState.roundIndex !== undefined) {
        this.roundIndex = serverState.roundIndex ?? 0;
      }
      if (serverState.roundId !== undefined) {
        this.currentRoundId = serverState.roundId;
        console.log("🔄 [VIEWER] Updated currentRoundId from server:", this.currentRoundId, "roundIndex:", this.roundIndex);
      }
      
      // Also update current stage's roundIndex if it exists
      if (this.currentStage && this.currentStage.roundIndex !== undefined) {
        this.currentStage.roundIndex = this.roundIndex;
      }
      
      // Check if state has meaningfully changed
      const currentStateKey = this.currentStage ? this.currentStage.constructor.name : null;
      const serverStageClass = this.getStageClassFromStepName(serverState.currentStep);
      
      // Check if stage changed - force complete reload
      if (currentStateKey !== serverStageClass) {
        console.log("🔄 Stage changed from", currentStateKey, "to", serverStageClass);
        await this.restoreState({ success: true, data: serverState });
        return;
      }
      
      // Update timer display with status classes (always, not just on change)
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
      
      // Update stage title from server (in case it changes)
      const titleElement = document.getElementById('timer-title');
      if (titleElement && this.currentStage) {
        const expectedTitle = this.currentStage.getTitle();
        if (titleElement.textContent !== expectedTitle) {
          titleElement.textContent = expectedTitle;
        }
      }
      
      // Sync timer state and time from server (aggressive sync)
      if (this.timer) {
        const serverRunning = serverState.status === 'active';
        const serverPaused = serverState.status === 'paused';
        const serverStopped = !serverRunning && !serverPaused;
        
        // Calculate server time remaining
        let serverTimeRemaining = 0;
        if (serverPaused && serverState.actualDurationSeconds) {
          // When paused, actualDurationSeconds IS the remaining time (saved at pause)
          // Don't recalculate, just use it directly!
          serverTimeRemaining = serverState.actualDurationSeconds;
          console.log("📊 Paused timer: using saved remaining time:", serverTimeRemaining);
        } else if (serverState.startedAt && serverState.actualDurationSeconds) {
          // Running: calculate from current time
          const endTime = new Date(serverState.startedAt).getTime() + (serverState.actualDurationSeconds * 1000);
          serverTimeRemaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
        } else if (serverState.durationMinutes) {
          serverTimeRemaining = serverState.durationMinutes * 60;
        }
        
        // Handle state transitions
        if (serverRunning && !this.timer.isRunning) {
          console.log("🔄 Timer started on server", {
            startedAt: serverState.startedAt,
            actualDurationSeconds: serverState.actualDurationSeconds,
            durationMinutes: serverState.durationMinutes,
            serverTimeRemaining
          });
          const endEpochMs = serverState.startedAt ? 
            new Date(serverState.startedAt).getTime() + (serverState.actualDurationSeconds * 1000) : 
            Date.now() + (serverState.durationMinutes * 60 * 1000);
          console.log("🔄 Starting timer with endEpochMs:", endEpochMs, "title:", this.currentStage?.getTitle());
          this.timer.startWithEndEpoch(endEpochMs, this.currentStage?.getTitle() || "");
          // Hide overlay if timer starts
          this.timer.hidePausedOverlay();
        } else if (serverPaused && (this.timer.isRunning || !this.timer.isPaused)) {
          console.log("🔄 Timer paused on server", { 
            serverTimeRemaining,
            currentIsRunning: this.timer.isRunning,
            currentIsPaused: this.timer.isPaused,
            intervalId: this.timer.intervalId
          });
          
          // CRITICAL: Set paused flags FIRST before stopping interval
          this.timer.isRunning = false;
          this.timer.isPaused = true;
          this.timer.endEpochMs = null; // Clear end epoch
          
          // Then stop the interval - the interval will check isPaused flag
          this.timer.stopInterval();
          
          // Set time and update display
          this.timer.timeRemaining = serverTimeRemaining;
          this.timer.buttonState = "resume";
          this.timer.updateButton();
          this.timer.updateDisplay();
          
          // Show paused overlay
          this.timer.showPausedOverlay();
          
          console.log("✅ Timer paused, state:", {
            isRunning: this.timer.isRunning,
            isPaused: this.timer.isPaused,
            timeRemaining: this.timer.timeRemaining,
            intervalId: this.timer.intervalId
          });
        } else if (serverStopped && (this.timer.isRunning || this.timer.isPaused)) {
          console.log("🔄 Timer stopped on server");
          this.timer.stopTimer();
          this.timer.setTime(serverTimeRemaining);
        } else if (serverRunning && this.timer.isRunning) {
          // Timer is running on both sides - sync time if drift detected
          if (Math.abs(this.timer.timeRemaining - serverTimeRemaining) > 1) {
            console.log("🔄 Syncing running timer from server:", serverTimeRemaining);
            this.timer.timeRemaining = serverTimeRemaining;
            // Update endEpochMs to keep timer accurate
            this.timer.endEpochMs = Date.now() + (serverTimeRemaining * 1000);
            this.timer.updateDisplay();
          }
        } else if (serverPaused && this.timer.isPaused) {
          // Timer is paused on both sides - always sync time from server and ensure interval is stopped
          if (this.timer.intervalId) {
            console.log("⚠️ Timer is paused but interval still exists, forcing stop");
            this.timer.stopInterval();
          }
          this.timer.endEpochMs = null; // Clear end epoch
          
          // Ensure overlay is shown
          if (!document.getElementById('timer-paused-overlay')) {
            this.timer.showPausedOverlay();
          }
          
          if (this.timer.timeRemaining !== serverTimeRemaining) {
            console.log("🔄 Syncing paused timer from server:", serverTimeRemaining);
            this.timer.timeRemaining = serverTimeRemaining;
            this.timer.updateDisplay();
          }
        } else if (serverStopped && !this.timer.isRunning && !this.timer.isPaused) {
          // Both stopped - sync time display
          if (this.timer.timeRemaining !== serverTimeRemaining) {
            this.timer.setTime(serverTimeRemaining);
          }
        }
      }
      
      // Sync news visibility based on stage settings
      const newsFooter = document.getElementById("news-footer");
      if (newsFooter && this.currentStage) {
        const shouldShowNews = this.currentStage.shouldShowNews();
        if (shouldShowNews === false) {
          newsFooter.style.display = "none";
          document.body.classList.add("hide-news");
          // Pause all news activities to save resources
          if (this.newsModule) {
            this.newsModule.pauseAll();
          }
        } else {
          newsFooter.style.display = "";
          document.body.classList.remove("hide-news");
          // Resume news activities
          if (this.newsModule && this.newsModule.newsItems && Object.keys(this.newsModule.newsItems).length > 0) {
            this.newsModule.resumeAll();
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
        const roundsData = result.data;
        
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
            durationMinutes: roundsData.durationMinutes,
            roundIndex: roundsData.roundIndex
          },
          roundIndex: roundsData.roundIndex,
          timerEndEpochMs: (isRunning && roundsData.startedAt) ? new Date(roundsData.startedAt).getTime() + (roundsData.actualDurationSeconds * 1000) : null,
          isTimerRunning: isRunning,
          isTimerPaused: isPaused,
          timeRemaining: timeRemaining
        };
        console.log("Converted state:", state);
      } else {
        console.log("No API data found, starting fresh");
        // Don't fallback to localStorage for fresh databases
        return false;
      }
      
      if (!state) return false;
      
      // VIEWER MODE: All values come from server - NO CALCULATIONS!
      this.roundIndex = state.roundIndex ?? 0;
      this.currentRoundId = result.data?.roundId; // MUST come from server
      this.labId = result.data?.labId || null;
      
      // CRITICAL: Viewer must have currentRoundId from server
      if (!this.currentRoundId) {
        console.error('❌ [VIEWER CRITICAL] Server did not provide currentRoundId!');
        console.error('❌ [VIEWER] Cannot proceed without authoritative roundId from server.');
        return false;
      }
      
      console.log("🔍 [VIEWER] State restored from SERVER (authoritative):", {
        roundIndex: this.roundIndex,
        currentRoundId: this.currentRoundId,
        labId: this.labId
      });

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
