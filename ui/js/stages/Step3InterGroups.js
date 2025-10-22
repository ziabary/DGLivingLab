import AbstractStage from "./AbstractStage.js";
import showToast from "../toast.js";
import { setSuggestions, getReporters, saveEventAction, getPreviousApprovedProposals, getStep1State } from "../api.js";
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
    this.liveState = null; // For viewer mode
    this.terrorMode = false; // Track if 666 occurred
  }

  renderContent() {
    // Check if we're in viewer mode
    const isViewerMode = this.app?.isViewerMode || false;
    
    if (isViewerMode) {
      return this.renderViewerContent();
    }
    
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

  renderViewerContent() {
    const eventCard = this.liveState?.eventCard || null;
    const story = this.liveState?.story || null;
    
    // Check if terror mode (666) is active
    if (this.terrorMode) {
      return `
        <style>
          .terror-overlay {
            position: fixed;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            background: radial-gradient(circle, rgba(139,0,0,0.9) 0%, rgba(0,0,0,0.95) 100%);
            z-index: 2000;
            animation: pulse-red 1s infinite;
          }
          .terror-text {
            font-size: 8rem;
            font-weight: 900;
            color: #ff0000;
            text-shadow: 0 0 40px rgba(255,0,0,0.8), 0 0 80px rgba(255,0,0,0.6);
            animation: shake 0.5s infinite;
            text-align: center;
          }
          @keyframes pulse-red {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.7; }
          }
          @keyframes shake {
            0%, 100% { transform: translateX(0); }
            25% { transform: translateX(-10px) rotate(-2deg); }
            75% { transform: translateX(10px) rotate(2deg); }
          }
        </style>
        <div class="terror-overlay">
          <div class="terror-text">
            ⚠️<br>
            حمله تروریستی<br>
            666
          </div>
        </div>
      `;
    }
    
    // Normal view (same as Step2)
    return `
    <style>
    .step2-viewer {
        display: flex;
        flex-direction: column;
        gap: 2rem;
        padding: 1rem;
    }
    .step2-cards {
        display: grid;
        grid-template-columns: 2.5fr 1fr 1.5fr;
        gap: 2rem;
    }
    .step2-card {
        background: rgba(255, 255, 255, 0.1);
        border-radius: 1rem;
        padding: 1.5rem;
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.2);
        display: flex;
        flex-direction: column;
    }
    .step2-card-title {
        font-size: 1.8rem;
        font-weight: bold;
        margin-bottom: 1rem;
        text-align: center;
        color: #3498db;
    }
    .step2-card-content {
        font-size: 1.2rem;
        line-height: 1.6;
        text-align: justify;
        color: #ecf0f1;
        flex: 1;
    }
    .story-card .step2-card-content {
        font-size: 1.1rem;
        max-height: 500px;
        overflow-y: auto;
    }
    .event-card-text {
        font-size: 1.2rem;
        text-align: center;
        margin-bottom: 1rem;
        color: #fff;
    }
    .event-card-scores {
        display: flex;
        flex-direction: row;
        justify-content: space-around;
        gap: 0.5rem;
        margin-top: auto;
    }
    .event-score-item {
        text-align: center;
        flex: 1;
    }
    .event-score-label {
        font-size: 0.85rem;
        color: #bdc3c7;
        margin-bottom: 0.3rem;
        line-height: 1.2;
    }
    .event-score-value {
        font-size: 1.6rem;
        font-weight: bold;
        color: #27ae60;
    }
    .instructions-list {
        list-style: none;
        padding: 0;
    }
    ul.instructions-list {
        margin-right:0
    }
    .instructions-list li {
        font-size: 1.2rem;
        padding: 0.8rem;
        margin-bottom: 0.8rem;
        background: rgba(255, 255, 255, 0.05);
        border-radius: 0.5rem;
        border-right: 4px solid #f39c12;
    }
    .story-card .step2-card-content h1,
    .story-card .step2-card-content h2,
    .story-card .step2-card-content h3 {
        color: #3498db;
        margin: 1rem 0 0.5rem 0;
        font-size: 1.3rem;
    }
    .story-card .step2-card-content p {
        margin-bottom: 0.8rem;
    }
    .story-card .step2-card-content strong {
        color: #f39c12;
    }
    .empty-state {
        font-size: 1.3rem;
        color: #95a5a6;
        text-align: center;
        padding: 2rem;
    }
    </style>
    <div class="step2-viewer">
        <div class="step2-cards">
            <!-- Story Card -->
            <div class="step2-card story-card">
                <div class="step2-card-title">📖 داستانک</div>
                <div class="step2-card-content" id="viewer-story-content-step3">
                    ${story ? 
                        (typeof marked !== 'undefined' && typeof marked.parse === 'function' ? 
                            marked.parse(story) : 
                            story
                        ) : 
                        '<div class="empty-state">در انتظار داستانک...</div>'
                    }
                </div>
            </div>
            
            <!-- Event Card -->
            <div class="step2-card event-card">
                <div class="step2-card-title">🎴 کارت واقعه ${eventCard?.id || ''}</div>
                <div class="step2-card-content">
                    ${eventCard ? `
                        <div class="event-card-text">${eventCard.text || 'متن کارت'}</div>
                        <div class="event-card-scores">
                            <div class="event-score-item">
                                <div class="event-score-label">نوآوری</div>
                                <div class="event-score-value" dir="ltr">${eventCard.impact_innovation || 0}</div>
                            </div>
                            <div class="event-score-item">
                                <div class="event-score-label">عدالت</div>
                                <div class="event-score-value" dir="ltr">${eventCard.impact_justice || 0}</div>
                            </div>
                            <div class="event-score-item">
                                <div class="event-score-label">پایداری</div>
                                <div class="event-score-value" dir="ltr">${eventCard.impact_sustainability || 0}</div>
                            </div>
                        </div>
                    ` : '<div class="empty-state">در انتظار انتخاب کارت...</div>'}
                </div>
            </div>
            
            <!-- Instructions Card -->
            <div class="step2-card instructions-card">
                <div class="step2-card-title">📋 دستورالعمل</div>
                <div class="step2-card-content">
                    <ul class="instructions-list">
                        <li>نماینده گروه با یک مشاور در اتاق لابی از انتخاب‌ها دفاع می‌کند </li>
                        <li>کارت‌های امتیاز را بررسی کنید نفع شخصی فراموش نشود</li>
                        <li>منافع گروه خود و جامعه را در نظر بگیرید</li>
                    </ul>
                </div>
            </div>
        </div>
    </div>
    `;
  }

  bindEvents() {
    // Check if viewer mode
    const isViewerMode = this.app?.isViewerMode || false;
    
    if (isViewerMode) {
      // Viewer mode: no interactive controls, just ensure news is loaded
      console.log('📺 [VIEWER] Step3 in viewer mode - data comes from comprehensive endpoint');
      return;
    }
    
    // Controller mode: Load reporters from database and initialize news module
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
      
      // Show decision radio buttons for ALL event types
      if (boomDecision) {
        if (visible && (type === 'civil' || type === 'support' || type === 'strike')) {
          boomDecision.classList.remove('hidden');
        } else {
          boomDecision.classList.add('hidden');
        }
      }
      
      // Show votes input only for support and strike
      if (boomVotes) {
        if (visible && (type === 'support' || type === 'strike')) {
          boomVotes.classList.remove('hidden');
        } else {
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
        const finalize = async (initial) => {
          const finalNum = initial
          num.textContent = String(finalNum);
          setTimeout(async () => {
            overlay.remove();
            randomBtn.classList.add('hidden');
            if (finalNum === 666) {
              document.body.classList.add('explode-anim');
              setTimeout(() => document.body.classList.remove('explode-anim'), 1000);
              setBoomVisible(false, null);
              setTerrorMode(true);
              this.terrorMode = true;
              playSiren();
              
              // Save terror mode in event action
              const roundId = this.app?.dbRoundId || this.app?.currentRoundId || (this.roundIndex + 1);
              try {
                const eventAction = {
                  event_type: 'terror',
                  proposal_id: 666,
                  decision: 'terror'
                };
                console.log('💥 [DEBUG] Saving terror event (666):', eventAction);
                const eventResult = await saveEventAction(roundId, eventAction);
                if (eventResult.success) {
                  console.log('✅ [DEBUG] Terror event saved successfully');
                } else {
                  console.error('❌ [DEBUG] Failed to save terror event:', eventResult.error);
                }
              } catch (error) {
                console.error('❌ [DEBUG] Error saving terror event:', error);
              }
              
              // Enable vote button for terror mode too
              voteBtn.disabled = false;
            } else {
              // Only show boom input if an event type is selected
              const currentType = select ? select.value : null;
              if (currentType && currentType !== '0' && (currentType === 'civil' || currentType === 'support' || currentType === 'strike')) {
                setBoomVisible(true, currentType);
              }
              setTerrorMode(false);
              this.terrorMode = false;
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
          
          // For ALL event types, check radio button (required)
          const selectedRadio = document.querySelector('input[name="boom-result"]:checked');
          if (!selectedRadio) {
            toast('لطفاً نتیجه درخواست (تایید یا رد) را انتخاب کنید');
            return;
          }
          
          // For support and strike, also check votes input
          if (val === 'support' || val === 'strike') {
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
        
        if (this.app && typeof this.app.gotoStage === 'function') {
          if (suggestionSection.classList.contains('hidden')) {
            // Terror mode: skip voting, go directly to Step4
            const Step4Voting = (await import('./Step4Voting.js')).default;
            this.app.gotoStage(new Step4Voting({ roundIndex: this.roundIndex }));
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
            
            const roundId = this.app?.dbRoundId || this.app?.currentRoundId || (this.roundIndex + 1);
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
              const selectedRadio = document.querySelector('input[name="boom-result"]:checked');
              
              const eventAction = {
                event_type: val,
                proposal_id: proposalId,
                decision: selectedRadio.value  // All event types have decision
              };
              
              // For support and strike, also add votes
              if (val === 'support' || val === 'strike') {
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
            
            // Navigate to Step4 (Voting)
            const Step4Voting = (await import('./Step4Voting.js')).default;
            this.app.gotoStage(new Step4Voting({ roundIndex: this.roundIndex }));
          }
        }
      });
    }
  }

  async loadReportersAndInitNews() {
    try {
      console.log('🔍 [DEBUG] ===== STEP3 REPORTERS LOADING =====');
      console.log('🔍 [DEBUG] Step3 - roundIndex:', this.roundIndex);
      console.log('🔍 [DEBUG] Step3 - app.currentRoundId:', this.app?.currentRoundId);
      console.log('🔍 [DEBUG] Step3 - app.dbRoundId:', this.app?.dbRoundId);
      
      // Use dbRoundId for loading news from API
      const dbRoundId = this.app?.dbRoundId || this.app?.currentRoundId || (this.roundIndex + 1);
      
      // For fetching Step1 state (reporters), use roundIndex directly
      // roundIndex (0,1,2) maps to the round number in Step1 state
      const roundNumber = this.roundIndex !== null && this.roundIndex !== undefined ? 
        this.roundIndex : 0;
      
      console.log('🔍 [DEBUG] Step3 - Using dbRoundId:', dbRoundId, '(for news API)');
      console.log('🔍 [DEBUG] Step3 - Using roundNumber:', roundNumber, '(for Step1 state)');
      console.log('🔍 [DEBUG] ====================================');
      
      // Load reporters from Step1 state (same as Step2 does)
      const step1State = await getStep1State(roundNumber);
      if (!step1State.success || !step1State.data) {
        console.error('❌ [DEBUG] Step3 - Failed to get Step1 state for reporters');
        return;
      }
      
      const reporters = step1State.data.reporters || [];
      const step1RoundId = step1State.data.roundId; // Use this for loading news
      console.log('✅ [DEBUG] Step3 - Reporters loaded from Step1 state:', reporters);
      console.log('✅ [DEBUG] Step3 - Step1 roundId (for news):', step1RoundId);
      
      if (reporters && reporters.length > 0) {
        console.log('✅ [DEBUG] Step3 - Reporters found:', reporters);
        
        // Initialize news module with reporter names
        if (this.app && this.app.newsModule) {
          this.app.newsModule.newsItems = {};
          reporters.forEach((name) => {
            if (name) {
              this.app.newsModule.newsItems[name] = [];
            }
          });
          
          // Load news from API using step1RoundId (where reporters were saved)
          console.log('📰 [DEBUG] Step3 - Loading news from API with step1RoundId:', step1RoundId);
          await this.app.newsModule.loadNewsFromAPI(step1RoundId);
        }
      } else {
        console.warn('⚠️ [DEBUG] Step3 - No reporters found in Step1 state');
      }
    } catch (error) {
      console.error('❌ [DEBUG] Step3 - Error loading reporters:', error);
    }
  }

  // Do not auto-advance when timer ends in Step 3
  onTimerComplete() {
    playSiren();
  }

  // NEW: Receive comprehensive data from server (viewer mode)
  updateFromViewerState(viewerState) {
    console.log('📺 [Step3] Updating from viewer state:', viewerState);
    
    // Update story and event card in live state
    this.liveState = {
      story: viewerState.story,
      eventCard: viewerState.eventCard,
      reporters: viewerState.reporters,
      terrorMode: viewerState.terrorMode || false
    };
    
    // Update terror mode
    const oldTerrorMode = this.terrorMode;
    this.terrorMode = viewerState.terrorMode || false;
    
    // If terror mode changed or is active, play siren
    if (this.terrorMode && !oldTerrorMode) {
      playSiren();
    }
    
    // If in viewer mode, re-render the content with new data
    if (this.app?.isViewerMode) {
      const contentArea = document.querySelector('.timer-content');
      if (contentArea) {
        contentArea.innerHTML = this.renderViewerContent();
        console.log('✅ [Step3] Viewer content updated from server data');
      }
    }
  }
}
