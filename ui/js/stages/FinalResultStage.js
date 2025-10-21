import AbstractStage from './AbstractStage.js';
import { getRawScores, getUserScores, getPlayerScores, getGroupScores } from '../api.js';

export default class FinalResultStage extends AbstractStage {
    constructor(options = {}) {
        super({ 
            durationMinutes: 30, 
            title: 'نتیجه نهایی', 
            showNews: false, 
            autoStart: true,
            showTimerButton: false 
        });
    }

    renderContent() {
        return `
            <h1 class="section-title">نتیجه نهایی</h1>
            <div id="group-results-table"></div>
            <div id="user-scores-table" style="margin-top: 3rem;"></div>
            <div style="text-align: left; margin-top: 3rem; padding-top: 2rem; border-top: 1px solid #ccc;">
                <button id="print-results-btn" class="btn">چاپ نتایج</button>
            </div>
        `;
    }

    bindEvents() {
        this.loadGroupResults();
        this.loadUserScores();
        this.bindPrintButton();
    }

    bindPrintButton() {
        const printBtn = document.getElementById('print-results-btn');
        if (printBtn) {
            printBtn.addEventListener('click', () => {
                this.printResults();
            });
        }
    }

    printResults() {
        // Get the current date for the report
        const currentDate = new Date().toLocaleDateString('fa-IR');
        
        // Get the tables content
        const groupTable = document.querySelector('#group-results-table .scoring-table-container');
        const userTable = document.querySelector('#user-scores-table .scoring-table-container');
        
        if (!groupTable || !userTable) {
            alert('جداول هنوز بارگذاری نشده‌اند. لطفاً کمی صبر کنید.');
            return;
        }

        // Create a new window for printing
        const printWindow = window.open('', '_blank');
        
        if (!printWindow) {
            alert('نمی‌توان پنجره چاپ را باز کرد. لطفاً popup blocker را غیرفعال کنید.');
            return;
        }

        // Create clean print content without backgrounds
        const printContent = `
            <!DOCTYPE html>
            <html dir="rtl" lang="fa">
            <head>
                <meta charset="UTF-8">
                <title>گزارش نتایج نهایی</title>
                <style>
                    @page {
                        size: A4;
                        margin: 1cm;
                    }
                    
                    body {
                        font-family: 'IranSansX', Arial, sans-serif;
                        font-size: 12px;
                        line-height: 1.4;
                        color: #000;
                        margin: 0;
                        padding: 20px;
                        background: white;
                    }
                    
                    .print-header {
                        text-align: center;
                        margin-bottom: 30px;
                        border-bottom: 2px solid #000;
                        padding-bottom: 15px;
                    }
                    
                    .print-logos {
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        margin-bottom: 20px;
                        gap: 20px;
                    }
                    
                    .print-logo {
                        max-height: 60px;
                        max-width: 120px;
                        object-fit: contain;
                    }
                    
                    .print-title {
                        font-size: 18px;
                        font-weight: bold;
                        margin-bottom: 8px;
                        color: #000;
                    }
                    
                    .print-date {
                        font-size: 14px;
                        color: #333;
                    }
                    
                    .print-section {
                        margin-bottom: 30px;
                        page-break-inside: avoid;
                    }
                    
                    .print-section h3 {
                        font-size: 16px;
                        margin-bottom: 15px;
                        color: #000;
                        border-bottom: 1px solid #ccc;
                        padding-bottom: 8px;
                    }
                    
                    .scoring-table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 10px;
                        margin-bottom: 20px;
                        background: white;
                    }
                    
                    .scoring-table th,
                    .scoring-table td {
                        border: 1px solid #000;
                        padding: 6px;
                        text-align: center;
                        font-weight: 600;
                        background: white !important;
                        color: #000 !important;
                    }
                    
                    .table-header-main {
                        background: #f0f0f0 !important;
                        color: #000 !important;
                        font-weight: 700;
                    }
                    
                    .table-header-group-1,
                    .table-header-group-2,
                    .table-header-group-3 {
                        background: #e0e0e0 !important;
                        color: #000 !important;
                        font-weight: 700;
                    }
                    
                    .table-cell-main {
                        background: #f8f8f8 !important;
                        font-weight: 700;
                        text-align: right;
                        padding-right: 10px;
                    }
                    
                    .table-cell-group-1,
                    .table-cell-group-2,
                    .table-cell-group-3 {
                        background: white !important;
                        font-weight: 600;
                    }
                    
                    .winner {
                        background: #ffffcc !important;
                        font-weight: bold !important;
                    }
                    
                    /* Remove all colored backgrounds for print */
                    .table-cell-group-1,
                    .table-cell-group-2,
                    .table-cell-group-3,
                    .table-header-group-1,
                    .table-header-group-2,
                    .table-header-group-3 {
                        background: white !important;
                        color: #000 !important;
                    }
                    
                    @media print {
                        body { 
                            margin: 0; 
                            padding: 15px;
                            background: white !important;
                        }
                        .print-section { page-break-inside: avoid; }
                        .scoring-table { background: white !important; }
                    }
                </style>
            </head>
            <body>
                <div class="print-header">
                    <div class="print-logos">
                        <img src="ui/img/logo1.png" alt="Logo 1" class="print-logo">
                        <img src="ui/img/logo2.png" alt="Logo 2" class="print-logo">
                        <img src="ui/img/logo3.png" alt="Logo 3" class="print-logo">
                        <img src="ui/img/logo4.png" alt="Logo 4" class="print-logo">
                    </div>
                    <div class="print-title">گزارش نتایج نهایی آزمایشگاه زنده تنظیم‌گری داده‌ها</div>
                    <div class="print-date">تاریخ: ${currentDate}</div>
                </div>
                
                <div class="print-section">
                    <h3>نتایج گروه‌ها در سه دور</h3>
                    ${groupTable.innerHTML}
                </div>
                
                <div class="print-section">
                    <h3>امتیازات کاربران</h3>
                    ${userTable.innerHTML}
                </div>
            </body>
            </html>
        `;

        // Write content to new window
        printWindow.document.write(printContent);
        printWindow.document.close();
        
        // Wait for content to load, then print
        printWindow.onload = function() {
            setTimeout(() => {
                printWindow.focus();
                printWindow.print();
                // Close window after print dialog
                setTimeout(() => {
                    printWindow.close();
                }, 1000);
            }, 100);
        };
    }

