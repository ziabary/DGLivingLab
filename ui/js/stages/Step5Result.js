import AbstractStage from './AbstractStage.js';
import showToast from '../toast.js';
import { getRawScores, saveImpactCard, getRoundCards, getApprovedProposals, getImpactCards, saveRoundScores, getRoundScores } from '../api.js';
import playSiren from '../siren.js';

export default class Step5Result extends AbstractStage {
    constructor(options = {}) {
        super({ 
            durationMinutes: 10, 
            title: 'نتیجه مرحله', 
            showNews: false, 
            autoStart: true, 
            ...options 
        });
        this.selectedEffectCard = null;
        this.showTable = false;
        this.roundCards = []; // کارت‌های این دور
        this.approvedProposals = []; // مصوبه‌های تصویب شده
    }

    renderContent() {
        if (this.showTable) {
            return this.renderScoringTableSync();
        }
        
        // Viewer: show placeholder until impact card is selected and results are computed
        if (this.app?.isViewerMode) {
            return `
                <div class="content-section" style="padding: 2rem;">
                    <p style="text-align: center; color: #95a5a6; font-size: 1.1rem;">
                        در انتظار انتخاب کارت اثرگذاری و محاسبه امتیازات
                    </p>
                </div>
            `;
        }

        return `
            <div class="content-section">
                <div class="form-section">
                    <label class="form-label">کارت‌های اثرگذاری مجاز:</label>
                    <select id="effect-card-select" class="form-input" style="width: 80rem;">
                        <option value="">انتخاب کارت اثرگذاری</option>
                    </select>
                </div>
                <div style="text-align: left; margin-top: 1rem;">
                    <button id="save-effect-card" class="btn">ذخیره و نمایش نتایج</button>
                </div>
            </div>
        `;
    }

    renderScoringTableSync() {
        return `
            <div class="scoring-table-container">
                <table class="scoring-table">
                    <thead>
                        <tr>
                            <th rowspan="3" class="table-header-main">مصوبه/اثر</th>
                            <th colspan="3" class="table-header-main">امتیاز خام</th>
                            <th colspan="3" class="table-header-group-1">گروه حکمرانی</th>
                            <th colspan="3" class="table-header-group-2">گروه بخش خصوصی</th>
                            <th colspan="3" class="table-header-group-3">گروه جامعه پژوهشی و مدنی</th>
                        </tr>
                        <tr>
                            <th rowspan="2" class="table-header-main">نوآوری</th>
                            <th rowspan="2" class="table-header-main">عدالت</th>
                            <th rowspan="2" class="table-header-main">پایداری</th>
                            <th class="table-header-group-1">نوآوری</th>
                            <th class="table-header-group-1">عدالت</th>
                            <th class="table-header-group-1">پایداری</th>
                            <th class="table-header-group-2">نوآوری</th>
                            <th class="table-header-group-2">عدالت</th>
                            <th class="table-header-group-2">پایداری</th>
                            <th class="table-header-group-3">نوآوری</th>
                            <th class="table-header-group-3">عدالت</th>
                            <th class="table-header-group-3">پایداری</th>
                        </tr>
                        <tr>
                            <th class="table-header-group-1">1</th>
                            <th class="table-header-group-1">2</th>
                            <th class="table-header-group-1">3</th>
                            <th class="table-header-group-2">3</th>
                            <th class="table-header-group-2">1</th>
                            <th class="table-header-group-2">2</th>
                            <th class="table-header-group-3">2</th>
                            <th class="table-header-group-3">2</th>
                            <th class="table-header-group-3">2</th>
                        </tr>
                    </thead>
                    <tbody id="scoring-table-body">
                        <tr><td colspan="13" style="text-align: center; padding: 2rem;">در حال بارگذاری...</td></tr>
                    </tbody>
                </table>
            </div>
            <div id="top-subgroup-container" style="margin-top: 1rem; text-align: center; color: #ecf0f1;">
                <span id="top-subgroup-text" style="font-weight: 700;"></span>
            </div>
            <div style="text-align: left; margin-top: 2rem;">
                ${this.app?.roundId ?? 1 < 2 ? 
                    '<button id="next-round-btn" class="btn">شروع دور بعدی</button>' : 
                    '<button id="final-results-btn" class="btn">نتایج نهایی</button>'
                }
            </div>
        `;
    }

