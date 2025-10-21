import AbstractStage from './AbstractStage.js';
import showToast from '../toast.js';
import playSiren from '../siren.js';
import { getEventCards, generateStory, addParticipants, saveEventCard, saveStory, getPreviousStories, getPreviousApprovedProposals } from '../api.js';

export default class Step1Intro extends AbstractStage {
    constructor({ roundIndex = 0 } = {}) {
        super({ durationMinutes: 10, title: `تعیین سناریو`, showNews: false, autoStart: true, roundIndex });
        this.events = [];
        this.selectedEventId = null;
        this.storyText = '';
    }

    renderContent() {
        return `
        <style>
        #event-card-select{
            width: 50rem;
        }
        </style>
            <div class="content-section">
                <div class="${this.roundIndex === 0 ? 'hidden' : ''}">نقش‌های را جابه‌جا کنید. حاکمیت به خصوصی، خصوصی به پژوهشی و پژوهشی به حاکمیت</div>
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
                        <input type="text" class="form-input" id="reporter-1" placeholder="نام خبرنگار ۱">
                        <input type="text" class="form-input" id="reporter-2" placeholder="نام خبرنگار ۲">
                        <input type="text" class="form-input" id="reporter-3" placeholder="نام خبرنگار ۳">
                    </div>
                </div>

                <div class="form-section">
                    <label class="form-label">اسامی نمایندگان افکار عمومی:</label>
                    <div class="form-group form-group--row">
                        <input type="text" class="form-input" id="public-1" placeholder="نام نماینده ۱">
                        <input type="text" class="form-input" id="public-2" placeholder="نام نماینده ۲">
                        <input type="text" class="form-input" id="public-3" placeholder="نام نماینده ۳">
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

    bindEvents() {
        console.log('🔍 [DEBUG] Step1Intro bindEvents called');
        
        // Load event cards from API
        this.loadEventCards().then(() => this.populateSelect());

        const selectEl = document.getElementById('event-card-select');
        if (selectEl) {
            selectEl.addEventListener('change', () => {
                this.selectedEventId = selectEl.value ? parseInt(selectEl.value, 10) : null;
                const evt = this.events.find(e => e.id === this.selectedEventId);
            });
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
            
            // Get current round ID from app state or calculate from roundIndex
            const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
            const labId = this.app?.labId || 1;
            
            // Fetch previous stories if this is not the first round
            let previousStories = null;
            if (this.roundIndex > 0) {
                console.log('📚 [DEBUG] Fetching previous stories for round:', roundId);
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
            if (this.roundIndex > 0) {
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
                roundNumber: this.roundIndex + 1, // Convert 0-based to 1-based
                stage: 'step2intro',
                eventCardId: payload.eventId,
                impactCardId: null, // Not available in step2intro
                newlyApprovedProposals: null, // Not available in step2intro
                prevApprovedProposals: prevApprovedProposals,
                previousStories: previousStories,
                reporters: payload.reporters.filter(Boolean),
                publics: payload.publics.filter(Boolean),
                roundId: roundId
            };
            
            console.log('🚀 [DEBUG] Sending story generation request with:');
            console.log('  - Round:', storyRequest.roundNumber);
            console.log('  - Event Card ID:', storyRequest.eventCardId);
            console.log('  - Previous Stories:', previousStories ? 'Yes (' + previousStories.length + ' chars)' : 'No');
            console.log('  - Previous Approved Proposals:', prevApprovedProposals ? 'Yes (' + prevApprovedProposals.length + ' chars)' : 'No');
            
            // Call the Grok API to generate the story with streaming
            const result = await generateStory(storyRequest, (chunk) => {
                // Update the output with each chunk as it arrives
                console.log('🎭 [DEBUG] onChunk called with chunk length:', chunk.length);
                console.log('🎭 [DEBUG] Chunk content preview:', chunk.substring(0, 100) + '...');
                
                if (output) {
                    output.textContent = chunk;
                    // Auto-scroll to bottom to show latest content
                    output.scrollTop = output.scrollHeight;
                    console.log('🎭 [DEBUG] Updated output element');
                } else {
                    console.error('❌ [DEBUG] Output element not found!');
                }
            });
            
            if (result.success) {
                this.storyText = result.data;
                showToast('داستانک با موفقیت تولید شد', { type: 'success' });
                
                // Save story to database
                console.log('💾 [DEBUG] Saving story to database...');
                const saveStoryResult = await saveStory(roundId, 'step2intro', result.data);
                if (saveStoryResult.success) {
                    console.log('✅ [DEBUG] Story saved successfully');
                } else {
                    console.error('❌ [DEBUG] Failed to save story:', saveStoryResult.error);
                }
                
                // Save event card to database
                console.log('🔍 [DEBUG] Saving event card to database...');
                const eventCardResult = await saveEventCard(roundId, payload.eventId);
                if (eventCardResult.success) {
                    console.log('✅ [DEBUG] Event card saved successfully');
                } else {
                    console.error('❌ [DEBUG] Failed to save event card:', eventCardResult.error);
                }
                
                // Save participants to database
                console.log('🔍 [DEBUG] Saving participants to database...');
                const participantsResult = await addParticipants(
                    roundId, 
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
                    this.app.newsModule.loadNewsFromAPI(roundId);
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
                        this.app.gotoStage(new Step2Internal({ roundIndex: this.roundIndex }));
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
            
            // Get round ID
            const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
            console.log('🔍 [DEBUG] Using roundId:', roundId);
            
            // Save event card if selected
            if (this.selectedEventId) {
                console.log('🔍 [DEBUG] Saving event card:', this.selectedEventId);
                const eventCardResult = await saveEventCard(roundId, this.selectedEventId);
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
                    roundId, 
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
                        this.app.newsModule.loadNewsFromAPI(roundId);
                    }
                } else {
                    console.warn('⚠️ [DEBUG] Failed to save participants:', participantsResult.error);
                }
            }

            // Navigate to Step2Internal
            if (this.app && typeof this.app.gotoStage === 'function') {
                const Step2Internal = (await import('./Step2Internal.js')).default;
                showToast('رفتن به مرحله مذاکرات درون گروهی...', { type: 'success' });
                this.app.gotoStage(new Step2Internal({ roundIndex: this.roundIndex }));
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
}


