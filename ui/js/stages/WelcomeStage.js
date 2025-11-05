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
        this.showReviewButton = options.showReviewButton || false;
    }

    renderContent() {
        // Check if we're in viewer mode (window.app has isViewerMode property)
        const isViewerMode = window.app?.isViewerMode || window.controlApp?.isViewerMode === false;
        const showButton = !isViewerMode;
        const showReviewButton = this.showReviewButton && showButton;
        
        console.log("WelcomeStage renderContent:", {
            isViewerMode,
            showButton,
            showReviewButton,
            thisShowReviewButton: this.showReviewButton
        });
        
        if (showReviewButton) {
            console.log("✅ REVIEW BUTTON SHOULD BE VISIBLE");
        } else {
            console.log("❌ REVIEW BUTTON WILL BE HIDDEN");
        }
        
        return `
            <style>
            .welcome-start-btn, .welcome-review-btn{
                position: fixed;
                bottom: 1.5rem;
                z-index: 1001;
                ${!showButton ? 'display: none;' : ''}
            }
            .welcome-start-btn {
                left: 1.5rem;
            }
            .welcome-review-btn {
                right: 1.5rem;
                background: linear-gradient(135deg, #f39c12 0%, #e67e22 100%);
                display: block !important;
            }
            .welcome-review-btn:hover {
                background: linear-gradient(135deg, #e67e22 0%, #d35400 100%);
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
            ${showButton ? `
                <div style="text-align: left;">
                    <button id="welcome-start-btn" class="btn welcome-start-btn">شروع آزمایشگاه زنده تنظیم‌گری داده‌ها</button>
                    ${showReviewButton ? '<button id="welcome-review-btn" class="btn welcome-review-btn">مرور داده‌های موجود</button>' : ''}
                </div>
            ` : ''}
        `;
    }

    bindEvents() {
        const startBtn = document.getElementById('welcome-start-btn');
        const reviewBtn = document.getElementById('welcome-review-btn');
        
        if (startBtn) {
            startBtn.addEventListener('click', async () => {
                // Use controlApp if available (control panel), otherwise app (viewer - shouldn't happen)
                const appInstance = window.controlApp || this.app;
                if (appInstance && typeof appInstance.gotoStage === 'function') {
                    await appInstance.gotoStage(new IntroductionStage());
                } else if (window.app && typeof window.app.setStage === 'function') {
                    window.app.setStage('introduction');
                }
            });
        }
        
        if (reviewBtn) {
            reviewBtn.addEventListener('click', async () => {
                // Use controlApp if available (control panel), otherwise app (viewer - shouldn't happen)
                const appInstance = window.controlApp || this.app;
                if (appInstance && typeof appInstance.enterReviewMode === 'function') {
                    await appInstance.enterReviewMode();
                } else {
                    console.warn('Review mode not supported in this context');
                }
            });
        }
    }
}


