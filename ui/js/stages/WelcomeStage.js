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
            /* Hide timer-left on WelcomeStage */
            .timer-left {
                display: none !important;
            }
            /* Make timer-right full-width when timer-left is hidden */
            .timer-right {
                flex: 1 1 100% !important;
            }
            </style>
            <div class="intro-content">
                <p style="text-align: justify; font-weight: 500;">
                آزمایشگاه‌های زنده (Living Labs)، به عنوان یکی از نوآورانه‌ترین روش‌های ارزیابی و حل مسائل پیچیده، در سال‌های اخیر مورد استقبال مراکز تحقیقاتی و سیاست‌گذاری قرار گرفته‌اند. در آزمایشگاه زنده تنظیم‌گری بازارگاه داده، شرکت‌کنندگان، در موقعیت‌های حساس تصمیم‌گیری قرار می‌گیرند تا چالش‌های تعادل میان نوآوری، حریم خصوصی و امنیت را در این اکوسیستم پیچیده تجربه کنند. 
                </p>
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


