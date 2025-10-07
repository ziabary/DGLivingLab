// News Module - Dynamic news loading and display
export class NewsModule {
    constructor() {
        this.newsContainer = null;
        this.newsItems = {};
        this.currentIndex = 0; // no longer used for rotation, kept for compatibility
        this.intervalId = null;
        this.isRunning = false;
        this.speedPxPerSec = 100; // constant speed independent of items count
        this.rafId = null;
        this.lastTs = 0;
        // multi-lane state
        this.lanes = [];
        this.laneStates = [];
        
        this.initializeElements();
        this.loadMockNews();

        // Recalculate on resize to keep speed constant and content continuous
        window.addEventListener('resize', () => {
            this.updateDisplay();
        });

        // Debounced resize observer for dynamic layout changes
        this._debounceTimer = null;
        const debounce = (fn) => {
            clearTimeout(this._debounceTimer);
            this._debounceTimer = setTimeout(fn, 100);
        };
        try {
            this.resizeObserver = new ResizeObserver(() => debounce(() => this.updateDisplay()));
        } catch (_) {
            this.resizeObserver = null;
        }
    }

    initializeElements() {
        this.newsContainer = document.getElementById('news-footer');
        if (!this.newsContainer) {
            console.error('News container not found');
            return;
        }
        this.lanes = Array.from(document.querySelectorAll('.news-content[data-lane]'));
        if (this.resizeObserver) {
            this.lanes.forEach((el) => this.resizeObserver.observe(el));
        }
    }

    // Mock API function - replace with real API call later
    async loadMockNews() {
        try {
            // Simulate API call delay
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Mock per-lane news object
            this.newsItems = {
                "مهران ضیابری": [],
                "علی‌اصغر قرتاصی": ["این یک خبر نممونه سن نابا قان ثکق نمکن","نش صثق صقتث ثقتاضقهجقعص۹۸ ص نقصممنصت صصق", "منتشنسنپدبهص صثخقاص تص صق صا فخصقه"],
                "مونا دریابادی": ["خبر ۱", "خبر ۲", "خبر ۳"],
            };
            this.updateDisplay();
        } catch (error) {
            console.error('Error loading news:', error);
            this.newsItems = {
                "خبرنگار ۱": ["خطا در اتصال به سرور اخبار"],
                "خبرنگار ۲": ["خطا در اتصال به سرور اخبار"],
                "خبرنگار ۳": ["خطا در اتصال به سرور اخبار"],
            };
            this.updateDisplay();
        }
    }
    // Real API function (mocked for now)
    async loadNewsFromAPI() {
        try {
            const response = await fetch('/api/news', { cache: 'no-store' });
            const data = await response.json();
            // Expected: { success: true, news: [ { name: string, items: string[] }, ... ] }
            if (!data || !data.success || !Array.isArray(data.news)) throw new Error('Invalid payload');
            const lanes = [];
            for (let i = 0; i < 3; i++) {
                const rep = data.news[i];
                const items = rep && Array.isArray(rep.items) && rep.items.length ? rep.items : ["هنوز خبری گزارش نکرده است"];
                lanes[i] = items;
                // Also update label if present
                const labelEl = document.querySelector(`.news-lane:nth-child(${i+1}) .news-label`);
                if (labelEl && rep && rep.name) labelEl.textContent = rep.name;
            }
            this.newsItems = lanes;
            this.updateDisplay();
            
        } catch (error) {
            console.error('API Error:', error);
            // Keep current items; do not overwrite smooth scroll
        }
    }

    updateDisplay() {
        if (!this.newsContainer) return;
        if (!this.lanes.length) return;
        // build each lane: ensure content width >= container, duplicate two groups
        this.laneStates = [];
        this.lanes.forEach((laneEl, laneIdx) => {
            const reporterNames = Object.keys(this.newsItems);
            const reporter = reporterNames[laneIdx] || `خبرنگار ${laneIdx+1}`;
            const labelEl = laneEl.parentElement && laneEl.parentElement.querySelector('.news-label');
            if (labelEl) labelEl.textContent = reporter;
            const itemsArr = Array.isArray(this.newsItems[reporter]) ? this.newsItems[reporter] : [];
            const containerW = laneEl.clientWidth || laneEl.offsetWidth || 0;
            if (!containerW) return; // layout not ready; will be retried by observer
            // If no items -> static message, no animation
            if (itemsArr.length === 0) {
                laneEl.innerHTML = `<span class=\"news-item\">هنوز خبری گزارش نکرده است</span>`;
                return;
            }

            // Build content and measure; add spacer if content narrower than container
            const core = itemsArr.map((t, i) => `<span class=\"news-item\">${t}</span>${i < itemsArr.length-1 ? '<span class=\"news-separator\">•</span>' : ''}`).join('');
            const measurer = document.createElement('span');
            measurer.style.visibility = 'hidden';
            measurer.style.position = 'absolute';
            measurer.style.whiteSpace = 'nowrap';
            measurer.innerHTML = core;
            laneEl.appendChild(measurer);
            const contentW = Math.ceil(measurer.getBoundingClientRect().width);
            laneEl.removeChild(measurer);
            const gap = 40;
            const needed = Math.max(0, containerW + gap - contentW);
            const spacer = needed > 0 ? `<span style=\"display:inline-block;width:${needed}px\"></span>` : '';
            const html = `<span class=\"news-line\" style=\"white-space:nowrap\">${core}${spacer}</span>`;

            laneEl.innerHTML = `<span class=\"news-group\">${html}</span><span class=\"news-group\">${html}</span>`;
            const groups = laneEl.querySelectorAll('.news-group');
            if (groups.length < 2) return;
            const g0 = groups[0];
            const g1 = groups[1];
            // Measure widths and initialize positions exactly one-after-another
            // Force a reflow to ensure accurate widths
            const w0 = Math.ceil(g0.getBoundingClientRect().width);
            const w1 = Math.ceil(g1.getBoundingClientRect().width);
            const state = { laneEl, groups: [g0, g1], x: [0, -w1], w: [w0, w1], containerW };
            g0.style.transform = 'translateX(0px)';
            g1.style.transform = `translateX(${-w1}px)`;
            this.laneStates.push(state);
        });
        // If we couldn't build any lane due to zero width, retry shortly
        if (!this.laneStates.length) {
            setTimeout(() => this.updateDisplay(), 100);
            return;
        }
        this.startMarquee();
    }

