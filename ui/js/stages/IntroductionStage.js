import AbstractStage from './AbstractStage.js';
import Step1Intro from './Step1Intro.js';

export default class IntroductionStage extends AbstractStage {
    constructor(options = {}) {
        super({
            durationMinutes: 20, 
            title: 'مقدمه و توضیح روش اجرا', 
            showNews: false, 
            autoStart: true, 
            ...options 
        });
    }

    renderContent() {
        // Check if we're in viewer mode
        const isViewerMode = window.app?.isViewerMode || false;
        const showButton = !isViewerMode;
        
        return `
            <div class="intro-content">
                <h2>اقدامات</h2>
                <ul>
                <li>توضیح روش اجرای آزمایشگاه</li>
                <li>تعیین نقش هر فرد در آزمایشگاه</li>
                <li>توزیع کارت‌های رای</li>
                </ul>
            </div>
            ${showButton ? '<div style="text-align: left;"><button id="intro-start-btn" class="btn welcome-start-btn">شروع دور اول</button></div>' : ''}
       `;
    }

    bindEvents() {
        const btn = document.getElementById('intro-start-btn');
        if (btn) {
            btn.addEventListener('click', () => {
                // Call onStageComplete to handle flow properly
                this.app.onStageComplete(this);
            });
        }
    }
}


