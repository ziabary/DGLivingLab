import AbstractStage from './AbstractStage.js';
import { getReporters, getAllSubgroups, getPlayerProfiles, savePlayerProfiles, searchPlayerNames, getStep1State, getStep2State } from '../api.js';
import showToast from '../toast.js';

export default class Step2Internal extends AbstractStage {
    constructor({ roundIndex = 0 } = {}) {
        super({ durationMinutes: 20, title: 'مذاکرات درون گروهی', showNews: true, autoStart: true, roundIndex });
        this.subgroups = [];
        this.playerData = [];
        this.liveState = null; // For viewer mode
        this.pollInterval = null; // For polling live state in viewer mode
    }

    renderContent() {
        // Check if we're in viewer mode
        const isViewerMode = this.app?.isViewerMode || false;
        
        if (isViewerMode) {
            return this.renderViewerContent();
        }
        
        const roundLabels = ['دور اول', 'دور دوم', 'دور سوم'];
        const round = roundLabels[this.roundIndex] || '';
        return `
            <div class="content-section">
                <div>داستانک نمایش داده شود</div>
                <div>کارت واقعه نمایش داده شود </div>
                <div>دکمه برای پاپ آپ امتیازات مرحله قبل </div>
                <admin foir dataentry>
                <div class="intro-content">
                <ul>
                <li>به نقش خود توجه داشته باشید باید نفع گروه و خودتان را توام در نظر بگیرید</li>
                <li>به نظرات افکار عمومی توجه کنید مبادا مردم از شما ناراضی شوند!</li>
                <li>به داستانک توجه کنید مصوبات شما باید ربطی به داستان داشته باشد</li>                
                </ul>
                </div>
                <div style="margin-top: 2rem; text-align: center; display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
                    <button id="skip-to-step3-btn" class="btn" style="min-width: 300px; background: linear-gradient(135deg, #ff8c00, #ff6b00); color: white;">
                        <i class="fas fa-forward"></i>
                        رد کردن زمان باقی‌مانده و ورود به مذاکرات بین گروهی
                    </button>
                    <button id="edit-players-btn" class="btn btn--secondary" style="min-width: 250px;">
                        <i class="fas fa-users-cog"></i>
                        ویرایش اسامی شرکت‌کنندگان
                    </button>
                </div>
            </div>
        `;
    }
    
