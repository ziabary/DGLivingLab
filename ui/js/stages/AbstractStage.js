// AbstractStage - base class for all stages
export default class AbstractStage {
    constructor(options = {}) {
        this.app = null;
        this.durationMinutes = (options.durationMinutes ?? 0) * 60;
        this.title = options.title ?? '';
        this.showNews = options.showNews ?? true;
        this.autoStart = options.autoStart ?? false;
        this.roundIndex = options.roundIndex ?? null; // 0,1,2 or null
        this.showTimerButton = options.showTimerButton ?? true;
    }

    setApp(app) {
        this.app = app;
    }

    setRound(index) {
        this.roundIndex = index;
    }

    getDurationMinutes() {
        return this.durationMinutes;
    }

    getTitle() {
        return this.titleWithRound() || this.title;
    }

    titleWithRound() {
        if (this.roundIndex === null || this.roundIndex === undefined || this.roundIndex === 0) return this.title;
        const labels = ['', 'دور اول', 'دور دوم', 'دور سوم'];
        const label = labels[this.roundIndex] || '';
        if (!label) return this.title;
        return `${label} - ${this.title} `;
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


