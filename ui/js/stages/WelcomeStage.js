import AbstractStage from './AbstractStage.js';
import IntroductionStage from './IntroductionStage.js';

export default class WelcomeStage extends AbstractStage {
    constructor(options = {}) {
        super({ 
            durationMinutes: 0,
             title: 'به آزمایشگاه زنده تنظیم‌گری داده‌ها خوش آمدید',
              showNews: false, 
              autoStart: false, 
              showTimerButton: false, 
              ...options 
            });
    }

    renderContent() {
        // Check if we're in viewer mode (window.app has isViewerMode property)
        const isViewerMode = window.app?.isViewerMode || window.controlApp?.isViewerMode === false;
        const showButton = !isViewerMode;
        
        return `
            <style>
            .welcome-start-btn{
                position: fixed;
                bottom: 1.5rem;
                left: 1.5rem;
                z-index: 1001;
                ${!showButton ? 'display: none;' : ''}
            }
            </style>
            <div class="intro-content">
                <h2>اقدامات</h2>
                <ul>
                <li>توضیح روش اجرای آزمایشگاه</li>
                <li>گروه‌بندی و تعیین اعضای هر گروه</li>
                </ul>
            </div>
            ${showButton ? '<div style="text-align: left;"><button id="welcome-start-btn" class="btn welcome-start-btn">شروع آزمایشگاه زنده تنظیم‌گری داده‌ها</button></div>' : ''}
        `;
    }

    bindEvents() {
        const btn = document.getElementById('welcome-start-btn');
        if (btn) {
            btn.addEventListener('click', async () => {
                // Use controlApp if available (control panel), otherwise app (viewer - shouldn't happen)
                const appInstance = window.controlApp || this.app;
                if (appInstance && typeof appInstance.gotoStage === 'function') {
                    await appInstance.gotoStage(new IntroductionStage());
                } else if (window.app && typeof window.app.setStage === 'function') {
                    window.app.setStage('introduction');
                }
            });
        }
    }
}