    renderViewerContent() {
        const eventCard = this.liveState?.eventCard || null;
        const story = this.liveState?.story || null;
        
        return `
        <style>
        .step2-viewer {
            display: flex;
            flex-direction: column;
            gap: 2rem;
            padding: 1rem;
        }
        .step2-cards {
            display: grid;
            grid-template-columns: 2.5fr 1fr 1.5fr; /* Story (wider), Event (50% smaller), Instructions */
            gap: 2rem;
        }
        .step2-card {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 1rem;
            padding: 1.5rem;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.2);
            display: flex;
            flex-direction: column;
        }
        .step2-card-title {
            font-size: 1.8rem;
            font-weight: bold;
            margin-bottom: 1rem;
            text-align: center;
            color: #3498db;
        }
        .step2-card-content {
            font-size: 1.2rem;
            line-height: 1.6;
            text-align: justify;
            color: #ecf0f1;
            flex: 1;
        }
        .story-card .step2-card-content {
            font-size: 1.1rem;
            max-height: 500px; /* Increased height since story has more width */
            overflow-y: auto;
        }
        .event-card-text {
            font-size: 1.2rem;
            text-align: center;
            margin-bottom: 1rem;
            color: #fff;
        }
        .event-card-scores {
            display: flex;
            flex-direction: row; /* Keep scores in one row */
            justify-content: space-around;
            gap: 0.5rem;
            margin-top: auto;
        }
        .event-score-item {
            text-align: center;
            flex: 1;
        }
        .event-score-label {
            font-size: 0.85rem;
            color: #bdc3c7;
            margin-bottom: 0.3rem;
            line-height: 1.2;
        }
        .event-score-value {
            font-size: 1.6rem;
            font-weight: bold;
            color: #27ae60;
        }
        .instructions-list {
            list-style: none;
            padding: 0;
        }
            ul.instructions-list {
                         margin-right:0

            }
        .instructions-list li {
            font-size: 1.2rem;
            padding: 0.8rem;
            margin-bottom: 0.8rem;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 0.5rem;
            border-right: 4px solid #f39c12;
        }
        .story-card .step2-card-content h1,
        .story-card .step2-card-content h2,
        .story-card .step2-card-content h3 {
            color: #3498db;
            margin: 1rem 0 0.5rem 0;
            font-size: 1.3rem;
        }
        .story-card .step2-card-content p {
            margin-bottom: 0.8rem;
        }
        .story-card .step2-card-content strong {
            color: #f39c12;
        }
        .empty-state {
            font-size: 1.3rem;
            color: #95a5a6;
            text-align: center;
            padding: 2rem;
        }
        </style>
        <div class="step2-viewer">
            <div class="step2-cards">
                <!-- Story Card -->
                <div class="step2-card story-card">
                    <div class="step2-card-title">📖 داستانک</div>
                    <div class="step2-card-content" id="viewer-story-content-step2">
                        ${story ? 
                            (typeof marked !== 'undefined' && typeof marked.parse === 'function' ? 
                                marked.parse(story) : 
                                story
                            ) : 
                            '<div class="empty-state">در انتظار داستانک...</div>'
                        }
                    </div>
                </div>
                
                <!-- Event Card -->
                <div class="step2-card event-card">
                    <div class="step2-card-title">🎴 کارت واقعه ${eventCard?.id || ''}</div>
                    <div class="step2-card-content">
                        ${eventCard ? `
                            <div class="event-card-text">${eventCard.text || 'متن کارت'}</div>
                            <div class="event-card-scores">
                                <div class="event-score-item">
                                    <div class="event-score-label">نوآوری</div>
                                    <div class="event-score-value" dir="ltr">${eventCard.impact_innovation || 0}</div>
                                </div>
                                <div class="event-score-item">
                                    <div class="event-score-label">عدالت</div>
                                    <div class="event-score-value" dir="ltr">${eventCard.impact_justice || 0}</div>
                                </div>
                                <div class="event-score-item">
                                    <div class="event-score-label">پایداری</div>
                                    <div class="event-score-value" dir="ltr">${eventCard.impact_sustainability || 0}</div>
                                </div>
                            </div>
                        ` : '<div class="empty-state">در انتظار انتخاب کارت...</div>'}
                    </div>
                </div>
                
                <!-- Instructions Card -->
                <div class="step2-card instructions-card">
                    <div class="step2-card-title">📋 دستورالعمل</div>
                    <div class="step2-card-content">
                        <ul class="instructions-list">
                            <li>به نقش خود توجه داشته باشید باید نفع گروه و خودتان را توام در نظر بگیرید</li>
                            <li>به نظرات افکار عمومی توجه کنید مبادا مردم از شما ناراضی شوند!</li>
                            <li>به داستانک توجه کنید مصوبات شما باید ربطی به داستان داشته باشد</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
        `;
    }

