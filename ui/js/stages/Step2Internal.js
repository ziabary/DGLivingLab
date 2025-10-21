import AbstractStage from './AbstractStage.js';
import { getReporters, getAllSubgroups, getPlayerProfiles, savePlayerProfiles, searchPlayerNames } from '../api.js';
import showToast from '../toast.js';

export default class Step2Internal extends AbstractStage {
    constructor({ roundIndex = 0 } = {}) {
        super({ durationMinutes: 20, title: 'مذاکرات درون گروهی', showNews: true, autoStart: true, roundIndex });
        this.subgroups = [];
        this.playerData = [];
    }

    renderContent() {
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

    bindEvents() {
        console.log('🔍 [DEBUG] Step2Internal bindEvents called');
        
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

    async loadReportersAndInitNews() {
        try {
            const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
            console.log('🔍 [DEBUG] Loading reporters for round:', roundId, 'roundIndex:', this.roundIndex);
            
            const result = await getReporters(roundId);
            
            if (result.success && result.reporters && result.reporters.length > 0) {
                console.log('✅ [DEBUG] Reporters loaded:', result.reporters);
                
                // Initialize news module with reporter names
                if (this.app && this.app.newsModule) {
                    this.app.newsModule.newsItems = {};
                    result.reporters.forEach((name) => {
                        if (name) {
                            this.app.newsModule.newsItems[name] = [];
                        }
                    });
                    
                    // Load news from API
                    await this.app.newsModule.loadNewsFromAPI(roundId);
                }
            } else {
                console.warn('⚠️ [DEBUG] No reporters found or error:', result.error);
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
            const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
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
            const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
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
}


