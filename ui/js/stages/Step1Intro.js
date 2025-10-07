import AbstractStage from './AbstractStage.js';
import showToast from '../toast.js';
import playSiren from '../siren.js';

export default class Step1Intro extends AbstractStage {
    constructor({ roundIndex = 0 } = {}) {
        super({ durationMinutes: 5, title: `تعیین سناریو`, showNews: false, autoStart: true, roundIndex });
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
                    <button id="create-story-btn" class="btn btn--secondary" style="display:block; width:60%; max-width:800px; min-width:320px;">ایجاد داستانک</button>
                    <div id="story-loading" style="display:none; margin-top:1rem; color:#fff;">در حال تولید داستانک...</div>
                    <div id="story-output" style="display:none; margin-top:1.2rem; font-size:2.5rem; line-height:1.8; color:#fff; white-space:pre-wrap; text-align:center;"></div>
                    <div style="margin-top:1.2rem; display:none; gap:1rem;" id="next-step-cta">
                        <button id="go-to-next-btn" class="btn">ورود به مرحله مذاکرات درون گروهی</button>
                        <button id="print-story-btn" class="btn btn--secondary">چاپ داستانک</button>
                    </div>
                </div>
            </div>
        `;
    }

    bindEvents() {
        // Load mock events
        this.loadMockEvents().then(() => this.populateSelect());

        const selectEl = document.getElementById('event-card-select');
        if (selectEl) {
            selectEl.addEventListener('change', () => {
                this.selectedEventId = selectEl.value ? parseInt(selectEl.value, 10) : null;
                const evt = this.events.find(e => e.id === this.selectedEventId);
            });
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
                await this.createStoryMock(payload);
            });
        }
    }

    async loadMockEvents() {
        // Mock 20 events
        const items = [];
        for (let i = 1; i <= 20; i++) {
            items.push({
                id: i,
                summary: `خلاصه واقعه ${i}`,
                text: `متن کامل واقعه ${i} - توضیحات و جزئیات این واقعه...`,
                scores: { justice: (i % 5) + 1, innovation: (i % 7) + 1, sustainability: (i % 3) + 1 }
            });
        }
        // Simulate API delay
        await new Promise(r => setTimeout(r, 400));
        this.events = items;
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

    async createStoryMock(payload) {
        const btn = document.getElementById('create-story-btn');
        const loading = document.getElementById('story-loading');
        const output = document.getElementById('story-output');
        const nextCta = document.getElementById('next-step-cta');
        const preStory = document.getElementById('pre-story-content');
        try {
            if (btn) btn.style.display = 'none';
            if (loading) loading.style.display = '';
            // Simulate API delay
            await new Promise(r => setTimeout(r, 1200));
            const evt = this.events.find(e => e.id === payload.eventId);
            this.storyText = `داستانک بر اساس ${evt ? `واقعه ${evt.id} - ${evt.summary}` : 'واقعه انتخابی'}\nخبرنگاران: ${payload.reporters.filter(Boolean).join('، ')}\nنمایندگان: ${payload.publics.filter(Boolean).join('، ')}`;
            if (output) {
                output.style.display = '';
                output.textContent = this.storyText;
            }
            if (loading) loading.style.display = 'none';
            if (nextCta) nextCta.style.display = '';
            if (preStory) preStory.style.display = 'none';

            const goBtn = document.getElementById('go-to-next-btn');
            const printBtn = document.getElementById('print-story-btn');
            if (goBtn) {
                goBtn.addEventListener('click', () => {
                    if (this.app && typeof this.app.setStage === 'function') {
                        this.app.setStage('step2internal');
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
                    } catch (e) { /* ignore */ }
                });
            }
        } catch (e) {
            console.error('Story mock failed', e);
            if (loading) loading.style.display = 'none';
            if (btn) btn.style.display = '';
        }
    }

    // Override to prevent auto-advance; play siren only
    onTimerComplete() {
        playSiren();
        // Do NOT call super.onTimerComplete(); stay on this stage
    }
}