    async bindEvents() {
        console.log('🔍 [DEBUG] Step2Internal bindEvents called');
        console.log('🔍 [DEBUG] this.roundIndex:', this.roundIndex);
        console.log('🔍 [DEBUG] this.app.currentRoundId:', this.app?.currentRoundId);
        
        // Check if viewer mode
        const isViewerMode = this.app?.isViewerMode || false;
        console.log('🔍 [DEBUG] isViewerMode:', isViewerMode);
        
        if (isViewerMode) {
            // Viewer mode: Data comes from comprehensive /api/viewer-state endpoint
            // No need for separate polling - the app-level polling handles everything
            console.log('📺 [VIEWER] Step2Internal in viewer mode - data comes from comprehensive endpoint');
            console.log('📺 [VIEWER] News module will be updated by app-level sync');
            
            // Just ensure news module is in read-only mode
            if (this.app && this.app.newsModule) {
                this.app.newsModule.setReadOnly(true);
                console.log('📺 [VIEWER] News module set to read-only');
            }
            
            return;
        }
        
        // Load reporters from database and initialize news module
        this.loadReportersAndInitNews();
        
        // Setup skip button
        const skipBtn = document.getElementById('skip-to-step3-btn');
        if (skipBtn) {
            skipBtn.addEventListener('click', () => this.skipToStep3());
        }
        
        // Setup edit players button
        const editPlayersBtn = document.getElementById('edit-players-btn');
        if (editPlayersBtn) {
            editPlayersBtn.addEventListener('click', () => this.openPlayersModal());
        }
    }

    async loadReportersAndInitNews(readOnly = false) {
        try {
            console.log('🔍 [DEBUG] ===== ROUND ID CALCULATION =====');
            console.log('🔍 [DEBUG] this.roundIndex:', this.roundIndex);
            console.log('🔍 [DEBUG] this.app.currentRoundId:', this.app?.currentRoundId);
            
            // CRITICAL FIX: The app.currentRoundId is the authoritative source!
            // It comes from the database and represents the actual round ID being played
            // DO NOT fallback to calculated values - if currentRoundId is not set, something is wrong
            if (!this.app?.currentRoundId) {
                console.error('❌ [CRITICAL] app.currentRoundId is not set! Cannot load news.');
                console.error('❌ [CRITICAL] Make sure the app initializes currentRoundId from the database.');
                return;
            }
            
            const currentRoundId = this.app.currentRoundId;
            
            // For fetching Step1 state (reporters), use roundIndex directly
            // roundIndex (0,1,2) maps to the round number in Step1 state
            const roundNumber = this.roundIndex !== null && this.roundIndex !== undefined ? 
                this.roundIndex : 0;
            
            console.log('🔍 [DEBUG] ✅ Using currentRoundId:', currentRoundId, '(from app - authoritative)');
            console.log('🔍 [DEBUG] ✅ Using roundNumber:', roundNumber, '(for Step1 state fetch)');
            console.log('🔍 [DEBUG] ================================');
            
            const step1State = await getStep1State(roundNumber);
            if (!step1State.success || !step1State.data) {
                console.error('❌ [DEBUG] Failed to get Step1 state for reporters');
                return;
            }
            
            const reporters = step1State.data.reporters || [];
            console.log('✅ [DEBUG] Reporters loaded from Step1 state:', reporters);
            
            if (reporters && reporters.length > 0) {
                console.log('✅ [DEBUG] Reporters found:', reporters);
                console.log('🔍 [DEBUG] this.app exists:', !!this.app);
                console.log('🔍 [DEBUG] this.app.newsModule exists:', !!(this.app && this.app.newsModule));
                console.log('🔍 [DEBUG] updateReporterNames exists:', !!(this.app && this.app.newsModule && this.app.newsModule.updateReporterNames));
                
                // Initialize news module with reporter names
                if (this.app && this.app.newsModule) {
                    console.log('📰 [DEBUG] Initializing news module with reporters');
                    
                    // If read-only mode (viewer), set read-only flag
                    if (readOnly) {
                        console.log('📺 [VIEWER] Setting news bar to read-only mode');
                        this.app.newsModule.setReadOnly(true);
                    }
                    
                    // IMPORTANT: Set custom reporter names FIRST before loading news
                    console.log('🔄 [DEBUG] Setting custom reporter names to:', reporters);
                    if (typeof this.app.newsModule.updateReporterNames === 'function') {
                        this.app.newsModule.updateReporterNames(reporters);
                        console.log('✅ [DEBUG] updateReporterNames called successfully');
                    } else {
                        console.error('❌ [DEBUG] updateReporterNames is not a function!');
                    }
                    
                    // Load news from API - use currentRoundId from app (already validated above)
                    console.log('📰 [DEBUG] Loading news with roundId:', currentRoundId);
                    await this.app.newsModule.loadNewsFromAPI(currentRoundId);
                    
                    // Start news cycle if not already running
                    if (!this.app.newsModule.isRunning) {
                        console.log('▶️ [DEBUG] Starting news cycle');
                        this.app.newsModule.startNewsCycle();
                    } else {
                        console.log('⏸️ [DEBUG] News cycle already running');
                    }
                } else {
                    console.error('❌ [DEBUG] News module not found! this.app:', !!this.app, 'newsModule:', !!(this.app && this.app.newsModule));
                }
            } else {
                console.warn('⚠️ [DEBUG] No reporters found');
                console.warn('⚠️ [DEBUG] Make sure reporters were saved in Step1Intro');
            }
        } catch (error) {
            console.error('❌ [DEBUG] Error loading reporters:', error);
        }
    }

