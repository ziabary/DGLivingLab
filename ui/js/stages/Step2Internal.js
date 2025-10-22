import AbstractStage from './AbstractStage.js';
import { getReporters, getAllSubgroups, getPlayerProfiles, savePlayerProfiles, searchPlayerNames, getStep1State, getStep2State, getAdvisors, addAdvisor, deleteAdvisor, getAllGroups, getGroupedAdvisors, getCardHolders, saveCardHolders } from '../api.js';
import showToast from '../toast.js';

export default class Step2Internal extends AbstractStage {
    constructor() {
        super({ durationMinutes: 20, title: 'مذاکرات درون گروهی', showNews: true, autoStart: true });
        this.subgroups = [];
        this.playerData = [];
        this.advisors = [];
        this.groups = [];
        this.liveState = null; // For viewer mode
        this.pollInterval = null; // For polling live state in viewer mode
    }

    renderContent() {
        // Check if we're in viewer mode
        const isViewerMode = this.app?.isViewerMode || false;
        
        if (isViewerMode) {
            return this.renderViewerContent();
        }
        
        const roundId = this.app?.roundId ?? 0;
        const roundLabels = ['', 'دور اول', 'دور دوم', 'دور سوم', 'دور چهارم'];
        const round = roundLabels[roundId] || '';
        
        // Render public man and advisors info
        const publicManHTML = this.renderPublicManAndAdvisors();
        
        return `
            <div class="content-section">
                ${publicManHTML}
                <div style="margin-top: 2rem; text-align: center; display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
                    <button id="skip-to-step3-btn" class="btn" style="min-width: 200px; background: linear-gradient(135deg, #ff8c00, #ff6b00); color: white;">
                        <i class="fas fa-forward"></i>
                        رد کردن زمان و ورود به مرحله بعد
                    </button>
                    <button id="edit-players-btn" class="btn btn--secondary" style="min-width: 200px;">
                        <i class="fas fa-users-cog"></i>
                        ویرایش اسامی شرکت‌کنندگان (۳۰ نفر)
                    </button>
                    <button id="edit-card-holders-btn" class="btn btn--secondary" style="min-width: 200px;">
                        <i class="fas fa-id-card"></i>
                        ویرایش دارندگان کارت‌های رای و تطابق (۲۰ نفر)
                    </button>
                    <button id="add-advisor-btn" class="btn btn--secondary" style="min-width: 200px;">
                        <i class="fas fa-user-tie"></i>
                        افزودن مشاور به گروه
                    </button>
                    <button id="show-last-step-results-btn" class="btn btn--secondary" style="min-width: 200px;">
                        <i class="fas fa-chart-bar"></i>
                        نمایش نتایج مرحله قبل
                    </button>
                </div>
            </div>
        `;
    }
    