    async renderScoringTable() {
        console.log('🔍 [DEBUG] Rendering scoring table...');
        console.log('🔍 [DEBUG] Approved proposals:', this.approvedProposals);
        console.log('🔍 [DEBUG] Round cards:', this.roundCards);
        
        // استفاده از داده‌های واقعی از دیتابیس
        const ruleData = this.approvedProposals.map(proposal => ({
            id: proposal.proposal_id,
            sustainability: proposal.score_sustainability || 0,
            justice: proposal.score_justice || 0,
            innovation: proposal.score_innovation || 0,
            invalidated: false // می‌توان بعداً منطق ابطال را اضافه کرد
        }));
        
        // پیدا کردن کارت واقعه
        const eventCard = this.roundCards.find(c => c.card_type === 'event');
        const incidentData = eventCard ? {
            number: eventCard.id,
            sustainability: eventCard.impact_sustainability || 0,
            justice: eventCard.impact_justice || 0,
            innovation: eventCard.impact_innovation || 0
        } : {
            number: 0,
            sustainability: 0,
            justice: 0,
            innovation: 0
        };
        
        // پیدا کردن کارت اثرگذاری
        const impactCard = this.roundCards.find(c => c.card_type === 'impact');
        const effectData = impactCard ? {
            number: impactCard.id,
            sustainability: impactCard.impact_sustainability || 0,
            justice: impactCard.impact_justice || 0,
            innovation: impactCard.impact_innovation || 0
        } : {
            number: 0,
            sustainability: 0,
            justice: 0,
            innovation: 0
        };
        
        console.log('📊 [DEBUG] Incident data:', incidentData);
        console.log('📊 [DEBUG] Effect data:', effectData);
        console.log('📊 [DEBUG] Rules count:', ruleData.length);

        // Calculate scores with multipliers
        const multipliers = {
            group1: { sustainability: 3, justice: 2, innovation: 1 },
            group2: { sustainability: 2, justice: 1, innovation: 3 },
            group3: { sustainability: 2, justice: 2, innovation: 2 }
        };

        const calculateRow = (rule) => {
            const group1 = {
                sustainability: rule.sustainability * multipliers.group1.sustainability * (rule.invalidated ? 0 : 1),
                justice: rule.justice * multipliers.group1.justice * (rule.invalidated ? 0 : 1),
                innovation: rule.innovation * multipliers.group1.innovation * (rule.invalidated ? 0 : 1)
            };
            const group2 = {
                sustainability: rule.sustainability * multipliers.group2.sustainability * (rule.invalidated ? 0 : 1),
                justice: rule.justice * multipliers.group2.justice * (rule.invalidated ? 0 : 1),
                innovation: rule.innovation * multipliers.group2.innovation * (rule.invalidated ? 0 : 1)
            };
            const group3 = {
                sustainability: rule.sustainability * multipliers.group3.sustainability * (rule.invalidated ? 0 : 1),
                justice: rule.justice * multipliers.group3.justice * (rule.invalidated ? 0 : 1),
                innovation: rule.innovation * multipliers.group3.innovation * (rule.invalidated ? 0 : 1)
            };
            const raw = {
                sustainability: rule.sustainability,
                justice: rule.justice,
                innovation: rule.innovation
            };
            return { group1, group2, group3, raw };
        };

        // Calculate all rows
        const rows = ruleData.map(mosavabeh => ({
            name: `مصوبه ${mosavabeh.id}${mosavabeh.invalidated ? ' (ملغی)' : ''}`,
            ...calculateRow(mosavabeh)
        }));

        // Calculate initial totals
        const initialTotals = {
            group1: { sustainability: 0, justice: 0, innovation: 0 },
            group2: { sustainability: 0, justice: 0, innovation: 0 },
            group3: { sustainability: 0, justice: 0, innovation: 0 },
            raw: { sustainability: 0, justice: 0, innovation: 0 }
        };

        rows.forEach(row => {
            Object.keys(initialTotals).forEach(group => {
                initialTotals[group].sustainability += row[group].sustainability;
                initialTotals[group].justice += row[group].justice;
                initialTotals[group].innovation += row[group].innovation;
            });
        });

        // Calculate final totals (initial + vagheh + asargozari)
        const finalTotals = {
            group1: {
                sustainability: initialTotals.group1.sustainability + incidentData.sustainability * multipliers.group1.sustainability + effectData.sustainability * multipliers.group1.sustainability,
                justice: initialTotals.group1.justice + incidentData.justice * multipliers.group1.justice + effectData.justice * multipliers.group1.justice,
                innovation: initialTotals.group1.innovation + incidentData.innovation * multipliers.group1.innovation + effectData.innovation * multipliers.group1.innovation
            },
            group2: {
                sustainability: initialTotals.group2.sustainability + incidentData.sustainability * multipliers.group2.sustainability + effectData.sustainability * multipliers.group2.sustainability,
                justice: initialTotals.group2.justice + incidentData.justice * multipliers.group2.justice + effectData.justice * multipliers.group2.justice,
                innovation: initialTotals.group2.innovation + incidentData.innovation * multipliers.group2.innovation + effectData.innovation * multipliers.group2.innovation
            },
            group3: {
                sustainability: initialTotals.group3.sustainability + incidentData.sustainability * multipliers.group3.sustainability + effectData.sustainability * multipliers.group3.sustainability,
                justice: initialTotals.group3.justice + incidentData.justice * multipliers.group3.justice + effectData.justice * multipliers.group3.justice,
                innovation: initialTotals.group3.innovation + incidentData.innovation * multipliers.group3.innovation + effectData.innovation * multipliers.group3.innovation
            },
            raw: {
                sustainability: initialTotals.raw.sustainability + incidentData.sustainability + effectData.sustainability,
                justice: initialTotals.raw.justice + incidentData.justice + effectData.justice,
                innovation: initialTotals.raw.innovation + incidentData.innovation + effectData.innovation
            }
        };

        // Calculate total sum for each group (sum of all three columns)
        let finalGroupTotals = {
            group1: finalTotals.group1.sustainability + finalTotals.group1.justice + finalTotals.group1.innovation,
            group2: finalTotals.group2.sustainability + finalTotals.group2.justice + finalTotals.group2.innovation,
            group3: finalTotals.group3.sustainability + finalTotals.group3.justice + finalTotals.group3.innovation,
            raw: finalTotals.raw.sustainability + finalTotals.raw.justice + finalTotals.raw.innovation
        };

        // If server-saved totals exist (authoritative), override for viewer to match controller exactly
        if (this.app?.isViewerMode && this.savedGroupTotals) {
            finalGroupTotals = { ...finalGroupTotals, ...this.savedGroupTotals };
        }
        
        // Store finalGroupTotals for saving to database later
        this.finalGroupTotals = finalGroupTotals;

        const formatNumber = (num) => num < 0 ? `${Math.abs(num)}-` : String(num);

        return `
            ${rows.map(row => `
                <tr>
                    <td class="table-cell-main">${row.name}</td>
                    <td class="table-cell-raw">${formatNumber(row.raw.innovation)}</td>
                    <td class="table-cell-raw">${formatNumber(row.raw.justice)}</td>
                    <td class="table-cell-raw">${formatNumber(row.raw.sustainability)}</td>
                    <td class="table-cell-group-1">${formatNumber(row.group1.innovation)}</td>
                    <td class="table-cell-group-1">${formatNumber(row.group1.justice)}</td>
                    <td class="table-cell-group-1">${formatNumber(row.group1.sustainability)}</td>
                    <td class="table-cell-group-2">${formatNumber(row.group2.innovation)}</td>
                    <td class="table-cell-group-2">${formatNumber(row.group2.justice)}</td>
                    <td class="table-cell-group-2">${formatNumber(row.group2.sustainability)}</td>
                    <td class="table-cell-group-3">${formatNumber(row.group3.innovation)}</td>
                    <td class="table-cell-group-3">${formatNumber(row.group3.justice)}</td>
                    <td class="table-cell-group-3">${formatNumber(row.group3.sustainability)}</td>
                </tr>
            `).join('')}
            <tr>
                <td class="table-cell-main">جمع اولیه</td>
                <td class="table-cell-raw" colspan=3>${formatNumber(initialTotals.raw.innovation + initialTotals.raw.justice + initialTotals.raw.sustainability)}</td>
                <td class="table-cell-group-1" colspan=3>${formatNumber(initialTotals.group1.innovation + initialTotals.group1.justice + initialTotals.group1.sustainability)}</td>
                <td class="table-cell-group-2" colspan=3>${formatNumber(initialTotals.group2.innovation + initialTotals.group2.justice + initialTotals.group2.sustainability)}</td>
                <td class="table-cell-group-3" colspan=3>${formatNumber(initialTotals.group3.innovation + initialTotals.group3.justice + initialTotals.group3.sustainability)}</td>
            </tr>
            <tr>
                <td class="table-cell-main">اعمال کارت واقعه (${incidentData.number})</td>
                <td class="table-cell-raw">${formatNumber(incidentData.innovation)}</td>
                <td class="table-cell-raw">${formatNumber(incidentData.justice)}</td>
                <td class="table-cell-raw">${formatNumber(incidentData.sustainability)}</td>
                <td class="table-cell-group-1">${formatNumber(incidentData.innovation * multipliers.group1.innovation)}</td>
                <td class="table-cell-group-1">${formatNumber(incidentData.justice * multipliers.group1.justice)}</td>
                <td class="table-cell-group-1">${formatNumber(incidentData.sustainability * multipliers.group1.sustainability)}</td>
                <td class="table-cell-group-2">${formatNumber(incidentData.innovation * multipliers.group2.innovation)}</td>
                <td class="table-cell-group-2">${formatNumber(incidentData.justice * multipliers.group2.justice)}</td>
                <td class="table-cell-group-2">${formatNumber(incidentData.sustainability * multipliers.group2.sustainability)}</td>
                <td class="table-cell-group-3">${formatNumber(incidentData.innovation * multipliers.group3.innovation)}</td>
                <td class="table-cell-group-3">${formatNumber(incidentData.justice * multipliers.group3.justice)}</td>
                <td class="table-cell-group-3">${formatNumber(incidentData.sustainability * multipliers.group3.sustainability)}</td>
            </tr>
            <tr>
                <td class="table-cell-main">اعمال کارت اثرگذاری (${effectData.number})</td>
                <td class="table-cell-raw">${formatNumber(effectData.innovation)}</td>
                <td class="table-cell-raw">${formatNumber(effectData.justice)}</td>
                <td class="table-cell-raw">${formatNumber(effectData.sustainability)}</td>
                <td class="table-cell-group-1">${formatNumber(effectData.innovation * multipliers.group1.innovation)}</td>
                <td class="table-cell-group-1">${formatNumber(effectData.justice * multipliers.group1.justice)}</td>
                <td class="table-cell-group-1">${formatNumber(effectData.sustainability * multipliers.group1.sustainability)}</td>
                <td class="table-cell-group-2">${formatNumber(effectData.innovation * multipliers.group2.innovation)}</td>
                <td class="table-cell-group-2">${formatNumber(effectData.justice * multipliers.group2.justice)}</td>
                <td class="table-cell-group-2">${formatNumber(effectData.sustainability * multipliers.group2.sustainability)}</td>
                <td class="table-cell-group-3">${formatNumber(effectData.innovation * multipliers.group3.innovation)}</td>
                <td class="table-cell-group-3">${formatNumber(effectData.justice * multipliers.group3.justice)}</td>
                <td class="table-cell-group-3">${formatNumber(effectData.sustainability * multipliers.group3.sustainability)}</td>
            </tr>
            <tr class="table-cell-main-sum">
                <td class="table-cell-main">جمع نهایی</td>
                <td class="table-cell-raw" colspan=3 style="background-color: #222;"></td>
                <td class="table-cell-group-1" colspan=3>${formatNumber(finalGroupTotals.group1)}</td>
                <td class="table-cell-group-2" colspan=3>${formatNumber(finalGroupTotals.group2)}</td>
                <td class="table-cell-group-3" colspan=3>${formatNumber(finalGroupTotals.group3)}</td>
            </tr>
        `;
    }

