import AbstractStage from './AbstractStage.js';
import showToast from '../toast.js';
import { getRawScores } from '../api.js';
import playSiren from '../siren.js';

export default class Step5Result extends AbstractStage {
    constructor({ roundIndex = 0, ...options } = {}) {
        super({ 
            durationMinutes: 60, 
            title: 'نتیجه مرحله', 
            showNews: false, 
            autoStart: true, 
            roundIndex, 
            ...options 
        });
        this.selectedEffectCard = null;
        this.showTable = false;
    }

    renderContent() {
        if (this.showTable) {
            return this.renderScoringTableSync();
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
            <div style="text-align: left; margin-top: 2rem;">
                ${this.roundIndex < 2 ? 
                    '<button id="next-round-btn" class="btn">شروع دور بعدی</button>' : 
                    '<button id="final-results-btn" class="btn">نتایج نهایی</button>'
                }
            </div>
        `;
    }

    async renderScoringTable() {
        // Load data from combined API
        const rawScoresRes = await getRawScores();
        
        if (!rawScoresRes.success) {
            showToast('خطا در بارگذاری داده‌ها', { type: 'error' });
            return '<div class="content-section"><p>خطا در بارگذاری داده‌ها</p></div>';
        }

        const { rules, incident, effect } = rawScoresRes.data;
        
        // Filter out invalidated laws and apply invalidated flag logic
        const ruleData = rules.map(rule => ({
            ...rule,
            sustainability: rule.sustainability,
            justice: rule.justice,
            innovation: rule.innovation
        }));
        
        const incidentData = incident;
        const effectData = effect;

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
        const finalGroupTotals = {
            group1: finalTotals.group1.sustainability + finalTotals.group1.justice + finalTotals.group1.innovation,
            group2: finalTotals.group2.sustainability + finalTotals.group2.justice + finalTotals.group2.innovation,
            group3: finalTotals.group3.sustainability + finalTotals.group3.justice + finalTotals.group3.innovation,
            raw: finalTotals.raw.sustainability + finalTotals.raw.justice + finalTotals.raw.innovation
        };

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
        if (this.showTable) {
            this.loadTableData();
            this.bindTableEvents();
        } else {
            this.bindSelectionEvents();
        }
    }

    async loadTableData() {
        const tbody = document.getElementById('scoring-table-body');
        if (!tbody) return;

        try {
            const tableHTML = await this.renderScoringTable();
            tbody.innerHTML = tableHTML;
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 2rem; color: red;">خطا در بارگذاری داده‌ها</td></tr>';
        }
    }

    bindSelectionEvents() {
        this.loadEffectCards();
        
        const select = document.getElementById('effect-card-select');
        const saveBtn = document.getElementById('save-effect-card');
        
        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                const selectedValue = select?.value;
                if (!selectedValue) {
                    showToast('لطفاً یک کارت اثرگذاری انتخاب کنید', { type: 'error' });
                    return;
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
        // Mock API call for effect cards
        const mockCards = [
            { id: 1, name: 'کارت اثرگذاری ۱' },
            { id: 2, name: 'کارت اثرگذاری ۲' },
            { id: 3, name: 'کارت اثرگذاری ۳' },
            { id: 4, name: 'کارت اثرگذاری ۴' },
            { id: 5, name: 'کارت اثرگذاری ۵' }
        ];
        
        const select = document.getElementById('effect-card-select');
        if (select) {
            mockCards.forEach(card => {
                const option = document.createElement('option');
                option.value = card.id;
                option.textContent = card.name;
                select.appendChild(option);
            });
        }
    }

    // Do not auto-advance when timer ends in Step 3
    onTimerComplete() {
        playSiren();
    }
}