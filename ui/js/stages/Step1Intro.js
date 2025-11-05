import AbstractStage from './AbstractStage.js';
import showToast from '../toast.js';
import playSiren from '../siren.js';
import { getEventCards, generateStory, addParticipants, saveEventCard, saveStory, getPreviousStories, getPreviousApprovedProposals, getStep1State } from '../api.js';

export default class Step1Intro extends AbstractStage {
    constructor() {
        super({ durationMinutes: 10, title: `تعیین سناریو`, showNews: false, autoStart: true });
        this.events = [];
        this.selectedEventId = null;
        this.storyText = '';
        this.liveState = null; // For viewer mode
        this.pollInterval = null; // For polling live state in viewer mode
        this.lastStoryLength = 0; // Track story length to prevent re-render flicker
    }

    renderContent() {
        // Check if we're in viewer mode
        const isViewerMode = this.app?.isViewerMode || false;
        
        if (isViewerMode) {
            return this.renderViewerContent();
        }
        
        return `
        <style>
        #event-card-select{
            width: 50rem;
        }
        </style>
            <div class="content-section">
                <div class="${(this.app?.roundId ?? 0) === 1 ? 'hidden' : ''}">نقش‌های را جابه‌جا کنید. حاکمیت به خصوصی، خصوصی به پژوهشی و پژوهشی به حاکمیت</div>
                <div id="pre-story-content">
                <div class="form-section">
                    <label class="form-label">نتیجه قرعه‌کشی کارت واقعه:</label>
                    <select id="event-card-select" class="form-input">
                        <option value="">کارت واقعه انتخابی بر اساس قرعه‌کشی</option>
                    </select>
                </div>

                <div class="form-section">
                    <label class="form-label">اسامی خبرنگاران:</label>
                    <div class="form-group form-group--row">
                        <input type="text" class="form-input reporter-input" id="reporter-1" placeholder="نام خبرنگار ۱">
                        <input type="text" class="form-input reporter-input" id="reporter-2" placeholder="نام خبرنگار ۲">
                        <input type="text" class="form-input reporter-input" id="reporter-3" placeholder="نام خبرنگار ۳">
                    </div>
                </div>

                <div class="form-section">
                    <label class="form-label">اسامی نمایندگان افکار عمومی:</label>
                    <div class="form-group form-group--row">
                        <input type="text" class="form-input public-input" id="public-1" placeholder="نام نماینده ۱">
                        <input type="text" class="form-input public-input" id="public-2" placeholder="نام نماینده ۲">
                        <input type="text" class="form-input public-input" id="public-3" placeholder="نام نماینده ۳">
                    </div>
                </div>
                </div>

                <div class="form-section" id="story-section" style="flex-direction: column; align-items: center;">
                    <div style="display: flex; gap: 1rem; width: 100%; justify-content: center; flex-wrap: wrap; margin-bottom: 1rem;">
                        <button id="create-story-btn" class="btn btn--secondary" style="flex: 1; max-width: 400px; min-width: 250px;">ایجاد داستانک</button>
                        <button id="skip-story-btn" class="btn" style="flex: 1; max-width: 400px; min-width: 250px; background: linear-gradient(135deg, #ff8c00, #ff6b00); color: white;">
                            <i class="fas fa-forward"></i>
                            رد کردن و رفتن به مرحله بعد
                        </button>
                    </div>
                    <div id="story-output" style="display:none; margin-top:1.2rem; font-size:1.5rem; line-height:1.5; color:#fff; white-space:pre-wrap; text-align:justify;"></div>
                    <div style="margin-top:1.2rem; display:none; gap:1rem;" id="next-step-cta">
                        <button id="go-to-next-btn" class="btn">ورود به مرحله مذاکرات درون گروهی</button>
                        <button id="print-story-btn" class="btn btn--secondary">چاپ داستانک</button>
                    </div>
                </div>
            </div>
        `;
    }
    