    bindEvents() {
        // In viewer mode, start polling for impact card and results
        if (this.app?.isViewerMode) {
            this.startViewerPolling();
        }

        if (this.showTable) {
            this.loadTableData();
            this.bindTableEvents();
        } else {
            this.bindSelectionEvents();
        }
    }

    startViewerPolling() {
        console.log('📺 [Step5] Starting viewer polling for impact card and results...');
        
        // Initial check
        this.checkForImpactCardAndResults();
        
        // Poll every 2 seconds for impact card and results
        this.viewerPollInterval = setInterval(() => {
            this.checkForImpactCardAndResults();
        }, 2000);
    }

    async checkForImpactCardAndResults() {
        try {
            const roundId = this.app?.dbRoundId || ((this.app?.roundId ?? 1) + 1);
            console.log('🔍 [Step5] Checking for impact card in round:', roundId);
            
            const cardsResult = await getRoundCards(roundId);
            const cards = (cardsResult.success && cardsResult.data) ? cardsResult.data : [];
            const hasImpact = cards.some(c => c.card_type === 'impact');
            
            console.log('🔍 [Step5] Cards found:', cards.length, 'Has impact card:', hasImpact);
            
            if (hasImpact && !this.showTable) {
                console.log('✅ [Step5] Impact card detected, switching to results view');
                this.showTable = true;
                
                // Stop polling since we found the impact card
                if (this.viewerPollInterval) {
                    clearInterval(this.viewerPollInterval);
                    this.viewerPollInterval = null;
                }
                
                // Re-render the stage content to show the table
                if (this.app && typeof this.app.gotoStage === 'function') {
                    this.app.gotoStage(this, { skipTimerInit: true });
                }
            }
        } catch (e) {
            console.error('❌ [Step5] Error checking for impact card:', e);
        }
    }

