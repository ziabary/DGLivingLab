// News Module - Dynamic news loading and display
import { getNews, addNews } from './api.js';
import { showToast } from './toast.js';

export class NewsModule {
    constructor() {
        this.newsContainer = null;
        this.newsItems = {};
        this.customReporterNames = []; // Store custom reporter names separately
        this.currentIndex = 0; // no longer used for rotation, kept for compatibility
        this.intervalId = null;
        this.isRunning = false;
        this.speedPxPerSec = 100; // constant speed independent of items count
        this.rafId = null;
        this.lastTs = 0;
        // multi-lane state
        this.lanes = [];
        this.laneStates = [];
        this.currentRoundId = null;
        
        this.initializeElements();
        this.setupAddNewsModal();
        // Don't load mock news anymore - will be loaded from database via API
        // this.loadMockNews();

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

    setupAddNewsModal() {
        // Create modal HTML
        const modalHTML = `
            <div id="add-news-modal" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); z-index:10000; justify-content:center; align-items:center;">
                <div style="background:#1a1a2e; border-radius:15px; padding:2rem; max-width:500px; width:90%; box-shadow:0 10px 40px rgba(0,0,0,0.5);">
                    <h3 id="modal-reporter-name" style="color:#fff; margin-bottom:1rem; text-align:center;"></h3>
                    <textarea id="news-content-input" placeholder="متن خبر را وارد کنید..." style="width:100%; min-height:150px; padding:1rem; border-radius:10px; border:1px solid #444; background:#2a2a3e; color:#fff; font-family:inherit; font-size:1rem; resize:vertical;" dir="rtl"></textarea>
                    <div style="display:flex; gap:1rem; margin-top:1rem; justify-content:center;">
                        <button id="submit-news-btn" class="btn btn--primary" style="flex:1;">ثبت خبر</button>
                        <button id="cancel-news-btn" class="btn btn--secondary" style="flex:1;">انصراف</button>
                    </div>
                </div>
            </div>
        `;
        
        // Add modal to body
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Setup event listeners
        const modal = document.getElementById('add-news-modal');
        const submitBtn = document.getElementById('submit-news-btn');
        const cancelBtn = document.getElementById('cancel-news-btn');
        const input = document.getElementById('news-content-input');
        
        cancelBtn.addEventListener('click', () => {
            modal.style.display = 'none';
            input.value = '';
        });
        
        submitBtn.addEventListener('click', () => this.submitNews());
        
        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
                input.value = '';
            }
        });
    }

    showAddNewsModal(reporterName) {
        if (!this.currentRoundId) {
            showToast('لطفاً ابتدا دور بازی را شروع کنید', { type: 'error' });
            return;
        }
        
        const modal = document.getElementById('add-news-modal');
        const reporterNameEl = document.getElementById('modal-reporter-name');
        const input = document.getElementById('news-content-input');
        
        reporterNameEl.textContent = `افزودن خبر برای ${reporterName}`;
        modal.dataset.reporterName = reporterName;
        modal.style.display = 'flex';
        input.focus();
    }

    async submitNews() {
        const modal = document.getElementById('add-news-modal');
        const input = document.getElementById('news-content-input');
        const content = input.value.trim();
        const reporterName = modal.dataset.reporterName;
        
        if (!content) {
            showToast('لطفاً متن خبر را وارد کنید', { type: 'error' });
            return;
        }
        
        if (!this.currentRoundId) {
            showToast('خطا: شناسه دور یافت نشد', { type: 'error' });
            return;
        }
        
        try {
            const result = await addNews(this.currentRoundId, reporterName, content);
            
            if (result.success) {
                showToast('خبر با موفقیت ثبت شد', { type: 'success' });
                modal.style.display = 'none';
                input.value = '';
                
                // Reload news
                await this.loadNewsFromAPI(this.currentRoundId);
            } else {
                showToast('خطا در ثبت خبر: ' + result.error, { type: 'error' });
            }
        } catch (error) {
            console.error('Error submitting news:', error);
            showToast('خطا در ثبت خبر', { type: 'error' });
        }
    }

    // Mock API function - deprecated, now using real API
    async loadMockNews() {
        console.warn('loadMockNews is deprecated. Use loadNewsFromAPI instead.');
        try {
            // Simulate API call delay
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Mock per-lane news object - only used as fallback
            this.newsItems = {
                "خبرنگار ۱": ["هنوز خبری گزارش نکرده است"],
                "خبرنگار ۲": ["هنوز خبری گزارش نکرده است"],
                "خبرنگار ۳": ["هنوز خبری گزارش نکرده است"],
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
    // Real API function
    async loadNewsFromAPI(roundId) {
        try {
            if (!roundId) {
                console.warn('No round ID provided, skipping news load');
                return;
            }
            
            this.currentRoundId = roundId;
            console.log('🔍 Loading news for round:', roundId);
            
            const data = await getNews(roundId);
            
            if (!data || !data.success || !Array.isArray(data.news)) {
                throw new Error('Invalid news data');
            }
            
            console.log('✅ News loaded:', data.news);
            
            // If we have custom reporter names, use them; otherwise use names from API
            if (this.customReporterNames && this.customReporterNames.length > 0) {
                console.log('📰 Using custom reporter names for news items');
                // Map API news to custom reporter names by index
                const newNewsItems = {};
                this.customReporterNames.forEach((customName, index) => {
                    if (data.news[index]) {
                        newNewsItems[customName] = data.news[index].items.length > 0 ? 
                            data.news[index].items : 
                            ['هنوز خبری گزارش نکرده است'];
                    } else {
                        newNewsItems[customName] = [];
                    }
                });
                this.newsItems = newNewsItems;
            } else {
                console.log('📰 Using API reporter names for news items');
                // Convert array to object format using API names
                this.newsItems = {};
                data.news.forEach(reporter => {
                    this.newsItems[reporter.name] = reporter.items.length > 0 ? 
                        reporter.items : 
                        ['هنوز خبری گزارش نکرده است'];
                });
            }
            
            console.log('📰 Final newsItems keys:', Object.keys(this.newsItems));
            
            // Update display with reporter names
            this.updateDisplay();
            
        } catch (error) {
            console.error('❌ Error loading news from API:', error);
            // Keep current items on error
        }
    }

    updateDisplay() {
        if (!this.newsContainer) return;
        if (!this.lanes.length) return;
        // build each lane: ensure content width >= container, duplicate two groups
        this.laneStates = [];
        this.lanes.forEach((laneEl, laneIdx) => {
            // Use custom reporter names if available, otherwise fall back to newsItems keys or default
            const reporter = (this.customReporterNames && this.customReporterNames[laneIdx]) || 
                            Object.keys(this.newsItems)[laneIdx] || 
                            `خبرنگار ${laneIdx+1}`;
            const labelEl = laneEl.parentElement && laneEl.parentElement.querySelector('.news-label');
            if (labelEl) {
                labelEl.textContent = reporter;
                // Make label clickable
                labelEl.style.cursor = 'pointer';
                labelEl.style.textDecoration = 'underline';
                labelEl.title = 'برای افزودن خبر کلیک کنید';
                // Remove old listeners and add new one
                labelEl.onclick = () => this.showAddNewsModal(reporter);
            }
            // Try to get items using custom name first, then fallback to any matching key
            let itemsArr = [];
            if (this.newsItems[reporter]) {
                itemsArr = Array.isArray(this.newsItems[reporter]) ? this.newsItems[reporter] : [];
            } else {
                // Fallback: try to match by lane index in newsItems keys
                const itemKeys = Object.keys(this.newsItems);
                if (itemKeys[laneIdx]) {
                    itemsArr = Array.isArray(this.newsItems[itemKeys[laneIdx]]) ? this.newsItems[itemKeys[laneIdx]] : [];
                }
            }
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
    async refreshNews(roundId) {
        if (roundId) {
            this.currentRoundId = roundId;
        }
        await this.loadNewsFromAPI(this.currentRoundId);
        this.startNewsCycle();
    }

    // Destroy module
    destroy() {
        this.stopNewsCycle();
        this.newsItems = [];
        this.newsContainer = null;
    }
    
    // Update reporter names in the UI
    updateReporterNames(reporterNames) {
        console.log('🔄 Updating reporter names in news lanes:', reporterNames);
        
        // Store custom reporter names
        this.customReporterNames = reporterNames;
        console.log('💾 Stored custom reporter names:', this.customReporterNames);
        
        // Update newsItems to use custom names as keys (preserve existing news items)
        const oldNewsItems = { ...this.newsItems };
        const oldKeys = Object.keys(oldNewsItems);
        this.newsItems = {};
        
        reporterNames.forEach((name, index) => {
            if (name) {
                // If there's existing news at this index, preserve it
                const oldKey = oldKeys[index];
                if (oldKey && oldNewsItems[oldKey]) {
                    this.newsItems[name] = oldNewsItems[oldKey];
                } else {
                    this.newsItems[name] = [];
                }
            }
        });
        
        console.log('📰 Updated newsItems with custom names:', Object.keys(this.newsItems));
        
        // Update the display to reflect the new names
        this.updateDisplay();
        
        console.log('✅ Reporter names update complete');
    }
}

// Default export
export default NewsModule;