    renderViewerContent() {
        const eventCard = this.liveState?.eventCard;
        const reporters = this.liveState?.reporters || [];
        const publics = this.liveState?.publics || [];
        
        return `
        <style>
        .viewer-step1 {
            display: flex;
            flex-direction: column;
            gap: 2rem;
            padding: 2rem;
        }
        .role-rotation-text {
            font-size: 1.8rem;
            text-align: center;
            color: #f39c12;
            margin-bottom: 2rem;
            padding: 1rem;
            background: rgba(243, 156, 18, 0.1);
            border-radius: 0.5rem;
        }
        .three-columns {
            display: flex;
            gap: 2rem;
            flex-wrap: wrap;
        }
        .viewer-card {
            flex: 1;
            min-width: 300px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 1rem;
            padding: 2rem;
            backdrop-filter: blur(10px);
            display: flex;
            flex-direction: column;
        }
        .card-title {
            font-size: 1.8rem;
            font-weight: bold;
            margin-bottom: 1.5rem;
            color: #f39c12;
            text-align: center;
        }
        .card-text {
            font-size: 1.4rem;
            line-height: 1.6;
            text-align: center;
            margin-bottom: 1.5rem;
            flex: 1;
            color: #fff;
        }
        .card-scores {
            display: flex;
            justify-content: space-around;
            gap: 1rem;
            margin-top: auto;
        }
        .score-item {
            text-align: center;
            flex: 1;
        }
        .score-label {
            font-size: 1.2rem;
            color: #bdc3c7;
            margin-bottom: 0.5rem;
        }
        .score-value {
            font-size: 2.5rem;
            font-weight: bold;
            color: #27ae60;
        }
        .participant-group {
            flex: 1;
            min-width: 250px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 1rem;
            padding: 1.5rem;
            backdrop-filter: blur(10px);
        }
        .participant-title {
            font-size: 1.8rem;
            font-weight: bold;
            margin-bottom: 1rem;
            color: #3498db;
            text-align: center;
        }
        .participant-list {
            display: flex;
            flex-direction: column;
            gap: 0.8rem;
        }
        .participant-name {
            font-size: 1.5rem;
            padding: 0.8rem;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 0.5rem;
            text-align: center;
            color: #fff;
        }
        .empty-state {
            font-size: 1.5rem;
            color: #95a5a6;
            text-align: center;
            padding: 2rem;
        }
        .story-section {
            margin-top: 2rem;
            padding: 2rem;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 1rem;
            backdrop-filter: blur(10px);
        }
        .story-title {
            font-size: 2rem;
            font-weight: bold;
            color: #3498db;
            margin-bottom: 1.5rem;
            text-align: center;
        }
        .story-content {
            font-size: 1.2rem;
            line-height: 1.4;
            color: #ecf0f1;
            text-align: justify;
        }
        .story-content h1, .story-content h2, .story-content h3 {
            color: #3498db;
            margin: 1.5rem 0 1rem 0;
        }
        .story-content p {
            margin-bottom: 1rem;
        }
        .story-content strong {
            color: #f39c12;
        }
        .story-loading {
            color: #95a5a6;
            font-style: italic;
            text-align: center;
        }
        </style
        <div class="viewer-step1">
            ${(this.app?.roundId ?? 0) >= 2 ? '<div class="role-rotation-text">نقش‌های را جابه‌جا کنید. حاکمیت به خصوصی، خصوصی به پژوهشی و پژوهشی به حاکمیت</div>' : ''}
            
            <div class="three-columns">
                ${eventCard ? `
                <div class="viewer-card">
                    <div class="card-title">🎴 کارت واقعه: ${eventCard.id}</div>
                    <div class="card-text">${eventCard.text || 'متن کارت'}</div>
                    <div class="card-scores">
                        <div class="score-item">
                            <div class="score-label">نوآوری و<br>  توسعه </div>
                            <div class="score-value" dir=ltr>${eventCard.impact_innovation || 0}</div>
                        </div>
                        <div class="score-item">
                            <div class="score-label">عدالت و <br/>حریم خصوصی</div>
                            <div class="score-value" dir=ltr>${eventCard.impact_justice || 0}</div>
                        </div>
                        <div class="score-item">
                            <div class="score-label">پایداری و<br/> امنیت ملی</div>
                            <div class="score-value" dir=ltr>${eventCard.impact_sustainability || 0}</div>
                        </div>
                    </div>
                </div>
                ` : '<div class="viewer-card"><div class="empty-state">در انتظار انتخاب کارت واقعه...</div></div>'}
                
                <div class="participant-group">
                    <div class="participant-title">👥 خبرنگاران</div>
                    <div class="participant-list">
                        ${reporters.length > 0 ? reporters.map(name => `
                            <div class="participant-name">${name}</div>
                        `).join('') : '<div class="empty-state">در انتظار اسامی...</div>'}
                    </div>
                </div>
                
                <div class="participant-group">
                    <div class="participant-title">🗣️ نمایندگان افکار عمومی</div>
                    <div class="participant-list">
                        ${publics.length > 0 ? publics.map(name => `
                            <div class="participant-name">${name}</div>
                        `).join('') : '<div class="empty-state">در انتظار اسامی...</div>'}
                    </div>
                </div>
            </div>
            
            <!-- Story section below the cards -->
            <div class="story-section">
                <div class="story-title">📖 داستانک</div>
                <div class="story-content" id="viewer-story-content">
                    ${this.liveState?.story ? 
                        (typeof marked !== 'undefined' && typeof marked.parse === 'function' ? 
                            marked.parse(this.liveState.story) : 
                            this.liveState.story
                        ) : 
                        '<div class="story-loading">در انتظار داستانک...</div>'
                    }
                </div>
            </div>
        </div>
        `;
    }