    // Clean up polling when stage is destroyed
    onDestroy() {
        if (this.viewerPollInterval) {
            clearInterval(this.viewerPollInterval);
            this.viewerPollInterval = null;
        }
    }

    // Update from comprehensive viewer state (called by app.js)
    updateFromViewerState(viewerState) {
        console.log('📺 [Step5] Updating from viewer state:', viewerState);
        
        // Check if we have cards data in the viewer state
        if (viewerState.cards && Array.isArray(viewerState.cards)) {
            const hasImpact = viewerState.cards.some(c => c.card_type === 'impact');
            console.log('📺 [Step5] Viewer state has cards:', viewerState.cards.length, 'Has impact card:', hasImpact);
            
            if (hasImpact && !this.showTable) {
                console.log('✅ [Step5] Impact card detected in viewer state, switching to results view');
                this.showTable = true;
                
                // Stop polling since we found the impact card
                if (this.viewerPollInterval) {
                    clearInterval(this.viewerPollInterval);
                    this.viewerPollInterval = null;
                }
                
                // Re-render the stage content to show the table
                if (this.app && typeof this.app.gotoStage === 'function') {
                    this.app.gotoStage(this, { skipTimerInit: true });
                }
            }
        }
        
        // Check if we have approved proposals data
        if (viewerState.approvedProposals && Array.isArray(viewerState.approvedProposals)) {
            console.log('📺 [Step5] Viewer state has approved proposals:', viewerState.approvedProposals.length);
            this.approvedProposals = viewerState.approvedProposals;
        }
        
        // Check if we have round cards data
        if (viewerState.roundCards && Array.isArray(viewerState.roundCards)) {
            console.log('📺 [Step5] Viewer state has round cards:', viewerState.roundCards.length);
            this.roundCards = viewerState.roundCards;
        }
    }

