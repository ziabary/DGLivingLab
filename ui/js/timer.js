// Timer Module - Full page timer with custom content support
export class Timer {
    constructor() {
        this.isRunning = false;
        this.isPaused = false;
        this.timeRemaining = 0;
        this.intervalId = null;
        this.contentModule = null;
        this.buttonState = 'start'; // 'start', 'pause', 'resume'
        this.endEpochMs = null; // absolute deadline in ms
        this.onTick = null; // optional callback
        this.countdownAudio = {};
        this.lastAnnouncedSecond = null;
        this.title = ''; // Store current title for comparison
        
        this.initializeElements();
        this.bindEvents();
        // Preload countdown audio files (10..0)
        this.preloadCountdownAudio();
    }

    initializeElements() {
        this.container = document.getElementById('main-content');
        // Get references to new elements
        this.titleElement = this.container.querySelector('#timer-title');
        this.displayElement = this.container.querySelector('#timer-display');
        this.controlButton = this.container.querySelector('#timer-control-btn');
        this.contentArea = this.container.querySelector('.timer-content');
    }

    bindEvents() {
        // Global keyboard events - DISABLED to prevent accidental activation
        // Keeping the code commented for reference
        /*
        document.addEventListener('keydown', (event) => {
            if (event.code === 'Space' && this.isRunning) {
                event.preventDefault();
                this.toggleTimer();
            }
        });
        */
        // Note: Timer can only be controlled by direct button clicks now
    }

    render(title = 'تایمر فعال') {
        // Update title if element exists
        this.title = title;
        if (this.titleElement) {
            this.titleElement.textContent = title;
        }

        // Bind button event if not already bound
        if (this.controlButton && !this.controlButton.hasAttribute('data-bound')) {
            this.controlButton.addEventListener('click', (event) => {
                // Guard: Only respond to actual mouse clicks, not keyboard events
                // event.detail === 0 usually means keyboard activation (Enter/Space)
                // We want to prevent accidental timer activation from keyboard
                if (event.detail === 0) {
                    console.log('Timer button: Keyboard activation prevented');
                    event.preventDefault();
                    return;
                }
                this.toggleTimer();
            });
            this.controlButton.setAttribute('data-bound', 'true');
        }

        // Render custom content if module is set
        if (this.contentModule) {
            this.renderCustomContent();
        }
    }

    setContentModule(module) {
        this.contentModule = module;
        if (this.contentArea) {
            this.renderCustomContent();
        }
    }

    renderCustomContent() {
        if (this.contentModule && this.contentArea) {
            this.contentArea.innerHTML = this.contentModule.render();
            
            // Bind events if module has them
            if (this.contentModule.bindEvents) {
                this.contentModule.bindEvents();
            }
        }
    }

    startTimer(duration = 1200, title = 'تایمر فعال') {
        if (this.isRunning) return;
        
        this.timeRemaining = duration;
        this.title = title;
        this.titleElement.textContent = title;
        this.isRunning = true;
        this.isPaused = false;
        this.buttonState = 'pause';
        this.endEpochMs = Date.now() + duration * 1000;
        
        this.updateButton();
        this.updateDisplay();
        this.startInterval();
        
        console.log(`Timer started: ${duration} seconds`);
    }

    // Start timer using a persisted absolute end time (in ms since epoch)
    startWithEndEpoch(endEpochMs, title = 'تایمر فعال') {
        const now = Date.now();
        const remaining = Math.max(0, Math.floor((endEpochMs - now) / 1000));
        console.log('Timer.startWithEndEpoch:', { endEpochMs, now, remaining, title });
        if (remaining <= 0) {
            // Immediately complete
            this.timeRemaining = 0;
            this.endEpochMs = endEpochMs;
            this.updateDisplay();
            this.onTimerComplete();
            return;
        }
        this.endEpochMs = endEpochMs;
        this.startTimer(remaining, title);
    }

    stopTimer() {
        if (!this.isRunning && !this.isPaused) return;
        
        this.isRunning = false;
        this.isPaused = false;
        this.buttonState = 'start';
        this.timeRemaining = 0;
        this.endEpochMs = null;
        
        this.updateButton();
        this.updateDisplay();
        this.stopInterval();
        this.hidePausedOverlay(); // Hide paused overlay if visible
        
        console.log('Timer stopped');
    }

