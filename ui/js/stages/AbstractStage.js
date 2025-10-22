// AbstractStage - base class for all stages
export default class AbstractStage {
    constructor(options = {}) {
        this.app = null;
        this.durationMinutes = (options.durationMinutes ?? 0) * 60;
        this.title = options.title ?? '';
        this.showNews = options.showNews ?? true;
        this.autoStart = options.autoStart ?? false;
        this.showTimerButton = options.showTimerButton ?? true;
        // Note: roundId and stepId come from app, not from constructor
    }

    setApp(app) {
        this.app = app;
    }

    getDurationMinutes() {
        return this.durationMinutes;
    }

    getTitle() {
        return this.titleWithRound() || this.title;
    }

    titleWithRound() {
        // Get roundId from app (logical round: 0, 1, 2, 3, 4, 5)
        const roundId = this.app?.roundId ?? 0;
        if (roundId === 0) return this.title;
        const labels = ['', 'دور اول', 'دور دوم', 'دور سوم', 'دور چهارم'];
        const label = labels[roundId] || `دور ${roundId}`;
        if (!label) return this.title;
        return `${label} - ${this.title}`;
    }

    shouldShowNews() {
        return !!this.showNews;
    }

    shouldAutoStart() {
        return !!this.autoStart;
    }

    shouldShowTimerButton() {
        return !!this.showTimerButton;
    }

    // Timer module expects render() and optionally bindEvents(), onTimerComplete()
    render() {
        return `
            <div class="content-section">
                ${this.renderContent()}
            </div>
        `;
    }

    // To be implemented by subclasses
    renderContent() {
        throw new Error('renderContent() must be implemented by subclass');
    }

    // Optional: subclasses may override
    bindEvents() {}

    // Called by Timer when countdown ends
    onTimerComplete() {
        if (this.app && typeof this.app.onStageComplete === 'function') {
            this.app.onStageComplete(this);
        }
    }
}