    async loadTableData() {
        const tbody = document.getElementById('scoring-table-body');
        if (!tbody) return;

        try {
            const currentDbRoundId = this.app?.dbRoundId || ((this.app?.roundId ?? 1) + 1);
            const step1DbRoundId = this.app?.step1DbRoundId || null;
            const step4DbRoundId = this.app?.step4DbRoundId || null;
            
            // Prefer already-synced data in viewer mode to avoid discrepancies
            if (!(this.app?.isViewerMode && Array.isArray(this.roundCards) && this.roundCards.length > 0)) {
                // Load cards: event from Step1, impact from current (Step5)
                console.log('🔍 [DEBUG] Loading Step1 cards for event, dbRoundId:', step1DbRoundId);
                const step1Cards = step1DbRoundId ? await getRoundCards(step1DbRoundId) : { success: false };
                console.log('🔍 [DEBUG] Loading Step5 cards for impact, dbRoundId:', currentDbRoundId);
                const currentCards = await getRoundCards(currentDbRoundId);

                const cardsA = (step1Cards.success && step1Cards.data) ? step1Cards.data : [];
                const cardsB = (currentCards.success && currentCards.data) ? currentCards.data : [];
                // Merge keeping latest of each type (impact from Step5 overrides)
                const merged = [];
                const byType = {};
                [...cardsA, ...cardsB].forEach(c => { byType[c.card_type] = c; });
                Object.keys(byType).forEach(k => merged.push(byType[k]));
                this.roundCards = merged;
                console.log('✅ [DEBUG] Merged cards:', this.roundCards);
            } else {
                console.log('📺 [DEBUG] Using viewer-synced roundCards (no refetch)');
            }
            
            // Load approved proposals from database
            if (!(this.app?.isViewerMode && Array.isArray(this.approvedProposals) && this.approvedProposals.length > 0)) {
                const approvedRoundId = step4DbRoundId || currentDbRoundId;
                console.log('🔍 [DEBUG] Loading approved proposals from voting round:', approvedRoundId);
                const proposalsResult = await getApprovedProposals(approvedRoundId);
                if (proposalsResult.success && proposalsResult.data) {
                    console.log('✅ [DEBUG] Approved proposals loaded:', proposalsResult.data);
                    this.approvedProposals = proposalsResult.data;
                } else {
                    console.warn('⚠️ [DEBUG] No approved proposals found or error:', proposalsResult.error);
                    this.approvedProposals = [];
                }
            } else {
                console.log('📺 [DEBUG] Using viewer-synced approvedProposals (no refetch)');
            }
            
            const tableHTML = await this.renderScoringTable();
            tbody.innerHTML = tableHTML;
            
            // Save final scores to database
            if (this.finalGroupTotals) {
                console.log('💾 Saving final scores to database:', this.finalGroupTotals);
                
                const scores = {
                    'حاکمیت': this.finalGroupTotals.group1,
                    'بخش خصوصی': this.finalGroupTotals.group2,
                    'جامعه پژوهشی و فعالین اجتماعی': this.finalGroupTotals.group3
                };
                
                const result = await saveRoundScores(currentDbRoundId, scores);
                if (result.success) {
                    console.log('✅ Final scores saved successfully');
                } else {
                    console.error('❌ Failed to save final scores:', result.error);
                }
            }

            // Fetch and display top subgroup by individual score (player satisfaction)
            try {
                // Also fetch authoritative group totals to align with controller if available
                const [playerRes, groupRes] = await Promise.all([
                    getRoundScores(currentDbRoundId, 'player'),
                    getRoundScores(currentDbRoundId, 'group')
                ]);

                if (groupRes.success && groupRes.data && Array.isArray(groupRes.data.groupScores)) {
                    const mapByName = {};
                    groupRes.data.groupScores.forEach(g => { mapByName[g.group_name] = g.total ?? g.final_score ?? 0; });
                    // Map fixed names to table columns order
                    this.savedGroupTotals = {
                        group1: mapByName['حاکمیت'] ?? undefined,
                        group2: mapByName['بخش خصوصی'] ?? undefined,
                        group3: mapByName['جامعه پژوهشی و فعالین اجتماعی'] ?? undefined
                    };
                    // Re-render final row with saved totals if present
                    if (this.savedGroupTotals.group1 != null || this.savedGroupTotals.group2 != null || this.savedGroupTotals.group3 != null) {
                        // Replace final row values post-render
                        const cells = document.querySelectorAll('.table-cell-main-sum td');
                        // safer: directly replace by ids would require ids; skip DOM rewrite here as we already pass on next render
                    }
                }

                const scoresResult = playerRes;
                if (scoresResult.success && scoresResult.data && scoresResult.data.playerScores) {
                    const players = scoresResult.data.playerScores;
                    if (Array.isArray(players) && players.length > 0) {
                        // Each entry has { name, playerNumber, rounds, totalScore }
                        // We'll determine subgroup by the highest round score in this round if available
                        let top = null;
                        players.forEach(p => {
                            // Some APIs might include per-round detail; fall back to totalScore
                            const score = p.totalScore ?? 0;
                            const subgroup = p.subgroup_name || p.subgroup || p.rounds?.[`round${this.app?.roundId}`]?.subgroup || '';
                            if (top == null || score > top.score) {
                                top = { subgroup, score };
                            }
                        });
                        const el = document.getElementById('top-subgroup-text');
                        if (el && top && top.subgroup) {
                            el.textContent = `زیرگروه برتر در امتیاز فردی: ${top.subgroup}`;
                        }
                    }
                }
            } catch (e) {
                // Non-fatal
            }
        } catch (error) {
            console.error('❌ [DEBUG] Error loading table data:', error);
            tbody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 2rem; color: red;">خطا در بارگذاری داده‌ها</td></tr>';
        }
    }