    pauseTimer() {
        if (!this.isRunning) return;
        
        console.log('pauseTimer called - stopping interval');
        
        // Freeze remaining time FIRST if using absolute end time
        if (this.endEpochMs) {
            const now = Date.now();
            this.timeRemaining = Math.max(0, Math.floor((this.endEpochMs - now) / 1000));
        }
        
        // Stop the interval immediately
        this.stopInterval();
        
        // Set state
        this.isRunning = false;
        this.isPaused = true;
        this.buttonState = 'resume';
        this.endEpochMs = null; // Clear end epoch so timer doesn't auto-resume
        
        // Update UI
        this.updateButton();
        this.updateDisplay();
        this.showPausedOverlay(); // Show paused overlay
        
        // Call pause event handler if set
        if (typeof this.onPause === 'function') {
            this.onPause();
        }
        
        console.log('Timer paused at:', this.timeRemaining, 'seconds');
    }

    resumeTimer() {
        if (this.isRunning || !this.isPaused) return;
        
        this.isRunning = true;
        this.isPaused = false;
        this.buttonState = 'pause';
        // If resuming from paused state without an absolute end, derive it from remaining time
        if (!this.endEpochMs) {
            this.endEpochMs = Date.now() + (this.timeRemaining * 1000);
        } else {
            // If absolute end exists, recompute remaining defensively
            const now = Date.now();
            this.timeRemaining = Math.max(0, Math.floor((this.endEpochMs - now) / 1000));
        }
        this.startInterval();
        this.updateButton();
        this.updateDisplay();
        this.hidePausedOverlay(); // Hide paused overlay
        // Call resume event handler if set
        if (typeof this.onResume === 'function') {
            this.onResume();
        }
        
        console.log('Timer resumed');
    }

    toggleTimer() {
        console.log('toggleTimer called, buttonState:', this.buttonState);
        if (this.buttonState === 'start') {
            this.startTimer();
        } else if (this.buttonState === 'pause') {
            this.pauseTimer();
        } else if (this.buttonState === 'resume') {
            this.resumeTimer();
        }
        
        // Update status class after toggle (for control panel)
        if (window.controlApp && typeof window.controlApp.updateTimerStatusClass === 'function') {
            window.controlApp.updateTimerStatusClass();
        }
    }

    startInterval() {
        // Clear any existing interval first
        this.stopInterval();
        
        this.intervalId = setInterval(() => {
            // Only countdown if running AND not paused
            if (this.isRunning && !this.isPaused && this.timeRemaining > 0) {
                if (this.endEpochMs) {
                    const now = Date.now();
                    this.timeRemaining = Math.max(0, Math.floor((this.endEpochMs - now) / 1000));
                } else {
                    this.timeRemaining--;
                }
                this.updateDisplay();
                if (typeof this.onTick === 'function') {
                    this.onTick({ isRunning: this.isRunning, timeRemaining: this.timeRemaining, endEpochMs: this.endEpochMs });
                }
                
                // Play countdown voice from 10 to 0 using preloaded audio
                if (this.timeRemaining <= 10 && this.timeRemaining >= 0) {
                    this.playCountdownAudio(this.timeRemaining);
                }

                if (this.timeRemaining <= 0) {
                    this.onTimerComplete();
                }
            } else if (this.isPaused || !this.isRunning) {
                // Stop counting if paused or not running
                console.log('Timer interval: detected pause/stop state, clearing interval');
                this.stopInterval();
            }
        }, 1000);
    }

    stopInterval() {
        if (this.intervalId) {
            console.log('Stopping timer interval:', this.intervalId);
            clearInterval(this.intervalId);
            this.intervalId = null;
        } else {
            console.log('stopInterval called but no intervalId exists');
        }
    }

    updateDisplay() {
        const minutes = Math.floor(this.timeRemaining / 60);
        const seconds = this.timeRemaining % 60;
        const timeString = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        if (this.displayElement) {
            this.displayElement.textContent = timeString;
            
            // Update visual state based on remaining time
            // Preserve existing classes like 'running', 'paused', 'stopped'
            const statusClasses = [];
            if (this.displayElement.classList.contains('running')) statusClasses.push('running');
            if (this.displayElement.classList.contains('paused')) statusClasses.push('paused');
            if (this.displayElement.classList.contains('stopped')) statusClasses.push('stopped');
            
            this.displayElement.className = 'timer-display ' + statusClasses.join(' ');
            
            if (this.isPaused) {
                this.displayElement.classList.add('timer-paused');
                return;
            }
            
            if (this.timeRemaining <= 10 && this.timeRemaining > 0) {
                this.displayElement.classList.add('timer-danger');
            } else if (this.timeRemaining <= 30) {
                this.displayElement.classList.add('timer-critical');
            } else if (this.timeRemaining <= 60) {
                this.displayElement.classList.add('timer-warning');
            }
        } else {
            console.warn('Timer displayElement not found, trying to re-initialize');
            // Try to re-initialize elements
            this.initializeElements();
            if (this.displayElement) {
                this.displayElement.textContent = timeString;
            }
        }
    }