    async openPlayersModal() {
        try {
            console.log('🔍 [DEBUG] Opening players modal...');
            
            // Load subgroups
            const subgroupsResult = await getAllSubgroups();
            console.log('🔍 [DEBUG] Subgroups result:', subgroupsResult);
            
            if (!subgroupsResult.success) {
                showToast('خطا در بارگذاری نقش‌ها: ' + subgroupsResult.error, { type: 'error' });
                console.error('❌ [DEBUG] Failed to load subgroups:', subgroupsResult.error);
                return;
            }
            
            if (!subgroupsResult.data || subgroupsResult.data.length === 0) {
                showToast('هیچ نقشی در دیتابیس یافت نشد', { type: 'error' });
                console.error('❌ [DEBUG] No subgroups found in database');
                return;
            }
            
            this.subgroups = subgroupsResult.data;
            console.log('✅ [DEBUG] Subgroups loaded:', this.subgroups.length);

            // Group subgroups by group
            const groupedSubgroups = {};
            this.subgroups.forEach(sg => {
                if (!groupedSubgroups[sg.group_name]) {
                    groupedSubgroups[sg.group_name] = [];
                }
                groupedSubgroups[sg.group_name].push(sg);
            });

            // Load existing player data
            if (!this.app?.currentRoundId) {
                console.error('❌ Cannot load player profiles: currentRoundId not set');
                return;
            }
            const roundId = this.app.currentRoundId;
            console.log('🔍 [DEBUG] Loading player profiles for round:', roundId);
            
            const playersResult = await getPlayerProfiles(roundId);
            if (playersResult.success) {
                this.playerData = playersResult.players;
                console.log('✅ [DEBUG] Player profiles loaded:', this.playerData.length);
            } else {
                console.warn('⚠️ [DEBUG] No player profiles found or error:', playersResult.error);
                this.playerData = [];
            }

            // Create modal HTML
            this.createPlayersModal(groupedSubgroups);
            console.log('✅ [DEBUG] Modal created successfully');
        } catch (error) {
            console.error('❌ [DEBUG] Error opening players modal:', error);
            console.error('❌ [DEBUG] Error stack:', error.stack);
            showToast('خطا در باز کردن پنجره ویرایش: ' + error.message, { type: 'error' });
        }
    }