    bindSelectionEvents() {
        this.loadEffectCards();
        
        const select = document.getElementById('effect-card-select');
        const saveBtn = document.getElementById('save-effect-card');
        
        if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
                const selectedValue = select?.value;
                if (!selectedValue) {
                    showToast('لطفاً یک کارت اثرگذاری انتخاب کنید', { type: 'error' });
                    return;
                }
                
                // Save impact card to database
                const roundId = this.app?.dbRoundId || ((this.app?.roundId ?? 1) + 1);
                console.log('🔍 [DEBUG] Saving impact card:', selectedValue, 'for round:', roundId);
                
                const result = await saveImpactCard(roundId, selectedValue);
                if (result.success) {
                    console.log('✅ [DEBUG] Impact card saved successfully');
                } else {
                    console.error('❌ [DEBUG] Failed to save impact card:', result.error);
                }
                
                this.selectedEffectCard = selectedValue;
                this.showTable = true;
                // Re-render the stage content
                if (this.app && typeof this.app.gotoStage === 'function') {
                    this.app.gotoStage(this, { skipTimerInit: true });
                }
            });
        }
    }

    bindTableEvents() {
        const nextRoundBtn = document.getElementById('next-round-btn');
        const finalResultsBtn = document.getElementById('final-results-btn');
        
        if (nextRoundBtn) {
            nextRoundBtn.addEventListener('click', () => {
                // Let the stage complete naturally to trigger onStageComplete flow
                if (this.app && typeof this.app.onStageComplete === 'function') {
                    this.app.onStageComplete(this);
                }
            });
        }
        
        if (finalResultsBtn) {
            finalResultsBtn.addEventListener('click', () => {
                // Let the stage complete naturally to trigger onStageComplete flow
                if (this.app && typeof this.app.onStageComplete === 'function') {
                    this.app.onStageComplete(this);
                }
            });
        }
    }

    async loadEffectCards() {
        // Load impact cards from database
        const result = await getImpactCards();
        
        if (!result.success || !result.data) {
            console.error('❌ Failed to load impact cards:', result.error);
            showToast('خطا در بارگذاری کارت‌های اثرگذاری', { type: 'error' });
            return;
        }
        
        const impactCards = result.data;
        console.log('✅ Loaded impact cards:', impactCards);
        
        const select = document.getElementById('effect-card-select');
        if (select) {
            impactCards.forEach(card => {
                const option = document.createElement('option');
                option.value = card.id;
                // Show card text or short description
                option.textContent = `${card.id} - ${card.short || card.text}`;
                select.appendChild(option);
            });
        }
    }

    // Do not auto-advance when timer ends in Step 3
    onTimerComplete() {
        playSiren();
    }
}