    renderPublicManAndAdvisors() {
        // Group advisors by group
        const advisorsByGroup = {};
        this.advisors.forEach(advisor => {
            if (!advisorsByGroup[advisor.group_name]) {
                advisorsByGroup[advisor.group_name] = [];
            }
            advisorsByGroup[advisor.group_name].push(advisor);
        });
        
        // Get public man names from participants (role: 'public')
        const publicManHTML = `
            <div style="background: rgba(255, 255, 255, 0.05); padding: 1.5rem; border-radius: 10px; margin-bottom: 2rem;">
                <h3 style="color: #3498db; margin-bottom: 1rem; text-align: center;">
                    <i class="fas fa-users"></i> نمایندگان افکار عمومی و مشاوران
                </h3>
                <div id="public-advisors-display" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem;">
                    ${this.groups.map(group => `
                        <div style="background: rgba(255, 255, 255, 0.1); padding: 1rem; border-radius: 8px;">
                            <h4 style="color: #f39c12; margin-bottom: 0.5rem;">${group.name}</h4>
                            <div style="margin-top: 0.5rem;">
                                <strong style="color: #ecf0f1;">مشاوران:</strong>
                                <div id="advisors-${group.id}" style="margin-top: 0.3rem; color: #bdc3c7;">
                                    ${advisorsByGroup[group.name] && advisorsByGroup[group.name].length > 0 ? 
                                        advisorsByGroup[group.name].map(a => 
                                            `<div style="padding: 0.3rem 0; display: flex; justify-content: space-between; align-items: center;">
                                                <span>• ${a.name}</span>
                                                <button class="delete-advisor-btn" data-advisor-id="${a.id}" style="background: #e74c3c; border: none; color: white; padding: 0.2rem 0.5rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">
                                                    <i class="fas fa-times"></i>
                                                </button>
                                            </div>`
                                        ).join('') : 
                                        '<span style="color: #7f8c8d;">هنوز مشاوری تعیین نشده</span>'}
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        return publicManHTML;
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
        console.log('🔍 [DEBUG] app state: roundId:', this.app?.roundId, 'stepId:', this.app?.stepId, 'dbRoundId:', this.app?.dbRoundId);
        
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
        
        // Load advisors and groups
        await this.loadAdvisorsAndGroups();
        
        // Load reporters from database and initialize news module
        console.log('📰 [CONTROLLER] Calling loadReportersAndInitNews...');
        await this.loadReportersAndInitNews();
        console.log('📰 [CONTROLLER] loadReportersAndInitNews completed');
        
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
        
        // Setup edit card holders button
        const editCardHoldersBtn = document.getElementById('edit-card-holders-btn');
        if (editCardHoldersBtn) {
            editCardHoldersBtn.addEventListener('click', () => this.openCardHoldersModal());
        }
        
        // Setup add advisor button
        const addAdvisorBtn = document.getElementById('add-advisor-btn');
        if (addAdvisorBtn) {
            addAdvisorBtn.addEventListener('click', () => this.openAdvisorModal());
        }
        
        // Setup show last step results button
        const showLastStepResultsBtn = document.getElementById('show-last-step-results-btn');
        if (showLastStepResultsBtn) {
            showLastStepResultsBtn.addEventListener('click', () => this.showLastStepResults());
        }
        
        // Setup delete advisor buttons
        this.setupDeleteAdvisorButtons();
    }
    
    async loadAdvisorsAndGroups() {
        try {
            const roundId = this.app?.dbRoundId;
            if (!roundId) {
                console.warn('⚠️ Cannot load advisors: roundId not set');
                return;
            }
            
            // Load groups
            const groupsResult = await getAllGroups();
            if (groupsResult.success) {
                this.groups = groupsResult.data;
                console.log('✅ Groups loaded:', this.groups.length);
            }
            
            // Load advisors
            const advisorsResult = await getAdvisors(roundId);
            if (advisorsResult.success) {
                this.advisors = advisorsResult.advisors;
                console.log('✅ Advisors loaded:', this.advisors.length);
            }
        } catch (error) {
            console.error('❌ Error loading advisors and groups:', error);
        }
    }
    