    bindEvents() {
        console.log('🔍 [DEBUG] Step1Intro bindEvents called');
        
        // Check if viewer mode
        const isViewerMode = this.app?.isViewerMode || false;
        
        if (isViewerMode) {
            // Viewer mode: Data comes from comprehensive /api/viewer-state endpoint
            // No need for stage-level polling - the app-level polling handles everything
            console.log('📺 [VIEWER] Step1Intro in viewer mode - data comes from comprehensive endpoint');
            return;
        }
        
        // Control panel mode: load event cards and set up handlers
        // Load event cards from API
        this.loadEventCards().then(() => this.populateSelect());

        const selectEl = document.getElementById('event-card-select');
        if (selectEl) {
            selectEl.addEventListener('change', async () => {
                this.selectedEventId = selectEl.value ? parseInt(selectEl.value, 10) : null;
                const evt = this.events.find(e => e.id === this.selectedEventId);
                
                // Auto-save selected card
                if (this.selectedEventId) {
                    const roundId = this.app?.dbRoundId || 1;
                    await saveEventCard(roundId, this.selectedEventId);
                    console.log('✅ Event card auto-saved:', this.selectedEventId);
                }
            });
        }
        
        // Add onBlur handlers for reporter inputs
        for (let i = 1; i <= 3; i++) {
            const input = document.getElementById(`reporter-${i}`);
            if (input) {
                input.addEventListener('blur', () => this.autoSaveParticipants());
            }
        }
        
        // Add onBlur handlers for public inputs
        for (let i = 1; i <= 3; i++) {
            const input = document.getElementById(`public-${i}`);
            if (input) {
                input.addEventListener('blur', () => this.autoSaveParticipants());
            }
        }

        // Skip story button
        const skipBtn = document.getElementById('skip-story-btn');
        console.log('🔍 [DEBUG] Skip button found:', !!skipBtn);
        if (skipBtn) {
            skipBtn.addEventListener('click', async () => {
                console.log('🔍 [DEBUG] Skip button clicked!');
                await this.skipToNextStage();
            });
            console.log('✅ [DEBUG] Skip button event listener added');
        } else {
            console.error('❌ [DEBUG] Skip button NOT found in DOM!');
        }

        const createBtn = document.getElementById('create-story-btn');
        if (createBtn) {
            createBtn.addEventListener('click', async () => {
                // Validate event selection (1-20)
                if (!this.selectedEventId || this.selectedEventId < 1 || this.selectedEventId > 20) {
                    showToast('لطفاً یک کارت واقعه بین ۱ تا ۲۰ انتخاب کنید', { type: 'error' });
                    return;
                }

                // Validate reporter names
                const reporters = [
                    document.getElementById('reporter-1')?.value?.trim() || '',
                    document.getElementById('reporter-2')?.value?.trim() || '',
                    document.getElementById('reporter-3')?.value?.trim() || '',
                ].filter(name => name.length > 0);

                if (reporters.length < 3) {
                    showToast('لطفاً نام همه خبرنگاران را وارد کنید', { type: 'error' });
                    return;
                }

                // Validate public representative names
                const publics = [
                    document.getElementById('public-1')?.value?.trim() || '',
                    document.getElementById('public-2')?.value?.trim() || '',
                    document.getElementById('public-3')?.value?.trim() || '',
                ].filter(name => name.length > 0);

                if (publics.length < 3) {
                    showToast('لطفاً نام همه نمایندگان افکار عمومی را وارد کنید', { type: 'error' });
                    return;
                }

                const payload = {
                    eventId: this.selectedEventId,
                    reporters: [
                        document.getElementById('reporter-1')?.value || '',
                        document.getElementById('reporter-2')?.value || '',
                        document.getElementById('reporter-3')?.value || '',
                    ],
                    publics: [
                        document.getElementById('public-1')?.value || '',
                        document.getElementById('public-2')?.value || '',
                        document.getElementById('public-3')?.value || '',
                    ],
                };
                await this.createStory(payload);
            });
        }
    }

    async loadEventCards() {
        try {
            // Check if we're in review mode
            if (this.app?.isReviewMode) {
                console.log("Review mode: Loading existing data instead of fresh API data");
                await this.loadExistingData();
                return;
            }
            
            console.log("Loading event cards from API...");
            const result = await getEventCards();
            
            if (result.success && result.data) {
                // Transform API data to match expected format
                this.events = result.data.map(card => ({
                    id: card.id,
                    summary: card.short || card.text?.substring(0, 50) + '...',
                    text: card.text,
                    scores: { 
                        justice: card.justice || 1, 
                        innovation: card.innovation || 1, 
                        sustainability: card.sustainability || 1 
                    }
                }));
                console.log(`Loaded ${this.events.length} event cards from API`);
            } else {
                console.error("Failed to load event cards:", result.error);
                showToast('خطا در بارگذاری کارت‌های واقعه', { type: 'error' });
                // Fallback to empty array
                this.events = [];
            }
        } catch (error) {
            console.error("Error loading event cards:", error);
            showToast('خطا در بارگذاری کارت‌های واقعه', { type: 'error' });
            this.events = [];
        }
    }