    updateButton() {
        // Check if button exists (viewer mode doesn't have buttons)
        if (!this.controlButton) {
            console.log('updateButton: No control button found (viewer mode)');
            return;
        }
        
        const icon = this.controlButton.querySelector('.btn-icon');
        const text = this.controlButton.querySelector('.btn-text');
        const title = this.controlButton.getAttribute('title');
        
        if (this.buttonState === 'start') {
            // Start state - Play icon
            icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
            text.textContent = 'شروع';
            this.controlButton.className = 'timer-btn start-btn';
            this.controlButton.setAttribute('title', 'شروع');
        } else if (this.buttonState === 'pause') {
            // Pause state - Pause icon
            icon.innerHTML = '<path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>';
            text.textContent = 'مکث';
            this.controlButton.className = 'timer-btn pause-btn';
            this.controlButton.setAttribute('title', 'مکث');
        } else if (this.buttonState === 'resume') {
            // Resume state - Play icon
            icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
            text.textContent = 'ادامه';
            this.controlButton.className = 'timer-btn start-btn';
            this.controlButton.setAttribute('title', 'ادامه');
        }
    }

    onTimerComplete() {
        this.stopTimer();
        console.log('Timer completed!');
        
        // Trigger completion event for content module
        if (this.contentModule && this.contentModule.onTimerComplete) {
            this.contentModule.onTimerComplete();
        }
        // Call finish event handler if set
        if (typeof this.onFinish === 'function') {
            this.onFinish();
        }
    }

    // Public methods
    getStatus() {
        return {
            isRunning: this.isRunning,
            timeRemaining: this.timeRemaining
        };
    }

    preloadCountdownAudio(basePath = 'audio') {
        try {
            for (let n = 0; n <= 10; n++) {
                const file = `${basePath}/${n}.mp3`;
                const audio = new Audio(file);
                audio.preload = 'auto';
                audio.load();
                this.countdownAudio[n] = audio;
            }
        } catch (e) {
            // ignore preload errors
        }
    }

    playCountdownAudio(n) {
        try {
            if (n < 0) return;
            if (this.lastAnnouncedSecond === n) return; // avoid duplicate plays within same second
            this.lastAnnouncedSecond = n;
            const audio = this.countdownAudio[n];
            if (audio) {
                // restart from beginning in case it was played recently
                audio.currentTime = 0;
                const playPromise = audio.play();
                if (playPromise && typeof playPromise.catch === 'function') {
                    playPromise.catch(() => {});
                }
            }
        } catch (e) {
            // ignore playback errors
        }
    }

    setTitle(title) {
        this.title = title;
        if (this.titleElement) {
            this.titleElement.textContent = title;
        }
    }

    setTime(seconds) {
        console.log('Timer.setTime called with:', seconds);
        this.timeRemaining = seconds;
        this.updateDisplay();
    }

    setOnTick(callback) {
        this.onTick = callback;
    }
    
    showPausedOverlay() {
        // Find timer-display element (not timer-left)
        const timerDisplay = document.getElementById('timer-display');
        if (!timerDisplay) {
            console.warn('timer-display element not found for overlay');
            return;
        }
        
        // Remove existing overlay if present
        this.hidePausedOverlay();
        
        // Create overlay element
        const overlay = document.createElement('div');
        overlay.className = 'timer-paused-overlay';
        overlay.id = 'timer-paused-overlay';
        overlay.textContent = 'زمان متوقف شده';
        
        // Add to timer-display element (only covers the time, not the button)
        timerDisplay.appendChild(overlay);
        console.log('Paused overlay shown');
    }
    
    hidePausedOverlay() {
        const overlay = document.getElementById('timer-paused-overlay');
        if (overlay) {
            overlay.remove();
            console.log('Paused overlay hidden');
        }
    }
}

// Default export
export default Timer;