    createPlayersModal(groupedSubgroups) {
        // Remove existing modal if any
        const existingModal = document.getElementById('players-modal');
        if (existingModal) {
            existingModal.remove();
        }

        const groupNames = Object.keys(groupedSubgroups);
        
        // Create modal HTML
        const modalHTML = `
            <div id="players-modal" style="display:flex; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:10000; justify-content:center; align-items:center; padding:2rem;">
                <div style="background:#1a1a2e; border-radius:15px; padding:2rem; max-width:1000px; width:95%; max-height:90vh; overflow-y:auto; box-shadow:0 10px 40px rgba(0,0,0,0.5);">
                    <h2 style="color:#fff; margin-bottom:1.5rem; text-align:center;">ویرایش اسامی شرکت‌کنندگان (۳۰ نفر)</h2>
                    
                    <!-- Tabs -->
                    <div class="tabs-container" style="display:flex; gap:0.5rem; margin-bottom:1.5rem; border-bottom:2px solid #333;">
                        ${groupNames.map((group, idx) => `
                            <button class="tab-btn ${idx === 0 ? 'active' : ''}" data-tab="${idx}" 
                                style="flex:1; padding:0.8rem; background:${idx === 0 ? '#4a5568' : 'transparent'}; color:#fff; border:none; border-radius:8px 8px 0 0; cursor:pointer; transition:all 0.3s;">
                                ${group} (${Math.ceil(30 / groupNames.length)} نفر)
                            </button>
                        `).join('')}
                    </div>
                    
                    <!-- Tab Contents -->
                    <div class="tabs-content">
                        ${groupNames.map((group, tabIdx) => this.createTabContent(group, groupedSubgroups[group], tabIdx)).join('')}
                    </div>
                    
                    <div style="display:flex; gap:1rem; margin-top:2rem; justify-content:center;">
                        <button id="save-players-btn" class="btn btn--primary" style="flex:1; max-width:200px;">
                            <i class="fas fa-save"></i> ذخیره اطلاعات
                        </button>
                        <button id="cancel-players-btn" class="btn btn--secondary" style="flex:1; max-width:200px;">
                            <i class="fas fa-times"></i> انصراف
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Setup event listeners
        this.setupModalEvents(groupNames.length);
    }

    createTabContent(groupName, subgroups, tabIdx) {
        const playersPerTab = 10;
        const startPlayerNum = tabIdx * playersPerTab + 1;
        
        let content = `
            <div class="tab-content ${tabIdx === 0 ? 'active' : ''}" data-tab="${tabIdx}" 
                style="display:${tabIdx === 0 ? 'block' : 'none'};">
                <div style="display:grid; gap:1rem;">
        `;
        
        for (let i = 0; i < playersPerTab; i++) {
            const playerNum = startPlayerNum + i;
            const existingPlayer = this.playerData.find(p => p.player_number === playerNum);
            
            content += `
                <div style="display:flex; gap:1rem; align-items:center; background:#2a2a3e; padding:1rem; border-radius:8px;">
                    <span style="color:#888; min-width:40px; font-weight:bold;">${playerNum}.</span>
                    <div style="flex:2; position:relative;">
                        <input type="text" 
                            class="player-name-input form-input" 
                            data-player="${playerNum}"
                            placeholder="نام شرکت‌کننده ${playerNum}"
                            value="${existingPlayer?.name || ''}"
                            style="width:100%; padding:0.8rem; border-radius:8px; border:1px solid #444; background:#1a1a2e; color:#fff; font-family:inherit;"
                            dir="rtl"
                        />
                        <div class="name-suggestions" data-player="${playerNum}" style="display:none; position:absolute; top:100%; left:0; right:0; background:#2a2a3e; border:1px solid #444; border-radius:8px; margin-top:4px; max-height:200px; overflow-y:auto; z-index:1000;"></div>
                    </div>
                    <select class="player-subgroup-select form-input" 
                        data-player="${playerNum}"
                        style="flex:1; padding:0.8rem; border-radius:8px; border:1px solid #444; background:#1a1a2e; color:#fff; font-family:inherit;"
                    >
                        <option value="">انتخاب نقش</option>
                        ${subgroups.map(sg => `
                            <option value="${sg.id}" ${existingPlayer?.subgroup_id === sg.id ? 'selected' : ''}>
                                ${sg.name}
                            </option>
                        `).join('')}
                    </select>
                </div>
            `;
        }
        
        content += `
                </div>
            </div>
        `;
        
        return content;
    }

    setupModalEvents(numTabs) {
        const modal = document.getElementById('players-modal');
        
        // Tab switching
        const tabBtns = modal.querySelectorAll('.tab-btn');
        const tabContents = modal.querySelectorAll('.tab-content');
        
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tabIdx = parseInt(btn.dataset.tab);
                
                // Update active states
                tabBtns.forEach(b => {
                    b.classList.remove('active');
                    b.style.background = 'transparent';
                });
                btn.classList.add('active');
                btn.style.background = '#4a5568';
                
                tabContents.forEach(content => {
                    const contentIdx = parseInt(content.dataset.tab);
                    content.style.display = contentIdx === tabIdx ? 'block' : 'none';
                });
            });
        });
        
        // Name input with suggestions
        const nameInputs = modal.querySelectorAll('.player-name-input');
        nameInputs.forEach(input => {
            let debounceTimer;
            input.addEventListener('input', async (e) => {
                clearTimeout(debounceTimer);
                const value = e.target.value.trim();
                const playerNum = input.dataset.player;
                const suggestionsDiv = modal.querySelector(`.name-suggestions[data-player="${playerNum}"]`);
                
                if (value.length < 2) {
                    suggestionsDiv.style.display = 'none';
                    return;
                }
                
                debounceTimer = setTimeout(async () => {
                    const result = await searchPlayerNames(value);
                    if (result.success && result.names.length > 0) {
                        suggestionsDiv.innerHTML = result.names.map(name => `
                            <div class="suggestion-item" style="padding:0.6rem 1rem; cursor:pointer; border-bottom:1px solid #333; transition:background 0.2s;"
                                onmouseover="this.style.background='#1a1a2e'"
                                onmouseout="this.style.background='transparent'"
                            >
                                ${name}
                            </div>
                        `).join('');
                        
                        suggestionsDiv.style.display = 'block';
                        
                        // Add click handlers to suggestions
                        suggestionsDiv.querySelectorAll('.suggestion-item').forEach(item => {
                            item.addEventListener('click', () => {
                                input.value = item.textContent.trim();
                                suggestionsDiv.style.display = 'none';
                            });
                        });
                    } else {
                        suggestionsDiv.style.display = 'none';
                    }
                }, 300);
            });
            
            // Hide suggestions when clicking outside
            input.addEventListener('blur', () => {
                setTimeout(() => {
                    const playerNum = input.dataset.player;
                    const suggestionsDiv = modal.querySelector(`.name-suggestions[data-player="${playerNum}"]`);
                    suggestionsDiv.style.display = 'none';
                }, 200);
            });
        });
        
        // Save button
        const saveBtn = modal.querySelector('#save-players-btn');
        saveBtn.addEventListener('click', () => this.savePlayerData());
        
        // Cancel button
        const cancelBtn = modal.querySelector('#cancel-players-btn');
        cancelBtn.addEventListener('click', () => modal.remove());
        
        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    async savePlayerData() {
        const modal = document.getElementById('players-modal');
        const nameInputs = modal.querySelectorAll('.player-name-input');
        const subgroupSelects = modal.querySelectorAll('.player-subgroup-select');
        
        const players = [];
        nameInputs.forEach((input, idx) => {
            const name = input.value.trim();
            const subgroupId = parseInt(subgroupSelects[idx].value);
            const playerNumber = parseInt(input.dataset.player);
            
            if (name && subgroupId) {
                players.push({
                    playerNumber,
                    name,
                    subgroupId
                });
            }
        });
        
        if (players.length === 0) {
            showToast('لطفاً حداقل یک شرکت‌کننده را وارد کنید', { type: 'error' });
            return;
        }
        
        try {
            if (!this.app?.currentRoundId) {
                showToast('خطا: شناسه دور یافت نشد', { type: 'error' });
                return;
            }
            const roundId = this.app.currentRoundId;
            const result = await savePlayerProfiles(roundId, players);
            
            if (result.success) {
                showToast(`اطلاعات ${players.length} شرکت‌کننده با موفقیت ذخیره شد`, { type: 'success' });
                modal.remove();
            } else {
                showToast('خطا در ذخیره اطلاعات: ' + result.error, { type: 'error' });
            }
        } catch (error) {
            console.error('Error saving player data:', error);
            showToast('خطا در ذخیره اطلاعات', { type: 'error' });
        }
    }

    skipToStep3() {
        if (!this.app) {
            console.error('App reference not available');
            return;
        }

        // Stop the timer
        if (this.app.timer) {
            this.app.timer.stopTimer();
        }

        // Move to next stage (Step3InterGroups)
        this.onTimerComplete();
    }
    
    // Start polling for live state (viewer mode)
    startPolling() {
        // Initial fetch of state (news already loaded in loadReportersAndInitNews)
        this.fetchLiveState();
        
        // Poll every 2 seconds
        this.pollInterval = setInterval(() => {
            this.fetchLiveState();
            this.fetchNewsUpdates(); // Poll news updates
        }, 2000);
        
        console.log('✅ Started polling Step2 live state and news');
    }
    
    // Stop polling
    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
            console.log('🛑 Stopped polling Step2 live state');
        }
    }
    
    // Fetch live state from server
    async fetchLiveState() {
        try {
            const roundNumber = this.roundIndex || 1;
            console.log('🔍 [VIEWER] Fetching Step2 state for roundNumber:', roundNumber);
            const result = await getStep2State(roundNumber);
            
            console.log('🔍 [VIEWER] Received Step2 state:', result);
            
            if (result.success && result.data) {
                // Check if state changed
                const stateChanged = JSON.stringify(this.liveState) !== JSON.stringify(result.data);
                
                if (stateChanged) {
                    console.log('🔄 [VIEWER] Step2 state updated, re-rendering...');
                    this.liveState = result.data;
                    
                    // Re-render content with new state
                    const contentArea = document.querySelector('.timer-content');
                    if (contentArea) {
                        contentArea.innerHTML = this.renderViewerContent();
                        console.log('✅ [VIEWER] Content re-rendered');
                    }
                }
            }
        } catch (error) {
            console.error('❌ [VIEWER] Error fetching Step2 live state:', error);
        }
    }
    
    // Fetch news updates from server (viewer mode)
    async fetchNewsUpdates() {
        try {
            if (!this.app || !this.app.newsModule) {
                // Only warn once
                if (!this._newsModuleWarned) {
                    console.warn('⚠️ [VIEWER] News module not available');
                    this._newsModuleWarned = true;
                }
                return;
            }
            
            if (!this.app?.currentRoundId) {
                console.warn('⚠️ [VIEWER] currentRoundId not set, cannot fetch news');
                return;
            }
            const currentRoundId = this.app.currentRoundId;
            
            // Reload news from API
            await this.app.newsModule.loadNewsFromAPI(currentRoundId);
            
        } catch (error) {
            console.error('❌ [VIEWER] Error fetching news updates:', error);
        }
    }
    
    // Clean up when leaving the stage
    onDestroy() {
        this.stopPolling();
    }
    
    // NEW: Receive comprehensive data from server (viewer mode)
    updateFromViewerState(viewerState) {
        console.log('📺 [Step2] Updating from viewer state:', viewerState);
        
        // Update story and event card in live state
        this.liveState = {
            story: viewerState.story,
            eventCard: viewerState.eventCard,
            reporters: viewerState.reporters
        };
        
        // If in viewer mode, re-render the content with new data
        if (this.app?.isViewerMode) {
            const contentArea = document.querySelector('.timer-content');
            if (contentArea) {
                contentArea.innerHTML = this.renderViewerContent();
                console.log('✅ [Step2] Viewer content updated from server data');
            }
        }
    }
}


