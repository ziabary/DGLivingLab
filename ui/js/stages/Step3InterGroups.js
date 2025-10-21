import AbstractStage from "./AbstractStage.js";
import showToast from "../toast.js";
import { setSuggestions, getReporters, saveEventAction, getPreviousApprovedProposals } from "../api.js";
import playSiren from '../siren.js';

export default class Step3InterGroups extends AbstractStage {
  constructor({ roundIndex = 0 } = {}) {
    super({
      durationMinutes: 20,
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
                  
                  <div class="form-group hidden" id="boom-decision" style="margin-top: 1rem; gap: 2rem; align-items: center;">
                    <label class="form-label" style="margin: 0;">نتیجه درخواست:</label>
                    <div style="display: flex; gap: 2rem;">
                      <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                        <input type="radio" name="boom-result" value="approved" required 
                          style="width: 20px; height: 20px; cursor: pointer;">
                        <span style="font-size: 1.2rem;">تایید</span>
                      </label>
                      <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                        <input type="radio" name="boom-result" value="rejected" required 
                          style="width: 20px; height: 20px; cursor: pointer;">
                        <span style="font-size: 1.2rem;">رد</span>
                      </label>
                    </div>
                  </div>
                  
                  <input type="number" class="form-input hidden" id="boom-votes" placeholder="تعداد رای (برای سایر انواع)" min="0">
                  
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
    // Load reporters from database and initialize news module
    this.loadReportersAndInitNews();
    
    const select = document.getElementById('boom-event-card-select');
    const boomInput = document.getElementById('boom-id');
    const boomDecision = document.getElementById('boom-decision');
    const boomVotes = document.getElementById('boom-votes');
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

    const setBoomVisible = (visible, type = null) => {
      if (!boomInput) return;
      boomInput.classList.toggle('hidden', !visible);
      
      // Show decision radio buttons for civil protest
      if (boomDecision) {
        if (type === 'civil') {
          boomDecision.classList.remove('hidden');
          boomVotes.classList.add('hidden');
        } else if (type === 'support' || type === 'strike') {
          boomDecision.classList.add('hidden');
          boomVotes.classList.remove('hidden');
        } else {
          boomDecision.classList.add('hidden');
          boomVotes.classList.add('hidden');
        }
      }
      
      if (visible) {
        boomInput.focus();
      } else {
        boomInput.value = '';
        if (boomVotes) boomVotes.value = '';
        // Clear radio buttons
        const radios = document.getElementsByName('boom-result');
        radios.forEach(radio => radio.checked = false);
      }
    };

    if (select) {
      select.addEventListener('change', () => {
        const val = select.value;
        // Don't show boom input immediately, just reset if deselected
        if (val === '0' || !val) {
          setBoomVisible(false, null);
          setTerrorMode(false);
        }
        // Input will be shown after random button click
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
              setBoomVisible(false, null);
              setTerrorMode(true);
            } else {
              // Only show boom input if an event type is selected
              const currentType = select ? select.value : null;
              if (currentType && currentType !== '0' && (currentType === 'civil' || currentType === 'support' || currentType === 'strike')) {
                setBoomVisible(true, currentType);
              }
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
      voteBtn.addEventListener('click', async () => {
        const val = select ? select.value : '';
        
        // Validate event action if one is selected
        if (val && val !== '0' && !boomInput.classList.contains('hidden')) {
          const proposalId = boomInput.value?.trim();
          if (!proposalId) {
            toast('لطفاً شماره مصوبه را وارد کنید');
            return;
          }
          
          const proposalNum = Number(proposalId);
          if (Number.isNaN(proposalNum) || proposalNum < 1 || proposalNum > 30) {
            toast('شماره مصوبه باید بین ۱ تا ۳۰ باشد');
            return;
          }
          
          // For civil protest, check radio button
          if (val === 'civil') {
            const selectedRadio = document.querySelector('input[name="boom-result"]:checked');
            if (!selectedRadio) {
              toast('لطفاً نتیجه درخواست (تایید یا رد) را انتخاب کنید');
              return;
            }
          }
          // For other event types, check votes input
          else if (val === 'support' || val === 'strike') {
            const votesInput = boomVotes.value?.trim();
            if (!votesInput) {
              toast('لطفاً تعداد رای را وارد کنید');
              return;
            }
            const votesNum = Number(votesInput);
            if (Number.isNaN(votesNum) || votesNum < 0) {
              toast('تعداد رای باید عددی صفر یا بزرگتر باشد');
              return;
            }
          }
        }
        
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
            
            const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
            const labId = this.app?.labId || 1;
            
            // Check if any suggestions have been used in previous rounds
            if (this.roundIndex > 0) {
              console.log('🔍 [DEBUG] Checking for previously used proposals...');
              const previousProposalsResult = await getPreviousApprovedProposals(labId);
              if (previousProposalsResult.success && previousProposalsResult.data) {
                const usedProposalIds = new Set(
                  previousProposalsResult.data.map(p => p.proposal_id)
                );
                
                console.log('📋 [DEBUG] Previously used proposal IDs:', Array.from(usedProposalIds));
                
                // Check if any current suggestions were previously used
                const duplicates = nums.filter(num => usedProposalIds.has(num));
                if (duplicates.length > 0) {
                  toast(`پیشنهادات شماره ${duplicates.join('، ')} قبلاً در دورهای قبلی استفاده شده‌اند. لطفاً پیشنهادات دیگری انتخاب کنید.`);
                  return;
                }
                
                console.log('✅ [DEBUG] No duplicate proposals found');
              }
            }
            
            // Save event action if applicable
            if (val && val !== '0' && !boomInput.classList.contains('hidden')) {
              const proposalId = Number(boomInput.value);
              const eventAction = {
                event_type: val,
                proposal_id: proposalId
              };
              
              if (val === 'civil') {
                const selectedRadio = document.querySelector('input[name="boom-result"]:checked');
                eventAction.decision = selectedRadio.value;
              } else {
                eventAction.votes = Number(boomVotes.value);
              }
              
              console.log('🔍 [DEBUG] Saving event action:', eventAction);
              const eventResult = await saveEventAction(roundId, eventAction);
              if (eventResult.success) {
                console.log('✅ [DEBUG] Event action saved successfully');
              } else {
                console.error('❌ [DEBUG] Failed to save event action:', eventResult.error);
                toast('خطا در ذخیره اطلاعات واقعه: ' + eventResult.error);
              }
            }
            
            // Persist suggestions for Step 4 (save to database)
            console.log('🔍 [DEBUG] Saving suggestions for round:', roundId, 'nums:', nums);
            
            const result = await setSuggestions(nums.map(num => ({ id: num, description: `پیشنهاد شماره ${num}` })), roundId);
            if (result.success) {
              console.log('✅ [DEBUG] Suggestions saved successfully');
            } else {
              console.error('❌ [DEBUG] Failed to save suggestions:', result.error);
            }
            
            this.app.setStage('voting');
          }
        }
      });
    }
  }

  async loadReportersAndInitNews() {
    try {
      const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
      console.log('🔍 [DEBUG] Step3 - Loading reporters for round:', roundId, 'roundIndex:', this.roundIndex);
      
      const result = await getReporters(roundId);
      
      if (result.success && result.reporters && result.reporters.length > 0) {
        console.log('✅ [DEBUG] Step3 - Reporters loaded:', result.reporters);
        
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
        console.warn('⚠️ [DEBUG] Step3 - No reporters found or error:', result.error);
        console.warn('⚠️ [DEBUG] Step3 - Make sure reporters were saved in Step1Intro');
      }
    } catch (error) {
      console.error('❌ [DEBUG] Step3 - Error loading reporters:', error);
    }
  }

  // Do not auto-advance when timer ends in Step 3
  onTimerComplete() {
    playSiren();
  }
}