    startNewsCycle() {
        // Rotation not needed for continuous marquee; ensure display is up-to-date
        if (this.isRunning) return;
        this.isRunning = true;
        this.updateDisplay();
    }

    stopNewsCycle() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.isRunning = false;
    }

    // Add new news item
    addNewsItem(newsText) {
        this.newsItems.push(newsText);
        this.updateDisplay();
        
        // Restart cycle if it was stopped
        if (!this.isRunning) {
            this.startNewsCycle();
        }
    }

    // Remove news item by index
    removeNewsItem(index) {
        if (index >= 0 && index < this.newsItems.length) {
            this.newsItems.splice(index, 1);
            this.updateDisplay();
        }
    }

    // Get current news items
    getNewsItems() {
        return [...this.newsItems];
    }

    // Clear all news
    clearNews() {
        this.newsItems = [];
        this.updateDisplay();
    }

    startMarquee() {
        this.stopMarquee();
        this.lastTs = 0;
        const step = (ts) => {
            if (!this.newsContainer) return;
            if (this.lastTs === 0) this.lastTs = ts;
            const deltaMs = ts - this.lastTs;
            this.lastTs = ts;
            const deltaPx = (this.speedPxPerSec * deltaMs) / 1000;
            this.laneStates.forEach((st) => {
                // advance
                st.x[0] += deltaPx;
                st.x[1] += deltaPx;
                // when a group fully leaves right edge, move it to the left of the other group
                if (st.x[0] >= st.containerW) {
                    st.x[0] = Math.min(st.x[0], st.x[1]) - st.w[0];
                }
                if (st.x[1] >= st.containerW) {
                    st.x[1] = Math.min(st.x[0], st.x[1]) - st.w[1];
                }
                st.groups[0].style.transform = `translateX(${Math.floor(st.x[0])}px)`;
                st.groups[1].style.transform = `translateX(${Math.floor(st.x[1])}px)`;
            });
            this.rafId = window.requestAnimationFrame(step);
        };
        this.rafId = window.requestAnimationFrame(step);
    }

    stopMarquee() {
        if (this.rafId) {
            window.cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    buildLineHTML(items) {
        // Concatenate items with separators and pad to at least container width
        const parts = [];
        for (let i = 0; i < items.length; i++) {
            parts.push(`<span class=\"news-item\">${items[i]}</span>`);
            parts.push('<span class=\"news-separator\">•</span>');
        }
        const content = parts.join('');
        // Measure width
        const measurer = document.createElement('span');
        measurer.style.visibility = 'hidden';
        measurer.style.position = 'absolute';
        measurer.style.whiteSpace = 'nowrap';
        measurer.innerHTML = content;
        this.newsContainer.appendChild(measurer);
        const contentWidth = Math.ceil(measurer.getBoundingClientRect().width);
        this.newsContainer.removeChild(measurer);
        // Add spacer if needed
        const gap = 40; // px
        const required = Math.max(0, (this.newsContainer.clientWidth || 0) + gap - contentWidth);
        const spacer = required > 0 ? `<span style=\"display:inline-block;width:${required}px\"></span>` : '';
        return `<span class=\"news-line\" style=\"white-space:nowrap\">${content}${spacer}</span>`;
    }

    ensureTracks() {}

    clearTracks() {}

    applyTrackTransforms() {}

    // Refresh news from API
    async refreshNews() {
        await this.loadNewsFromAPI();
        this.startNewsCycle();
    }

    // Destroy module
    destroy() {
        this.stopNewsCycle();
        this.newsItems = [];
        this.newsContainer = null;
    }
}

// Default export
export default NewsModule;