    async loadExistingData() {
        try {
            console.log("Loading existing Step1 data for review mode...");
            
            // Get the current round number for this step
            const roundNumber = this.app?.roundId || 1;
            console.log("Loading data for round:", roundNumber);
            
            // Load existing Step1 state
            const result = await getStep1State(roundNumber);
            
            if (result.success && result.data) {
                const data = result.data;
                console.log("Loaded existing Step1 data:", data);
                
                // Load event cards first (without review mode check)
                console.log("Loading event cards for review mode...");
                const eventCardsResult = await getEventCards();
                
                if (eventCardsResult.success && eventCardsResult.data) {
                    this.events = eventCardsResult.data.map(card => ({
                        id: card.id,
                        summary: card.short || card.text?.substring(0, 50) + '...',
                        text: card.text,
                        scores: { 
                            justice: card.justice || 1, 
                            innovation: card.innovation || 1, 
                            sustainability: card.sustainability || 1 
                        }
                    }));
                    console.log(`Loaded ${this.events.length} event cards for review`);
                }
                
                // Set the selected event card if it exists
                if (data.eventCard) {
                    this.selectedEventId = data.eventCard.id;
                    console.log("Set selected event card:", data.eventCard);
                }
                
                // Store participants data for later use in updateUI
                this.loadedReporters = data.reporters || [];
                this.loadedPublics = data.publics || [];
                
                console.log("Stored reporters:", this.loadedReporters);
                console.log("Stored publics:", this.loadedPublics);
                
                // Update the UI to show the loaded data (with a small delay to ensure DOM is ready)
                setTimeout(() => {
                    this.updateUI();
                }, 100);
                
            } else {
                console.log("No existing Step1 data found, loading fresh data");
                // Fallback to loading fresh data (without review mode check)
                const fallbackResult = await getEventCards();
                if (fallbackResult.success && fallbackResult.data) {
                    this.events = fallbackResult.data.map(card => ({
                        id: card.id,
                        summary: card.short || card.text?.substring(0, 50) + '...',
                        text: card.text,
                        scores: { 
                            justice: card.justice || 1, 
                            innovation: card.innovation || 1, 
                            sustainability: card.sustainability || 1 
                        }
                    }));
                }
            }
        } catch (error) {
            console.error("Error loading existing data:", error);
            // Fallback to loading fresh data (without review mode check)
            const errorFallbackResult = await getEventCards();
            if (errorFallbackResult.success && errorFallbackResult.data) {
                this.events = errorFallbackResult.data.map(card => ({
                    id: card.id,
                    summary: card.short || card.text?.substring(0, 50) + '...',
                    text: card.text,
                    scores: { 
                        justice: card.justice || 1, 
                        innovation: card.innovation || 1, 
                        sustainability: card.sustainability || 1 
                    }
                }));
            }
        }
    }

    updateUI() {
        console.log("Updating UI with loaded data...");
        
        // Update the event card select
        this.populateSelect();
        
        // Set the selected event card
        if (this.selectedEventId) {
            const selectEl = document.getElementById('event-card-select');
            if (selectEl) {
                selectEl.value = this.selectedEventId;
                console.log("Set event card select to:", this.selectedEventId);
            } else {
                console.log("Event card select element not found");
            }
        }
        
        // Set reporter names
        const reporterInputs = ['reporter-1', 'reporter-2', 'reporter-3'];
        reporterInputs.forEach((inputId, index) => {
            const input = document.getElementById(inputId);
            console.log(`Looking for ${inputId}:`, input ? 'found' : 'not found');
            if (input && this.loadedReporters && this.loadedReporters[index]) {
                input.value = this.loadedReporters[index];
                console.log(`Set ${inputId} to:`, this.loadedReporters[index]);
            }
        });
        
        // Set public names
        const publicInputs = ['public-1', 'public-2', 'public-3'];
        publicInputs.forEach((inputId, index) => {
            const input = document.getElementById(inputId);
            console.log(`Looking for ${inputId}:`, input ? 'found' : 'not found');
            if (input && this.loadedPublics && this.loadedPublics[index]) {
                input.value = this.loadedPublics[index];
                console.log(`Set ${inputId} to:`, this.loadedPublics[index]);
            }
        });
    }

    populateSelect() {
        const selectEl = document.getElementById('event-card-select');
        if (!selectEl) return;
        selectEl.innerHTML = '<option value="">کارت واقعه انتخابی بر اساس قرعه‌کشی</option>';
        for (const evt of this.events) {
            const opt = document.createElement('option');
            opt.value = String(evt.id);
            opt.textContent = `واقعه ${evt.id} - ${evt.summary}`;
            selectEl.appendChild(opt);
        }
    }