    setupDeleteAdvisorButtons() {
        const deleteButtons = document.querySelectorAll('.delete-advisor-btn');
        deleteButtons.forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const advisorId = btn.dataset.advisorId;
                await this.handleDeleteAdvisor(advisorId);
            });
        });
    }
    
    async handleDeleteAdvisor(advisorId) {
        if (!confirm('آیا از حذف این مشاور اطمینان دارید؟')) {
            return;
        }
        
        try {
            const result = await deleteAdvisor(advisorId);
            if (result.success) {
                showToast('مشاور با موفقیت حذف شد', { type: 'success' });
                // Reload advisors and re-render
                await this.loadAdvisorsAndGroups();
                this.reRenderContent();
            } else {
                showToast('خطا در حذف مشاور: ' + result.error, { type: 'error' });
            }
        } catch (error) {
            console.error('Error deleting advisor:', error);
            showToast('خطا در حذف مشاور', { type: 'error' });
        }
    }
    
    reRenderContent() {
        const contentArea = document.querySelector('.timer-content');
        if (contentArea) {
            contentArea.innerHTML = this.renderContent();
            // Re-bind events after re-render
            this.bindEventsAfterRerender();
        }
    }
    
    bindEventsAfterRerender() {
        // Re-bind button events
        const skipBtn = document.getElementById('skip-to-step3-btn');
        if (skipBtn) {
            skipBtn.addEventListener('click', () => this.skipToStep3());
        }
        
        const editPlayersBtn = document.getElementById('edit-players-btn');
        if (editPlayersBtn) {
            editPlayersBtn.addEventListener('click', () => this.openPlayersModal());
        }
        
        const editCardHoldersBtn = document.getElementById('edit-card-holders-btn');
        if (editCardHoldersBtn) {
            editCardHoldersBtn.addEventListener('click', () => this.openCardHoldersModal());
        }
        
        const addAdvisorBtn = document.getElementById('add-advisor-btn');
        if (addAdvisorBtn) {
            addAdvisorBtn.addEventListener('click', () => this.openAdvisorModal());
        }
        
        const showLastStepResultsBtn = document.getElementById('show-last-step-results-btn');
        if (showLastStepResultsBtn) {
            showLastStepResultsBtn.addEventListener('click', () => this.showLastStepResults());
        }
        
        this.setupDeleteAdvisorButtons();
    }
    
    showLastStepResults() {
        // Placeholder function for showing last step results
        showToast('این قابلیت به زودی اضافه خواهد شد', { type: 'info' });
    }

    async loadReportersAndInitNews(readOnly = false) {
        try {
            console.log('🔍 [DEBUG] ===== LOADING REPORTERS AND NEWS =====');
            console.log('🔍 [DEBUG] app state: roundId:', this.app?.roundId, 'stepId:', this.app?.stepId, 'dbRoundId:', this.app?.dbRoundId);
            
            // Use dbRoundId for database queries
            // dbRoundId is the database primary key from server
            if (!this.app?.dbRoundId) {
                console.error('❌ [CRITICAL] app.dbRoundId is not set! Cannot load news.');
                console.error('❌ [CRITICAL] Make sure the app initializes dbRoundId from the database.');
                return;
            }
            
            // ✅ Use centrally managed dbRoundId values from app
            const step1DbRoundId = this.app.step1DbRoundId; // For news/participants
            const roundId = this.app.roundId ?? 1; // Logical round
            
            console.log('🔍 [DEBUG] ✅ Using step1DbRoundId:', step1DbRoundId, '(centrally managed for news/participants)');
            console.log('🔍 [DEBUG] ✅ Using roundId:', roundId, '(logical round for Step1 state fetch)');
            console.log('🔍 [DEBUG] ================================');
            
            if (!step1DbRoundId) {
                console.error('❌ [DEBUG] step1DbRoundId not available from app');
                return;
            }
            
            const step1State = await getStep1State(roundId);
            if (!step1State.success || !step1State.data) {
                console.error('❌ [DEBUG] Failed to get Step1 state for reporters');
                return;
            }
            
            const reporters = step1State.data.reporters || [];
            console.log('✅ [DEBUG] Reporters loaded from Step1 state:', reporters);
            console.log('✅ [DEBUG] Using centrally managed step1DbRoundId for news:', step1DbRoundId);
            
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
                    
                    // Load news from API - use step1DbRoundId (database ID where reporters/news are saved)
                    console.log('📰 [DEBUG] Loading news with step1DbRoundId:', step1DbRoundId);
                    await this.app.newsModule.loadNewsFromAPI(step1DbRoundId);
                    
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
            if (!this.app?.dbRoundId) {
                console.error('❌ Cannot load player profiles: dbRoundId not set');
                return;
            }
            const dbRoundId = this.app.dbRoundId;
            console.log('🔍 [DEBUG] Loading player profiles for dbRoundId:', dbRoundId, '(roundId:', this.app.roundId, 'stepId:', this.app.stepId, ')');
            
            const playersResult = await getPlayerProfiles(dbRoundId);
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
            const dbRoundId = this.app?.dbRoundId;
            if (!dbRoundId) {
                console.warn('⚠️ [Step2] No dbRoundId available');
                showToast('خطا: شناسه دور یافت نشد', { type: 'error' });
                return;
            }
            console.log('💾 [Step2] Saving player profiles to dbRoundId:', dbRoundId, '(roundId:', this.app?.roundId, 'stepId:', this.app?.stepId, ')');
            const result = await savePlayerProfiles(dbRoundId, players);
            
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

    async openAdvisorModal() {
        try {
            console.log('🔍 [DEBUG] Opening advisor modal...');
            
            // Load groups if not already loaded
            if (this.groups.length === 0) {
                const groupsResult = await getAllGroups();
                if (groupsResult.success) {
                    this.groups = groupsResult.data;
                }
            }
            
            if (this.groups.length === 0) {
                showToast('خطا: هیچ گروهی یافت نشد', { type: 'error' });
                return;
            }
            
            // Create modal HTML
            this.createAdvisorModal();
            console.log('✅ [DEBUG] Advisor modal created successfully');
        } catch (error) {
            console.error('❌ [DEBUG] Error opening advisor modal:', error);
            showToast('خطا در باز کردن پنجره افزودن مشاور: ' + error.message, { type: 'error' });
        }
    }
    
    createAdvisorModal() {
        // Remove existing modal if any
        const existingModal = document.getElementById('advisor-modal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Create modal HTML
        const modalHTML = `
            <div id="advisor-modal" style="display:flex; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:10000; justify-content:center; align-items:center; padding:2rem;">
                <div style="background:#1a1a2e; border-radius:15px; padding:2rem; max-width:600px; width:95%; box-shadow:0 10px 40px rgba(0,0,0,0.5);">
                    <h2 style="color:#fff; margin-bottom:1.5rem; text-align:center;">افزودن مشاور به گروه</h2>
                    
                    <div style="margin-bottom:1rem;">
                        <label style="color:#ecf0f1; display:block; margin-bottom:0.5rem;">نام و نام خانوادگی مشاور:</label>
                        <input type="text" id="advisor-name-input" placeholder="نام و نام خانوادگی"
                            style="width:100%; padding:0.8rem; border-radius:8px; border:1px solid #444; background:#2a2a3e; color:#fff; font-family:inherit;"
                            dir="rtl"
                        />
                    </div>
                    
                    <div style="margin-bottom:1.5rem;">
                        <label style="color:#ecf0f1; display:block; margin-bottom:0.5rem;">انتخاب گروه:</label>
                        <select id="advisor-group-select"
                            style="width:100%; padding:0.8rem; border-radius:8px; border:1px solid #444; background:#2a2a3e; color:#fff; font-family:inherit;"
                        >
                            <option value="">یک گروه را انتخاب کنید</option>
                            ${this.groups.map(group => `
                                <option value="${group.id}">${group.name}</option>
                            `).join('')}
                        </select>
                    </div>
                    
                    <div style="color:#f39c12; margin-bottom:1.5rem; text-align:center; font-size:0.9rem;">
                        <i class="fas fa-info-circle"></i> هر گروه می‌تواند حداکثر ۲ مشاور داشته باشد
                    </div>
                    
                    <div style="display:flex; gap:1rem; justify-content:center;">
                        <button id="save-advisor-btn" class="btn btn--primary" style="flex:1; max-width:200px;">
                            <i class="fas fa-save"></i> افزودن مشاور
                        </button>
                        <button id="cancel-advisor-btn" class="btn btn--secondary" style="flex:1; max-width:200px;">
                            <i class="fas fa-times"></i> انصراف
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Setup event listeners
        this.setupAdvisorModalEvents();
    }
    
    setupAdvisorModalEvents() {
        const modal = document.getElementById('advisor-modal');
        
        // Save button
        const saveBtn = modal.querySelector('#save-advisor-btn');
        saveBtn.addEventListener('click', () => this.saveAdvisor());
        
        // Cancel button
        const cancelBtn = modal.querySelector('#cancel-advisor-btn');
        cancelBtn.addEventListener('click', () => modal.remove());
        
        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
        
        // Enter key to save
        const nameInput = modal.querySelector('#advisor-name-input');
        nameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.saveAdvisor();
            }
        });
    }
    
    async saveAdvisor() {
        const modal = document.getElementById('advisor-modal');
        const nameInput = modal.querySelector('#advisor-name-input');
        const groupSelect = modal.querySelector('#advisor-group-select');
        
        const name = nameInput.value.trim();
        const groupId = parseInt(groupSelect.value);
        
        if (!name) {
            showToast('لطفاً نام مشاور را وارد کنید', { type: 'error' });
            return;
        }
        
        if (!groupId) {
            showToast('لطفاً یک گروه را انتخاب کنید', { type: 'error' });
            return;
        }
        
        try {
            const dbRoundId = this.app?.dbRoundId;
            if (!dbRoundId) {
                console.warn('⚠️ [Step2] No dbRoundId available');
                showToast('خطا: شناسه دور یافت نشد', { type: 'error' });
                return;
            }
            console.log('💾 [Step2] Adding advisor to dbRoundId:', dbRoundId, '(roundId:', this.app?.roundId, 'stepId:', this.app?.stepId, ')');
            const result = await addAdvisor(dbRoundId, name, groupId);
            
            if (result.success) {
                showToast('مشاور با موفقیت افزوده شد', { type: 'success' });
                modal.remove();
                // Reload advisors and re-render
                await this.loadAdvisorsAndGroups();
                this.reRenderContent();
            } else {
                showToast('خطا در افزودن مشاور: ' + result.error, { type: 'error' });
            }
        } catch (error) {
            console.error('Error saving advisor:', error);
            showToast('خطا در افزودن مشاور', { type: 'error' });
        }
    }

    async openCardHoldersModal() {
        try {
            console.log('🔍 [DEBUG] Opening card holders modal...');
            
            const dbRoundId = this.app?.dbRoundId;
            if (!dbRoundId) {
                console.error('❌ Cannot load card holders: dbRoundId not set');
                showToast('خطا: شناسه دور یافت نشد', { type: 'error' });
                return;
            }
            
            console.log('🔍 [DEBUG] Loading card holders for dbRoundId:', dbRoundId, '(roundId:', this.app.roundId, 'stepId:', this.app.stepId, ')');
            
            // Load existing card holders
            const result = await getCardHolders(dbRoundId);
            let cardHoldersData = [];
            
            if (result.success) {
                cardHoldersData = result.cardHolders;
                console.log('✅ [DEBUG] Card holders loaded:', cardHoldersData.length);
            } else {
                console.warn('⚠️ [DEBUG] No card holders found or error:', result.error);
            }
            
            // Create modal HTML
            this.createCardHoldersModal(cardHoldersData);
            console.log('✅ [DEBUG] Card holders modal created successfully');
        } catch (error) {
            console.error('❌ [DEBUG] Error opening card holders modal:', error);
            console.error('❌ [DEBUG] Error stack:', error.stack);
            showToast('خطا در باز کردن پنجره ویرایش: ' + error.message, { type: 'error' });
        }
    }

    createCardHoldersModal(existingCardHolders) {
        // Remove existing modal if any
        const existingModal = document.getElementById('card-holders-modal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Organize existing data by type and number
        const voteCardHolders = {};
        const storyCardHolders = {};
        
        existingCardHolders.forEach(holder => {
            if (holder.card_type === 'vote') {
                voteCardHolders[holder.card_number] = holder.name;
            } else if (holder.card_type === 'story_compliance') {
                storyCardHolders[holder.card_number] = holder.name;
            }
        });
        
        // Create modal HTML
        const modalHTML = `
            <div id="card-holders-modal" style="display:flex; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:10000; justify-content:center; align-items:center; padding:2rem;">
                <div style="background:#1a1a2e; border-radius:15px; padding:2rem; max-width:1000px; width:95%; max-height:90vh; overflow-y:auto; box-shadow:0 10px 40px rgba(0,0,0,0.5);">
                    <h2 style="color:#fff; margin-bottom:1.5rem; text-align:center;">
                        ویرایش دارندگان کارت‌های رای و تطابق با داستان
                    </h2>
                    
                    <div style="color:#f39c12; margin-bottom:1.5rem; text-align:center; font-size:0.95rem; background:rgba(243, 156, 18, 0.1); padding:1rem; border-radius:8px;">
                        <i class="fas fa-info-circle"></i>
                        ۱۰ نفر دارای کارت رای و ۱۰ نفر دارای کارت تطابق با داستان
                    </div>
                    
                    <!-- Tabs -->
                    <div class="tabs-container" style="display:flex; gap:0.5rem; margin-bottom:1.5rem; border-bottom:2px solid #333;">
                        <button class="tab-btn active" data-tab="vote" 
                            style="flex:1; padding:0.8rem; background:#4a5568; color:#fff; border:none; border-radius:8px 8px 0 0; cursor:pointer; transition:all 0.3s;">
                            <i class="fas fa-vote-yea"></i> کارت‌های رای (۱۰ نفر)
                        </button>
                        <button class="tab-btn" data-tab="story" 
                            style="flex:1; padding:0.8rem; background:transparent; color:#fff; border:none; border-radius:8px 8px 0 0; cursor:pointer; transition:all 0.3s;">
                            <i class="fas fa-book-open"></i> کارت‌های تطابق با داستان (۱۰ نفر)
                        </button>
                    </div>
                    
                    <!-- Tab Contents -->
                    <div class="tabs-content">
                        <!-- Vote Cards Tab -->
                        <div class="tab-content active" data-tab="vote" style="display:block;">
                            <h3 style="color:#3498db; margin-bottom:1rem; text-align:center;">
                                <i class="fas fa-vote-yea"></i> دارندگان کارت رای
                            </h3>
                            <div style="display:grid; gap:0.8rem;">
                                ${Array.from({length: 10}, (_, i) => i + 1).map(num => `
                                    <div style="display:flex; gap:1rem; align-items:center; background:#2a2a3e; padding:1rem; border-radius:8px;">
                                        <span style="color:#888; min-width:40px; font-weight:bold;">${num}.</span>
                                        <div style="flex:1; position:relative;">
                                            <input type="text" 
                                                class="card-holder-name-input form-input" 
                                                data-card-type="vote"
                                                data-card-number="${num}"
                                                placeholder="نام دارنده کارت رای ${num}"
                                                value="${voteCardHolders[num] || ''}"
                                                style="width:100%; padding:0.8rem; border-radius:8px; border:1px solid #444; background:#1a1a2e; color:#fff; font-family:inherit;"
                                                dir="rtl"
                                            />
                                            <div class="name-suggestions" data-card-type="vote" data-card-number="${num}" style="display:none; position:absolute; top:100%; left:0; right:0; background:#2a2a3e; border:1px solid #444; border-radius:8px; margin-top:4px; max-height:200px; overflow-y:auto; z-index:1000;"></div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        
                        <!-- Story Compliance Cards Tab -->
                        <div class="tab-content" data-tab="story" style="display:none;">
                            <h3 style="color:#3498db; margin-bottom:1rem; text-align:center;">
                                <i class="fas fa-book-open"></i> دارندگان کارت تطابق با داستان
                            </h3>
                            <div style="display:grid; gap:0.8rem;">
                                ${Array.from({length: 10}, (_, i) => i + 1).map(num => `
                                    <div style="display:flex; gap:1rem; align-items:center; background:#2a2a3e; padding:1rem; border-radius:8px;">
                                        <span style="color:#888; min-width:40px; font-weight:bold;">${num}.</span>
                                        <div style="flex:1; position:relative;">
                                            <input type="text" 
                                                class="card-holder-name-input form-input" 
                                                data-card-type="story_compliance"
                                                data-card-number="${num}"
                                                placeholder="نام دارنده کارت تطابق ${num}"
                                                value="${storyCardHolders[num] || ''}"
                                                style="width:100%; padding:0.8rem; border-radius:8px; border:1px solid #444; background:#1a1a2e; color:#fff; font-family:inherit;"
                                                dir="rtl"
                                            />
                                            <div class="name-suggestions" data-card-type="story_compliance" data-card-number="${num}" style="display:none; position:absolute; top:100%; left:0; right:0; background:#2a2a3e; border:1px solid #444; border-radius:8px; margin-top:4px; max-height:200px; overflow-y:auto; z-index:1000;"></div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                    
                    <div style="display:flex; gap:1rem; margin-top:2rem; justify-content:center;">
                        <button id="save-card-holders-btn" class="btn btn--primary" style="flex:1; max-width:200px;">
                            <i class="fas fa-save"></i> ذخیره اطلاعات
                        </button>
                        <button id="cancel-card-holders-btn" class="btn btn--secondary" style="flex:1; max-width:200px;">
                            <i class="fas fa-times"></i> انصراف
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Setup event listeners
        this.setupCardHoldersModalEvents();
    }

    setupCardHoldersModalEvents() {
        const modal = document.getElementById('card-holders-modal');
        
        // Tab switching
        const tabBtns = modal.querySelectorAll('.tab-btn');
        const tabContents = modal.querySelectorAll('.tab-content');
        
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tabType = btn.dataset.tab;
                
                // Update active states
                tabBtns.forEach(b => {
                    b.classList.remove('active');
                    b.style.background = 'transparent';
                });
                btn.classList.add('active');
                btn.style.background = '#4a5568';
                
                tabContents.forEach(content => {
                    const contentType = content.dataset.tab;
                    content.style.display = contentType === tabType ? 'block' : 'none';
                });
            });
        });
        
        // Name input with suggestions (similar to players modal)
        const nameInputs = modal.querySelectorAll('.card-holder-name-input');
        nameInputs.forEach(input => {
            let debounceTimer;
            input.addEventListener('input', async (e) => {
                clearTimeout(debounceTimer);
                const value = e.target.value.trim();
                const cardType = input.dataset.cardType;
                const cardNumber = input.dataset.cardNumber;
                const suggestionsDiv = modal.querySelector(`.name-suggestions[data-card-type="${cardType}"][data-card-number="${cardNumber}"]`);
                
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
                    const cardType = input.dataset.cardType;
                    const cardNumber = input.dataset.cardNumber;
                    const suggestionsDiv = modal.querySelector(`.name-suggestions[data-card-type="${cardType}"][data-card-number="${cardNumber}"]`);
                    suggestionsDiv.style.display = 'none';
                }, 200);
            });
        });
        
        // Save button
        const saveBtn = modal.querySelector('#save-card-holders-btn');
        saveBtn.addEventListener('click', () => this.saveCardHoldersData());
        
        // Cancel button
        const cancelBtn = modal.querySelector('#cancel-card-holders-btn');
        cancelBtn.addEventListener('click', () => modal.remove());
        
        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    async saveCardHoldersData() {
        const modal = document.getElementById('card-holders-modal');
        const nameInputs = modal.querySelectorAll('.card-holder-name-input');
        
        const cardHolders = [];
        nameInputs.forEach(input => {
            const name = input.value.trim();
            const cardType = input.dataset.cardType;
            const cardNumber = parseInt(input.dataset.cardNumber);
            
            if (name) {
                cardHolders.push({
                    name,
                    cardType,
                    cardNumber
                });
            }
        });
        
        if (cardHolders.length === 0) {
            showToast('لطفاً حداقل یک نفر را وارد کنید', { type: 'error' });
            return;
        }
        
        try {
            // Use dbRoundId (database primary key) for saving
            const dbRoundId = this.app?.dbRoundId;
            if (!dbRoundId) {
                console.warn('⚠️ [Step2] No dbRoundId available');
                showToast('خطا: شناسه دور یافت نشد', { type: 'error' });
                return;
            }
            
            console.log('💾 [Step2] Saving card holders to dbRoundId:', dbRoundId, '(roundId:', this.app?.roundId, 'stepId:', this.app?.stepId, ')');
            const result = await saveCardHolders(dbRoundId, cardHolders);
            
            if (result.success) {
                showToast(`اطلاعات ${cardHolders.length} دارنده کارت با موفقیت ذخیره شد`, { type: 'success' });
                modal.remove();
            } else {
                showToast('خطا در ذخیره اطلاعات: ' + result.error, { type: 'error' });
            }
        } catch (error) {
            console.error('❌ [Step2] Error saving card holders:', error);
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
            const roundId = this.app?.roundId ?? 1; // Logical round
            console.log('🔍 [VIEWER] Fetching Step2 state for roundId:', roundId);
            const result = await getStep2State(roundId);
            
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
            
            if (!this.app?.dbRoundId) {
                console.warn('⚠️ [VIEWER] dbRoundId not set, cannot fetch news');
                return;
            }
            const dbRoundId = this.app.dbRoundId;
            
            // Reload news from API
            await this.app.newsModule.loadNewsFromAPI(dbRoundId);
            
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


