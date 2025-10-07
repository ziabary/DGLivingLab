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

// Main Application with Timer Module
export class App {
    constructor() {
        this.timer = null;
        this.newsModule = null;
    this.currentStage = null;
    this.roundIndex = 0; // 0..2
        this.initialize();
    }

    initialize() {
    console.log("DG-LivingLab App initialized");
        
        // Initialize timer module
        this.timer = new Timer();
    this.timer.setOnTick((state) => this.persistState());
        
        // Initialize news module
        this.newsModule = new NewsModule();
        
    // Handle URL routing
    this.handleRouting();

    // Restore or start fresh
    if (!this.restoreState()) {
      this.gotoStage(new WelcomeStage({ autoStart: false, showNews: false }));
    }
  }

  handleRouting() {
    // Check for URL hash routing
    const handleHashChange = () => {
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

  gotoStage(stage, options = {}) {
    const { skipTimerInit = false } = options;
    // Ensure siren is stopped on stage enter
    try { stopSiren(); } catch (_) {}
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

    // Timer behavior
    if (!skipTimerInit) {
      // Always reset previous timer/endEpoch to avoid carrying over stale deadline
      this.timer.stopTimer();
      if (stage.getDurationMinutes && stage.getDurationMinutes() > 0) {
        const durationSec = stage.getDurationMinutes();
        this.timer.setTitle(stage.getTitle());
        this.timer.setTime(durationSec);
        if (stage.shouldAutoStart && stage.shouldAutoStart()) {
          this.timer.startTimer(durationSec, stage.getTitle());
        }
      } else {
        // No timer for this stage
        this.timer.setTitle(stage.getTitle());
      }
    }

    // Toggle timer button visibility
    const btn = document.getElementById("timer-control-btn");
    if (btn) {
      btn.style.display = stage.shouldShowTimerButton() ? "" : "none";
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
    this.persistState();
  }

  // Flow control when a stage completes
  onStageComplete(stage) {
    // Determine next stage based on flow: intro -> step1 -> step2 -> step3 -> voting -> stepResult -> repeat (3 rounds) -> final
    if (stage instanceof IntroductionStage) {
      this.roundIndex = 0;
      this.gotoStage(new Step1Intro({ roundIndex: this.roundIndex }));
      return;
    }

    if (stage instanceof Step3InterGroups) {
      // Next: voting
      this.gotoStage(new Step4Voting());
      return;
    }

    if (stage instanceof Step4Voting) {
      // Next: step result for current round
      this.gotoStage(new Step5Result({ roundIndex: this.roundIndex }));
      return;
    }

    if (stage instanceof Step5Result) {
      // Move to next step round or final
      if (this.roundIndex < 2) {
        this.roundIndex++;
        this.gotoStage(new Step1Intro({ roundIndex: this.roundIndex }));
      } else {
        this.gotoStage(new FinalResultStage());
      }
      return;
    }

    // Auto step flow: step2 -> step3
    if (stage instanceof Step2Internal) {
      this.gotoStage(new Step3InterGroups({ roundIndex: this.roundIndex }));
      return;
    }
  }

  // Persistence
  persistState() {
    try {
      const key = "dgll_state_v1";
      const state = {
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
      localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {
      console.warn("Persist failed", e);
    }
  }

  restoreState() {
    try {
      const key = "dgll_state_v1";
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      const state = JSON.parse(raw);
      this.roundIndex = state.roundIndex ?? 0;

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
      if (state.isTimerRunning && state.timerEndEpochMs) {
        this.timer.startWithEndEpoch(state.timerEndEpochMs, stage.getTitle());
      } else if (
        state.isTimerPaused &&
        typeof state.timeRemaining === "number"
      ) {
        this.timer.setTime(state.timeRemaining);
        this.timer.isRunning = false;
        this.timer.isPaused = true;
        this.timer.buttonState = "resume";
        this.timer.updateButton();
      }
      return true;
    } catch (e) {
      console.warn("Restore failed", e);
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