    async createStory(payload) {
        const btn = document.getElementById('create-story-btn');
        const skipBtn = document.getElementById('skip-story-btn');
        const loading = document.getElementById('story-loading');
        const output = document.getElementById('story-output');
        const nextCta = document.getElementById('next-step-cta');
        const preStory = document.getElementById('pre-story-content');
        
        try {
            // Hide UI elements immediately when generation starts
            if (btn) btn.style.display = 'none';
            if (skipBtn) skipBtn.style.display = 'none';
            if (loading) loading.style.display = '';
            if (preStory) preStory.style.display = 'none';
            
            console.log('Generating story with payload:', payload);
            
            // Get dbRoundId from app state (database primary key)
            const dbRoundId = this.app?.dbRoundId;
            const roundId = this.app?.roundId ?? 1; // Logical round
            const labId = this.app?.labId || 1;
            
            if (!dbRoundId) {
                console.error('❌ [Step1] No dbRoundId available');
                showToast('خطا در دریافت شناسه دور', { type: 'error' });
                return;
            }
            
            // Fetch previous stories if this is not the first round
            let previousStories = null;
            if (roundId > 1) {
                console.log('📚 [DEBUG] Fetching previous stories for dbRoundId:', dbRoundId);
                const storiesResult = await getPreviousStories(roundId);
                if (storiesResult.success && storiesResult.data && storiesResult.data.length > 0) {
                    previousStories = storiesResult.data.map(s => 
                        `دور ${s.round_number} (${s.stage}): ${s.story_text}`
                    ).join('\n\n---\n\n');
                    console.log('✅ [DEBUG] Previous stories loaded:', previousStories.substring(0, 200) + '...');
                } else {
                    console.warn('⚠️ [DEBUG] No previous stories found');
                }
            }
            
            // Fetch previous approved proposals if this is not the first round
            let prevApprovedProposals = null;
            if (roundId > 1) {
                console.log('📋 [DEBUG] Fetching previous approved proposals for lab:', labId);
                const proposalsResult = await getPreviousApprovedProposals(labId);
                if (proposalsResult.success && proposalsResult.data && proposalsResult.data.length > 0) {
                    // Group by round
                    const groupedProposals = proposalsResult.data.reduce((acc, p) => {
                        const key = `دور ${p.round_number}`;
                        if (!acc[key]) acc[key] = [];
                        acc[key].push(`- مصوبه ${p.proposal_id}: ${p.proposal_text || p.proposal_short} (نوآوری: ${p.score_innovation}, عدالت: ${p.score_justice}, پایداری: ${p.score_sustainability})`);
                        return acc;
                    }, {});
                    
                    prevApprovedProposals = Object.entries(groupedProposals).map(([round, props]) => 
                        `${round}:\n${props.join('\n')}`
                    ).join('\n\n');
                    
                    console.log('✅ [DEBUG] Previous approved proposals loaded:', prevApprovedProposals);
                } else {
                    console.warn('⚠️ [DEBUG] No previous approved proposals found');
                }
            }
            
            // Show output area and start streaming
            if (output) {
                output.style.display = '';
                output.className = 'story-output';
                output.textContent = 'در حال تولید داستانک...';
            }
            
            // Prepare the data to send
            const storyRequest = {
                roundNumber: roundId, // roundId is logical round (1, 2, 3)
                stage: 'step2intro',
                eventCardId: payload.eventId,
                impactCardId: null, // Not available in step2intro
                newlyApprovedProposals: null, // Not available in step2intro
                prevApprovedProposals: prevApprovedProposals,
                previousStories: previousStories,
                reporters: payload.reporters.filter(Boolean),
                publics: payload.publics.filter(Boolean),
                roundId: dbRoundId // Database primary key for saving to database
            };
            
            console.log('🚀 [DEBUG] Sending story generation request with:');
            console.log('  - Round:', storyRequest.roundNumber);
            console.log('  - Event Card ID:', storyRequest.eventCardId);
            console.log('  - Previous Stories:', previousStories ? 'Yes (' + previousStories.length + ' chars)' : 'No');
            console.log('  - Previous Approved Proposals:', prevApprovedProposals ? 'Yes (' + prevApprovedProposals.length + ' chars)' : 'No');
            
            // Call the Grok API to generate the story with streaming
            const result = await generateStory(storyRequest, async (chunk) => {
                // Update the output with each chunk as it arrives
                console.log('🎭 [DEBUG] onChunk called with chunk length:', chunk.length);
                console.log('🎭 [DEBUG] Chunk content preview:', chunk.substring(0, 100) + '...');
                
                if (output) {
                    // Render markdown as HTML using marked.js
                    if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
                        output.innerHTML = marked.parse(chunk);
                    } else {
                        // Fallback to plain text if marked is not available
                        output.textContent = chunk;
                    }
                    // Auto-scroll to bottom to show latest content
                    output.scrollTop = output.scrollHeight;
                    console.log('🎭 [DEBUG] Updated output element');
                } else {
                    console.error('❌ [DEBUG] Output element not found!');
                }
                
                // Save chunk to database immediately for viewer streaming
                try {
                    await saveStory(dbRoundId, 'step2intro', chunk);
                    console.log('💾 [DEBUG] Chunk saved to database for streaming');
                } catch (error) {
                    console.error('❌ [DEBUG] Failed to save chunk:', error);
                }
            });
            
            if (result.success) {
                this.storyText = result.data;
                showToast('داستانک با موفقیت تولید شد', { type: 'success' });
                
                // Save story to database
                console.log('💾 [DEBUG] Saving story to database...');
                const saveStoryResult = await saveStory(dbRoundId, 'step2intro', result.data);
                if (saveStoryResult.success) {
                    console.log('✅ [DEBUG] Story saved successfully');
                } else {
                    console.error('❌ [DEBUG] Failed to save story:', saveStoryResult.error);
                }
                
                // Save event card to database
                console.log('🔍 [DEBUG] Saving event card to database...');
                const eventCardResult = await saveEventCard(dbRoundId, payload.eventId);
                if (eventCardResult.success) {
                    console.log('✅ [DEBUG] Event card saved successfully');
                } else {
                    console.error('❌ [DEBUG] Failed to save event card:', eventCardResult.error);
                }
                
                // Save participants to database
                console.log('🔍 [DEBUG] Saving participants to database...');
                const participantsResult = await addParticipants(
                    dbRoundId, 
                    payload.reporters.filter(Boolean), 
                    payload.publics.filter(Boolean)
                );
                
                if (participantsResult.success) {
                    console.log('✅ [DEBUG] Participants saved successfully');
                } else {
                    console.error('❌ [DEBUG] Failed to save participants:', participantsResult.error);
                    showToast('خطا در ذخیره اسامی: ' + participantsResult.error, { type: 'warning' });
                }
                
                // Initialize news module with reporter names and round ID
                if (this.app && this.app.newsModule) {
                    // Set up the news items with reporter names
                    this.app.newsModule.newsItems = {};
                    payload.reporters.forEach((name) => {
                        if (name) {
                            this.app.newsModule.newsItems[name] = ['هنوز خبری گزارش نکرده است'];
                        }
                    });
                    // Load news from API for current round
                    this.app.newsModule.loadNewsFromAPI(dbRoundId);
                }
            } else {
                console.error('Story generation failed:', result.error);
                showToast('خطا در تولید داستانک: ' + result.error, { type: 'error' });
                if (btn) btn.style.display = '';
                if (skipBtn) skipBtn.style.display = '';
                if (preStory) preStory.style.display = ''; // Show pre-story again on error
                return;
            }
            
            if (loading) loading.style.display = 'none';
            if (nextCta) nextCta.style.display = '';

            // Set up navigation buttons
            const goBtn = document.getElementById('go-to-next-btn');
            const printBtn = document.getElementById('print-story-btn');
            
            if (goBtn) {
                goBtn.addEventListener('click', async () => {
                    if (this.app && typeof this.app.gotoStage === 'function') {
                        const Step2Internal = (await import('./Step2Internal.js')).default;
                        this.app.gotoStage(new Step2Internal());
                    }
                });
            }
            
            if (printBtn) {
                printBtn.addEventListener('click', () => {
                    try {
                        const text = (document.getElementById('story-output')?.textContent || '').trim();
                        const w = window.open('', '_blank');
                        if (w) {
                            w.document.write(`<!doctype html><html><head><meta charset='utf-8'><title>چاپ داستانک</title><style>body{font-family: 'IranSansX', sans-serif; direction: rtl; text-align: center; padding:2rem; font-size:2.5rem; line-height:1.8;}</style></head><body>${text.replace(/\n/g,'<br>')}</body></html>`);
                            w.document.close();
                            w.focus();
                            w.print();
                        }
                    } catch (e) { 
                        console.error('Print error:', e);
                    }
                });
            }
        } catch (error) {
            console.error('Story generation failed:', error);
            showToast('خطا در تولید داستانک', { type: 'error' });
            if (loading) loading.style.display = 'none';
            if (btn) btn.style.display = '';
            if (skipBtn) skipBtn.style.display = '';
            if (preStory) preStory.style.display = ''; // Show pre-story again on error
        }
    }

    async skipToNextStage() {
        try {
            console.log('🚀 [DEBUG] skipToNextStage called');
            
            // Get dbRoundId from app state
            const dbRoundId = this.app?.dbRoundId;
            const roundId = this.app?.roundId ?? 1;
            if (!dbRoundId) {
                console.error('❌ [Step1] No dbRoundId available');
                showToast('خطا در دریافت شناسه دور', { type: 'error' });
                return;
            }
            console.log('🔍 [DEBUG] Using dbRoundId:', dbRoundId, 'roundId:', roundId);
            
            // Save event card if selected
            if (this.selectedEventId) {
                console.log('🔍 [DEBUG] Saving event card:', this.selectedEventId);
                const eventCardResult = await saveEventCard(dbRoundId, this.selectedEventId);
                if (eventCardResult.success) {
                    console.log('✅ [DEBUG] Event card saved successfully');
                } else {
                    console.error('❌ [DEBUG] Failed to save event card:', eventCardResult.error);
                }
            }
            
            // Validate and save reporter names if entered
            const reporters = [
                document.getElementById('reporter-1')?.value?.trim() || '',
                document.getElementById('reporter-2')?.value?.trim() || '',
                document.getElementById('reporter-3')?.value?.trim() || '',
            ].filter(name => name.length > 0);

            const publics = [
                document.getElementById('public-1')?.value?.trim() || '',
                document.getElementById('public-2')?.value?.trim() || '',
                document.getElementById('public-3')?.value?.trim() || '',
            ].filter(name => name.length > 0);

            console.log('📝 [DEBUG] Reporters:', reporters);
            console.log('📝 [DEBUG] Publics:', publics);

            // Save participants if names were entered
            if (reporters.length > 0 || publics.length > 0) {
                console.log('🔍 [DEBUG] Saving participants before skipping...');
                const participantsResult = await addParticipants(
                    dbRoundId, 
                    reporters, 
                    publics
                );
                
                if (participantsResult.success) {
                    console.log('✅ [DEBUG] Participants saved successfully');
                    
                    // Initialize news module with reporter names
                    if (this.app && this.app.newsModule && reporters.length > 0) {
                        this.app.newsModule.newsItems = {};
                        reporters.forEach((name) => {
                            if (name) {
                                this.app.newsModule.newsItems[name] = ['هنوز خبری گزارش نکرده است'];
                            }
                        });
                        this.app.newsModule.loadNewsFromAPI(dbRoundId);
                    }
                } else {
                    console.warn('⚠️ [DEBUG] Failed to save participants:', participantsResult.error);
                }
            }

            // Navigate to Step2Internal
            if (this.app && typeof this.app.gotoStage === 'function') {
                const Step2Internal = (await import('./Step2Internal.js')).default;
                showToast('رفتن به مرحله مذاکرات درون گروهی...', { type: 'success' });
                this.app.gotoStage(new Step2Internal());
            }
        } catch (error) {
            console.error('❌ [DEBUG] Error skipping to next stage:', error);
            showToast('خطا در رفتن به مرحله بعد', { type: 'error' });
        }
    }

    // Override to prevent auto-advance; play siren only
    onTimerComplete() {
        playSiren();
        // Do NOT call super.onTimerComplete(); stay on this stage
    }
    
    // Auto-save participants when inputs change
    async autoSaveParticipants() {
        try {
            const reporters = [
                document.getElementById('reporter-1')?.value?.trim() || '',
                document.getElementById('reporter-2')?.value?.trim() || '',
                document.getElementById('reporter-3')?.value?.trim() || '',
            ];
            
            const publics = [
                document.getElementById('public-1')?.value?.trim() || '',
                document.getElementById('public-2')?.value?.trim() || '',
                document.getElementById('public-3')?.value?.trim() || '',
            ];
            
            // Only save if at least one field is not empty
            if (reporters.some(r => r) || publics.some(p => p)) {
                // Use dbRoundId (database primary key) for saving
                // dbRoundId comes from server and is the correct database ID for queries
                const dbRoundId = this.app?.dbRoundId;
                if (!dbRoundId) {
                    console.warn('⚠️ [Step1] No dbRoundId available, skipping auto-save');
                    return;
                }
                console.log('💾 [Step1] Auto-saving participants to dbRoundId:', dbRoundId, '(roundId:', this.app?.roundId, 'stepId:', this.app?.stepId, ')');
                console.log('💾 [Step1] Reporters:', reporters, 'Publics:', publics);
                const result = await addParticipants(dbRoundId, reporters, publics);
                if (result.success) {
                    console.log('✅ [Step1] Participants auto-saved to database');
                } else {
                    console.error('❌ [Step1] Failed to save participants:', result.error);
                }
            }
        } catch (error) {
            console.error('❌ [Step1] Error auto-saving participants:', error);
        }
    }
    
    // Start polling for live state (viewer mode)
    startPolling() {
        // Initial fetch
        this.fetchLiveState();
        
        // Poll every 2 seconds
        this.pollInterval = setInterval(() => {
            this.fetchLiveState();
        }, 2000);
        
        console.log('✅ Started polling Step1 live state');
    }
    
    // Stop polling
    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
            console.log('🛑 Stopped polling Step1 live state');
        }
    }
    
    // Fetch live state from server
    async fetchLiveState() {
        try {
            const roundId = this.app?.roundId ?? 1; // Logical round
            console.log('🔍 [VIEWER] Fetching Step1 state for roundId:', roundId);
            const result = await getStep1State(roundId);
            
            console.log('🔍 [VIEWER] Received Step1 state:', result);
            
            if (result.success && result.data) {
                // Separate story from other data to check what changed
                const { story: newStory, ...newDataWithoutStory } = result.data;
                const { story: oldStory, ...oldDataWithoutStory } = this.liveState || {};
                
                // Check if cards/participants changed (excluding story)
                const cardsOrParticipantsChanged = JSON.stringify(oldDataWithoutStory) !== JSON.stringify(newDataWithoutStory);
                
                // Check if story changed
                const storyChanged = newStory !== oldStory;
                const storyLength = newStory ? newStory.length : 0;
                
                console.log('🔍 [VIEWER] Cards/Participants changed:', cardsOrParticipantsChanged);
                console.log('🔍 [VIEWER] Story changed:', storyChanged, 'Length:', storyLength, 'Last:', this.lastStoryLength);
                
                if (cardsOrParticipantsChanged) {
                    // Cards or participants changed - do full re-render
                    console.log('🔄 [VIEWER] Cards/Participants updated, re-rendering...');
                    this.liveState = result.data;
                    this.lastStoryLength = storyLength;
                    
                    const contentArea = document.querySelector('.timer-content');
                    if (contentArea) {
                        contentArea.innerHTML = this.renderViewerContent();
                        console.log('✅ [VIEWER] Content re-rendered');
                        
                        // Only auto-scroll if story exists
                        if (newStory) {
                            setTimeout(() => {
                                contentArea.scrollTop = contentArea.scrollHeight;
                                console.log('📜 [VIEWER] Auto-scrolled to show story');
                            }, 100);
                        }
                    }
                } else if (storyChanged && storyLength > this.lastStoryLength) {
                    // Only story changed and it grew - update story content without full re-render
                    console.log('📖 [VIEWER] Story streaming update (smooth update, no re-render)');
                    this.liveState = result.data;
                    this.lastStoryLength = storyLength;
                    
                    const storyContent = document.getElementById('viewer-story-content');
                    if (storyContent && newStory) {
                        // Render markdown as HTML
                        if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
                            storyContent.innerHTML = marked.parse(newStory);
                        } else {
                            storyContent.textContent = newStory;
                        }
                        
                        // Auto-scroll to show new content
                        const timerContent = document.querySelector('.timer-content');
                        if (timerContent) {
                            timerContent.scrollTop = timerContent.scrollHeight;
                            console.log('📜 [VIEWER] Auto-scrolled to show new story content');
                        }
                    }
                }
            }
        } catch (error) {
            console.error('❌ [VIEWER] Error fetching Step1 live state:', error);
        }
    }
    
    // Update from comprehensive viewer state (called by app.js)
    updateFromViewerState(viewerState) {
        console.log('📺 [Step1] Updating from viewer state');
        console.log('  - story:', viewerState.story ? `${viewerState.story.substring(0, 50)}...` : 'null');
        console.log('  - eventCard:', viewerState.eventCard ? 'present' : 'null');
        console.log('  - reporters:', viewerState.reporters);
        console.log('  - publics:', viewerState.publics);
        
        // Check if story changed
        const oldStory = this.liveState?.story || '';
        const newStory = viewerState.story || '';
        const storyChanged = oldStory !== newStory;
        
        // Check if event card, reporters, or publics changed
        const eventCardChanged = JSON.stringify(this.liveState?.eventCard) !== JSON.stringify(viewerState.eventCard);
        const reportersChanged = JSON.stringify(this.liveState?.reporters) !== JSON.stringify(viewerState.reporters);
        const publicsChanged = JSON.stringify(this.liveState?.publics) !== JSON.stringify(viewerState.publics);
        
        // Check if this is first time (no previous state)
        const isFirstUpdate = !this.liveState || Object.keys(this.liveState).length === 0;
        
        // Update live state
        this.liveState = {
            story: viewerState.story,
            eventCard: viewerState.eventCard,
            reporters: viewerState.reporters,
            publics: viewerState.publics
        };
        
        // If in viewer mode, re-render if needed
        if (this.app?.isViewerMode) {
            const contentArea = document.querySelector('.timer-content');
            if (!contentArea) return;
            
            // Full re-render if first update or if event card, reporters, or publics changed
            if (isFirstUpdate || eventCardChanged || reportersChanged || publicsChanged) {
                console.log('📺 [Step1] Participants or event card changed, full re-render');
                contentArea.innerHTML = this.renderViewerContent();
                
                // Auto-scroll if story exists
                if (newStory) {
                    setTimeout(() => {
                        contentArea.scrollTop = contentArea.scrollHeight;
                    }, 100);
                }
            }
            // Just update story if only story changed (smooth streaming)
            else if (storyChanged) {
                console.log('📺 [Step1] Story updated (streaming)');
                const storyContent = document.getElementById('viewer-story-content');
                if (storyContent && newStory) {
                    // Render markdown as HTML
                    if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
                        storyContent.innerHTML = marked.parse(newStory);
                    } else {
                        storyContent.textContent = newStory;
                    }
                    
                    // Auto-scroll
                    contentArea.scrollTop = contentArea.scrollHeight;
                } else if (!storyContent && newStory) {
                    // Element doesn't exist yet, do full render
                    console.log('📺 [Step1] Story content element not found, doing full render');
                    contentArea.innerHTML = this.renderViewerContent();
                    setTimeout(() => {
                        contentArea.scrollTop = contentArea.scrollHeight;
                    }, 100);
                }
            }
        }
    }
    
    // Clean up when leaving the stage
    onDestroy() {
        this.stopPolling();
    }
}


