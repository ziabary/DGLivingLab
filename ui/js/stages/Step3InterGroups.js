import AbstractStage from "./AbstractStage.js";
import showToast from "../toast.js";
import { setSuggestions } from "../api.js";
import playSiren from '../siren.js';

export default class Step3InterGroups extends AbstractStage {
  constructor({ roundIndex = 0 } = {}) {
    super({
      durationMinutes: .2,
      title: "مذاکرات بین گروهی",
      showNews: true,
      autoStart: true,
      roundIndex,
    });
  }

  renderContent() {
    return `
            <div class="content-section">
                <div class="form-section">
                  <label class="form-label">اگر جامعه کارت واقعه خواسته</label>
                  <select id="boom-event-card-select" style="width: 30rem;" class="form-input">
                        <option value="0">نوع واقعه درخواستی</option>
                        <option value="civil">اعتراض مدنی</option>
                        <option value="support">راهپیمایی حمایتی</option>
                        <option value="strike">اعتصاب</option>
                  </select>
                  <input type="number" class="form-input hidden" id="boom-id" placeholder="شماره مصوبه">
                  <button id="random-boom-btn" class="btn btn--warning" style="margin-right:auto;">واقعه تصادفی</button>
                </div>
                <div class="form-section" id="suggestion-section">
                    <label class="form-label">پیشنهادات اجماعی برای رای‌گیری:</label>
                    <div class="form-group form-group--row row7">
                        <input type="number" class="form-input" id="suggestion-1" placeholder="پیشنهاد اول">
                        <input type="number" class="form-input" id="suggestion-2" placeholder="پیشنهاد دوم">
                        <input type="number" class="form-input" id="suggestion-3" placeholder="پیشنهاد سوم">
                        <input type="number" class="form-input" id="suggestion-4" placeholder="پیشنهاد چهارم">
                        <input type="number" class="form-input" id="suggestion-5" placeholder="پیشنهاد پنحم">
                        <input type="number" class="form-input" id="suggestion-6" placeholder="پیشنهاد ششم">
                        <input type="number" class="form-input" id="suggestion-7" placeholder="پیشنهاد هفتم">
                    </div>
                </div>
                <div style="text-align: left;"><button disabled id="intro-start-btn" class="btn welcome-start-btn">آغاز رای‌گیری</button></div>    
            </div>
        `;
  }

  bindEvents() {
    const select = document.getElementById('boom-event-card-select');
    const boomInput = document.getElementById('boom-id');
    const suggestionSection = document.getElementById('suggestion-section');
    const voteBtn = document.getElementById('intro-start-btn');

    const setTerrorMode = (enabled) => {
      if(enabled) 
        suggestionSection.classList.add('hidden');
      else
        suggestionSection.classList.remove('hidden');
      
      if (voteBtn) {
        if (enabled) {
          voteBtn.textContent = 'عبور از رأی‌گیری';
          voteBtn.style.setProperty('--btn-bg', 'linear-gradient(45deg, #ff4444, #cc0000)');
        } else {
          voteBtn.textContent = 'آغاز رأی‌گیری';
          voteBtn.style.removeProperty('--btn-bg');
        }
      }
    };

    const setBoomVisible = (visible) => {
      if (!boomInput) return;
      boomInput.classList.toggle('hidden', !visible);
      if (visible) {
        boomInput.focus();
      } else {
        boomInput.value = '';
      }
    };

    if (select) {
      select.addEventListener('change', () => {
        const val = select.value;
        if (val === 'civil' || val === 'support' || val === 'strike') {
          setBoomVisible(true);
          setTerrorMode(false);
        } else {
          setBoomVisible(false);
          setTerrorMode(false);
        }
      });
    }

    // Random draw workflow
    const randomBtn = document.getElementById('random-boom-btn');
    if (randomBtn) {
      randomBtn.addEventListener('click', () => {
        const overlay = document.createElement('div');
        overlay.style.position = 'fixed';
        overlay.style.inset = '0';
        overlay.style.display = 'flex';
        overlay.style.alignItems = 'center';
        overlay.style.justifyContent = 'center';
        overlay.style.zIndex = '2500';
        overlay.style.background = 'rgba(0,0,0,0.4)';
        overlay.style.backdropFilter = 'blur(2px)';
        const num = document.createElement('div');
        num.style.fontSize = '8rem';
        num.style.fontWeight = '900';
        num.style.color = '#fff';
        num.style.textShadow = '0 8px 24px rgba(0,0,0,0.6)';
        overlay.appendChild(num);
        document.body.appendChild(overlay);

        const start = Date.now();
        const roll = () => {
          const v = Math.floor(100 + Math.random() * 900);
          num.textContent = String(v);
          if (Date.now() - start >= 3000) {
            finalize(v);
          } else {
            requestAnimationFrame(roll);
          }
        };
        const finalize = (initial) => {
          const finalNum = initial
          num.textContent = String(finalNum);
          setTimeout(() => {
            overlay.remove();
            randomBtn.classList.add('hidden');
            if (finalNum === 666) {
              document.body.classList.add('explode-anim');
              setTimeout(() => document.body.classList.remove('explode-anim'), 1000);
              setBoomVisible(false);
              setTerrorMode(true);
            } else {
              setTerrorMode(false);
              voteBtn.disabled = false;
            }
          }, 400);
        };
        roll();
      });
    }

    const toast = (msg, error = true) => showToast(msg, { type: error ? 'error' : 'success' });

    if (voteBtn) {
      voteBtn.addEventListener('click', () => {
        const val = select ? select.value : '';
        if (this.app && typeof this.app.setStage === 'function') {
          if (suggestionSection.classList.contains('hidden')) {
            this.app.setStage('stepResult');
          } else {
            // Validate suggestions: at least one, no duplicates
            const inputs = Array.from(document.querySelectorAll('[id^="suggestion-"]'));
            const values = inputs
              .map(inp => (inp.value || '').trim())
              .filter(v => v.length > 0);
            if (values.length === 0) {
              toast('حداقل یک پیشنهاد برای رأی‌گیری لازم است');
              return;
            }
            // Ensure all numbers and no duplicates
            const nums = values.map(v => Number(v)).filter(n => !Number.isNaN(n));
            if (nums.length !== values.length) {
              toast('ورودی‌های پیشنهاد باید عددی باشند');
              return;
            }
            // Validate range (1-30)
            for (const n of nums) {
              if (n < 1 || n > 30) {
                toast('شماره‌های پیشنهاد باید بین ۱ تا ۳۰ باشند');
                return;
              }
            }
            const seen = new Set();
            for (const n of nums) {
              if (seen.has(n)) {
                toast('شماره‌های پیشنهاد نباید تکراری باشند');
                return;
              }
              seen.add(n);
            }
            // Persist suggestions for Step 4 (mock API)
            setSuggestions(nums.map(num => ({ id: num, description: `پیشنهاد شماره ${num}` })));
            this.app.setStage('voting');
          }
        }
      });
    }
  }

  // Do not auto-advance when timer ends in Step 3
  onTimerComplete() {
    playSiren();
  }
}