    async loadGroupResults() {
        const container = document.getElementById('group-results-table');
        if (!container) return;

        try {
            // Get lab ID from current state
            const labId = this.app?.labId || 1;
            
            console.log('📊 Loading group results for lab:', labId);
            
            const groupScoresRes = await getGroupScores(labId);
            if (!groupScoresRes.success) {
                console.error('❌ Failed to load group scores:', groupScoresRes.error);
                container.innerHTML = '<p>خطا در بارگذاری نتایج گروه‌ها</p>';
                return;
            }

            console.log('✅ Group scores loaded:', groupScoresRes.rounds);
            
            const rounds = groupScoresRes.rounds || [];
            
            if (rounds.length === 0) {
                container.innerHTML = '<p>هنوز اطلاعاتی برای نمایش وجود ندارد</p>';
                return;
            }

            // Calculate final totals
            const finalTotals = this.calculateFinalTotals(rounds);

            container.innerHTML = this.renderGroupResultsTable(rounds, finalTotals);
        } catch (error) {
            console.error('❌ Error loading group results:', error);
            container.innerHTML = '<p>خطا در بارگذاری نتایج</p>';
        }
    }

    async loadUserScores() {
        const container = document.getElementById('user-scores-table');
        if (!container) return;

        try {
            // Get lab ID from current state
            const labId = this.app?.labId || 1;
            
            console.log('👥 Loading player scores for lab:', labId);
            
            const playerScoresRes = await getPlayerScores(labId);
            if (!playerScoresRes.success) {
                console.error('❌ Failed to load player scores:', playerScoresRes.error);
                container.innerHTML = '<p>خطا در بارگذاری امتیازات کاربران</p>';
                return;
            }

            console.log('✅ Player scores loaded:', playerScoresRes.players);
            
            const players = playerScoresRes.players || [];
            
            if (players.length === 0) {
                container.innerHTML = '<p>هنوز اطلاعاتی برای نمایش وجود ندارد</p>';
                return;
            }

            // Already sorted by API
            container.innerHTML = this.renderUserScoresTable(players);
        } catch (error) {
            console.error('❌ Error loading player scores:', error);
            container.innerHTML = '<p>خطا در بارگذاری امتیازات کاربران</p>';
        }
    }

    calculateRoundResults(rules, incident, effect, round) {
        const multipliers = {
            group1: { sustainability: 3, justice: 2, innovation: 1 },
            group2: { sustainability: 2, justice: 1, innovation: 3 },
            group3: { sustainability: 2, justice: 2, innovation: 2 }
        };

        // Filter rules for this round (mock logic - in real app this would be based on round data)
        const roundRules = rules.filter(rule => !rule.invalidated);
        
        let group1Total = 0, group2Total = 0, group3Total = 0;

        roundRules.forEach(rule => {
            group1Total += (rule.sustainability * multipliers.group1.sustainability) + 
                         (rule.justice * multipliers.group1.justice) + 
                         (rule.innovation * multipliers.group1.innovation);
            
            group2Total += (rule.sustainability * multipliers.group2.sustainability) + 
                         (rule.justice * multipliers.group2.justice) + 
                         (rule.innovation * multipliers.group2.innovation);
            
            group3Total += (rule.sustainability * multipliers.group3.sustainability) + 
                         (rule.justice * multipliers.group3.justice) + 
                         (rule.innovation * multipliers.group3.innovation);
        });

        // Add incident and effect scores
        group1Total += (incident.sustainability * multipliers.group1.sustainability) + 
                      (incident.justice * multipliers.group1.justice) + 
                      (incident.innovation * multipliers.group1.innovation) +
                      (effect.sustainability * multipliers.group1.sustainability) + 
                      (effect.justice * multipliers.group1.justice) + 
                      (effect.innovation * multipliers.group1.innovation);

        group2Total += (incident.sustainability * multipliers.group2.sustainability) + 
                      (incident.justice * multipliers.group2.justice) + 
                      (incident.innovation * multipliers.group2.innovation) +
                      (effect.sustainability * multipliers.group2.sustainability) + 
                      (effect.justice * multipliers.group2.justice) + 
                      (effect.innovation * multipliers.group2.innovation);

        group3Total += (incident.sustainability * multipliers.group3.sustainability) + 
                      (incident.justice * multipliers.group3.justice) + 
                      (incident.innovation * multipliers.group3.innovation) +
                      (effect.sustainability * multipliers.group3.sustainability) + 
                      (effect.justice * multipliers.group3.justice) + 
                      (effect.innovation * multipliers.group3.innovation);

        return {
            round: round + 1,
            group1: group1Total,
            group2: group2Total,
            group3: group3Total
        };
    }

    calculateFinalTotals(rounds) {
        const totals = {
            'حاکمیت': 0,
            'بخش خصوصی': 0,
            'جامعه پژوهشی و فعالین اجتماعی': 0
        };
        
        for (const round of rounds) {
            for (const [groupName, score] of Object.entries(round.scores || {})) {
                totals[groupName] = (totals[groupName] || 0) + score;
            }
        }
        
        return totals;
    }

    renderGroupResultsTable(rounds, finalTotals) {
        const formatNumber = (num) => num < 0 ? `${Math.abs(num)}-` : String(Math.round(num));

        return `
            <div class="scoring-table-container">
                <table class="scoring-table">
                    <thead>
                        <tr>
                            <th class="table-header-main">دور</th>
                            <th class="table-header-group-1">گروه حکمرانی</th>
                            <th class="table-header-group-2">گروه بخش خصوصی</th>
                            <th class="table-header-group-3">گروه جامعه پژوهشی و مدنی</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rounds.map(round => {
                            const scores = round.scores || {};
                            const group1Score = scores['حاکمیت'] || 0;
                            const group2Score = scores['بخش خصوصی'] || 0;
                            const group3Score = scores['جامعه پژوهشی و فعالین اجتماعی'] || 0;
                            
                            return `
                                <tr>
                                    <td class="table-cell-main">دور ${round.round}</td>
                                    <td class="table-cell-group-1 ${group1Score > group2Score && group1Score > group3Score ? 'winner' : ''}">${formatNumber(group1Score)}</td>
                                    <td class="table-cell-group-2 ${group2Score > group1Score && group2Score > group3Score ? 'winner' : ''}">${formatNumber(group2Score)}</td>
                                    <td class="table-cell-group-3 ${group3Score > group1Score && group3Score > group2Score ? 'winner' : ''}">${formatNumber(group3Score)}</td>
                                </tr>
                            `;
                        }).join('')}
                        <tr style="font-weight: bold; background-color: #f0f0f0;">
                            <td class="table-cell-main">جمع نهایی</td>
                            <td class="table-cell-group-1">${formatNumber(finalTotals['حاکمیت'] || 0)}</td>
                            <td class="table-cell-group-2">${formatNumber(finalTotals['بخش خصوصی'] || 0)}</td>
                            <td class="table-cell-group-3">${formatNumber(finalTotals['جامعه پژوهشی و فعالین اجتماعی'] || 0)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
    }

    renderUserScoresTable(players) {
        const formatNumber = (num) => num < 0 ? `${Math.abs(num)}-` : String(Math.round(num));

        return `
            <div class="scoring-table-container">
                <table class="scoring-table">
                    <thead>
                        <tr>
                            <th rowspan="2" class="table-header-main">رتبه</th>
                            <th rowspan="2" class="table-header-main">نام کاربر</th>
                            <th colspan="2" class="table-header-main">دور اول</th>
                            <th colspan="2" class="table-header-main">دور دوم</th>
                            <th colspan="2" class="table-header-main">دور سوم</th>
                            <th rowspan="2" class="table-header-main">امتیاز کل</th>
                        </tr>
                        <tr>
                            <th class="table-header-main">گروه</th>
                            <th class="table-header-main">امتیاز</th>
                            <th class="table-header-main">گروه</th>
                            <th class="table-header-main">امتیاز</th>
                            <th class="table-header-main">گروه</th>
                            <th class="table-header-main">امتیاز</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${players.map((player, index) => {
                            // Helper function to get group abbreviation and color
                            const getGroupAbbr = (group) => {
                                const groupMap = {
                                    'حاکمیت': { abbr: 'حکم', color: '#4CAF50' },
                                    'بخش خصوصی': { abbr: 'خصوص', color: '#2196F3' },
                                    'جامعه پژوهشی و فعالین اجتماعی': { abbr: 'پژوه', color: '#f44336' }
                                };
                                return groupMap[group] || { abbr: 'نامش', color: '#666' };
                            };
                            
                            const round1 = player.rounds?.round1 || {};
                            const round2 = player.rounds?.round2 || {};
                            const round3 = player.rounds?.round3 || {};
                            
                            const group1 = getGroupAbbr(round1.group || '');
                            const group2 = getGroupAbbr(round2.group || '');
                            const group3 = getGroupAbbr(round3.group || '');
                            
                            return `
                                <tr>
                                    <td class="table-cell-main">${index + 1}</td>
                                    <td class="table-cell-main">${player.name}</td>
                                    <td class="table-cell-main">
                                        <span style="background-color: ${group1.color}; color: white; padding: 2px 6px; border-radius: 4px; font-weight: bold;">
                                            ${group1.abbr}
                                        </span>
                                    </td>
                                    <td class="table-cell-main">${formatNumber(round1.score || 0)}</td>
                                    <td class="table-cell-main">
                                        <span style="background-color: ${group2.color}; color: white; padding: 2px 6px; border-radius: 4px; font-weight: bold;">
                                            ${group2.abbr}
                                        </span>
                                    </td>
                                    <td class="table-cell-main">${formatNumber(round2.score || 0)}</td>
                                    <td class="table-cell-main">
                                        <span style="background-color: ${group3.color}; color: white; padding: 2px 6px; border-radius: 4px; font-weight: bold;">
                                            ${group3.abbr}
                                        </span>
                                    </td>
                                    <td class="table-cell-main">${formatNumber(round3.score || 0)}</td>
                                    <td class="table-cell-main"><strong>${formatNumber(player.totalScore || 0)}</strong></td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }
}


