import AbstractStage from "./AbstractStage.js";
import { getSuggestions, saveVotingResults } from "../api.js";
import showToast from "../toast.js";
import playSiren from '../siren.js';

export default class Step4Voting extends AbstractStage {
  constructor(options = {}) {
    super({
      durationMinutes: 5,
      title: "رأی‌گیری",
      showNews: false,
      autoStart: true,
      ...options,
    });
    this.liveState = {
      suggestions: [],
      votingResults: {}
    }; // For viewer mode - initialize with empty data
    this.suggestions = []; // Store suggestions
  }

   renderContent() {
     // Check if we're in viewer mode
     const isViewerMode = this.app?.isViewerMode || false;
     
     if (isViewerMode) {
       return this.renderViewerContent();
     }
     
     return `
             <div class="content-section">
                 <div id="voting-cards" class="voting-cards"></div>
                 <div style="text-align:left; margin-top:1rem;"><button id="submit-votes" class="btn">ثبت آرا</button></div>
             </div>
         `;
   }
   
   renderViewerContent() {
     const suggestions = this.liveState?.suggestions || [];
     const votingResults = this.liveState?.votingResults || {};
     
     return `
       <style>
         .vote-box {
           flex: 1;
           margin: 0 0.5rem;
           min-height: 80px;
           display: flex;
           flex-direction: column;
           justify-content: center;
           align-items: center;
         }
         .voting-card-votes {
           display: flex;
           gap: 1rem;
           margin-top: 1rem;
         }
       </style>
       <div class="content-section">
         <div id="voting-cards" class="voting-cards">
           ${suggestions.length > 0 ? suggestions.map(s => this.renderViewerCard(s, votingResults[s.id])).join('') : '<p class="no-proposals">در انتظار پیشنهادات...</p>'}
         </div>
       </div>
     `;
   }
   
   renderViewerCard(suggestion, votes) {
     const id = suggestion?.id ?? "";
     const text = suggestion?.text ?? suggestion?.description ?? "";
     const short = suggestion?.short ?? suggestion?.description ?? "";
     
     const votesFor = votes?.votesFor || 0;
     const votesAgainst = votes?.votesAgainst || 0;
     const votesAbstain = votes?.votesAbstain || 0;
     const total = votesFor + votesAgainst + votesAbstain;
     const approved = votes?.approved || false;
     
     return `
       <div class="voting-card ${approved ? 'voting-card-approved' : ''}" data-id="${id}">
         <h2>مصوبه ${id}</h2>
         <div class="voting-card-description" style="margin-bottom: 1rem;">
           ${short}
         </div>
         ${text !== short ? `
         <div class="voting-card-full-text" style="margin-bottom: 1rem; padding: 1rem; background: rgba(255,255,255,0.05); border-radius: 8px; font-size: 0.9rem; line-height: 1.6;">
           ${text}
         </div>
         ` : ''}
         <div class="voting-card-votes">
           <div class="vote-box" style="background: rgba(39, 174, 96, 0.1); border: 2px solid #27ae60; border-radius: 8px; padding: 1rem; text-align: center;">
             <div style="color: #27ae60; font-size: 0.9rem; margin-bottom: 0.5rem;">موافق</div>
             <div style="color: #27ae60; font-size: 2rem; font-weight: bold;">${votesFor}</div>
           </div>
           <div class="vote-box" style="background: rgba(243, 156, 18, 0.1); border: 2px solid #f39c12; border-radius: 8px; padding: 1rem; text-align: center;">
             <div style="color: #f39c12; font-size: 0.9rem; margin-bottom: 0.5rem;">ممتنع</div>
             <div style="color: #f39c12; font-size: 2rem; font-weight: bold;">${votesAbstain}</div>
           </div>
           <div class="vote-box" style="background: rgba(231, 76, 60, 0.1); border: 2px solid #e74c3c; border-radius: 8px; padding: 1rem; text-align: center;">
             <div style="color: #e74c3c; font-size: 0.9rem; margin-bottom: 0.5rem;">مخالف</div>
             <div style="color: #e74c3c; font-size: 2rem; font-weight: bold;">${votesAgainst}</div>
           </div>
         </div>
         ${total > 0 ? `<div style="text-align: center; margin-top: 1rem; color: #95a5a6; font-size: 0.9rem;">جمع آرا: ${total}</div>` : ''}
       </div>
     `;
   }

  async bindEvents() {
    // Check if viewer mode
    const isViewerMode = this.app?.isViewerMode || false;
    
    if (isViewerMode) {
      // Viewer mode: data comes from comprehensive /api/viewer-state endpoint
      console.log('📺 [VIEWER] Step4 in viewer mode - data comes from comprehensive endpoint');
      return;
    }
    
    const container = document.getElementById("voting-cards");
    const btn = document.getElementById("submit-votes");
    
    // ✅ Use centrally managed step3DbRoundId (where suggestions are saved)
    const step3DbRoundId = this.app?.step3DbRoundId;
    console.log('🔍 [DEBUG] Loading suggestions with step3DbRoundId:', step3DbRoundId, '(centrally managed)');
    
    if (!step3DbRoundId) {
      console.error('❌ [DEBUG] step3DbRoundId not available from app');
      if (container) container.innerHTML = '<p class="no-proposals">در انتظار پیشنهادات...</p>';
      return;
    }
    
    // Use the direct roundId endpoint with Step3's database ID
    const res = await fetch(`/api/suggestions/${step3DbRoundId}`).then(r => r.json());
    console.log('🔍 [DEBUG] Suggestions result:', res);
    
    const suggestions = res && res.success ? res.suggestions : [];
    this.suggestions = suggestions; // Store for later use
    
    if (container) {
      container.innerHTML = suggestions.map((s) => this.renderCard(s)).join("");
      if (suggestions.length < 3) container.classList.add('few');
      else container.classList.remove('few');
      
      // Add vote change listeners for real-time background updates
      this.addVoteListeners();
    }
    if (btn) {
      btn.addEventListener("click", async () => {
        // Validate each card has at least one vote
        const cards = Array.from(document.querySelectorAll(".voting-card"));
        const votingData = [];
        
        for (const card of cards) {
          const yes = Number(card.querySelector(".vote.yes")?.value || "0");
          const abstain = Number(
            card.querySelector(".vote.abstain")?.value || "0"
          );
          const no = Number(card.querySelector(".vote.no")?.value || "0");
          const proposalId = Number(card.getAttribute("data-id"));
          
          if (yes + abstain + no <= 0) {
            showToast(`برای پیشنهاد ${proposalId} حداقل یک رأی وارد کنید`, {
              type: "error",
            });
            return;
          }
          
          // جمع‌آوری داده‌های رأی
          const total = yes + abstain + no;
          votingData.push({
            proposalId: proposalId,
            votesFor: yes,
            votesAgainst: no,
            votesAbstain: abstain,
            totalVoters: total,
            approved: yes > (total * 0.5) // بیش از 50% موافق
          });
        }
        
        // ذخیره در دیتابیس
        const roundId = this.app?.dbRoundId || ((this.app?.roundId ?? 1) + 1);
        console.log('🔍 [DEBUG] Saving voting results for round:', roundId);
        console.log('🔍 [DEBUG] Voting data:', votingData);
        
        const result = await saveVotingResults(roundId, votingData);
        if (result.success) {
          console.log('✅ [DEBUG] Voting results saved successfully');
          showToast("آرا با موفقیت ثبت شد", { type: "success" });
          
          // Navigate to Step5 (Result)
          if (this.app && typeof this.app.gotoStage === "function") {
            const Step5Result = (await import('./Step5Result.js')).default;
            this.app.gotoStage(new Step5Result());
          }
        } else {
          console.error('❌ [DEBUG] Failed to save voting results:', result.error);
          showToast('خطا در ثبت آرا: ' + result.error, { type: "error" });
        }
      });
    }
  }

  renderCard(s) {
    const id = s?.id ?? "";
    const text = s?.text ?? s?.description ?? ""; // متن کامل
    const short = s?.short ?? s?.description ?? ""; // خلاصه
    
    return `
            <div class="voting-card" data-id="${id}">
                <h2>مصوبه ${id}</h2>
                <div class="voting-card-description" style="margin-bottom: 1rem;">
                    ${short}
                </div>
                ${text !== short ? `
                <div class="voting-card-full-text" style="margin-bottom: 1rem; padding: 1rem; background: rgba(255,255,255,0.05); border-radius: 8px; font-size: 0.9rem; line-height: 1.6;">
                    ${text}
                </div>
                ` : ''}
                <div class="voting-card-votes">
                    <input type="number" min="0" class="form-input vote yes" placeholder="موافق" >
                    <input type="number" min="0" class="form-input vote abstain" placeholder="ممتنع" >
                    <input type="number" min="0" class="form-input vote no" placeholder="مخالف" >
                </div>
            </div>
        `;
  }

   addVoteListeners() {
     const cards = document.querySelectorAll('.voting-card');
     cards.forEach(card => {
       const inputs = card.querySelectorAll('.vote');
       inputs.forEach(input => {
         // Update background on input
         input.addEventListener('input', () => {
           this.updateCardBackground(card);
         });
         
         // Save to database on blur (when user leaves the input)
         input.addEventListener('blur', async () => {
           await this.saveVoteToDatabase(card);
         });
       });
     });
   }
   
  async saveVoteToDatabase(card) {
    try {
      const proposalId = Number(card.getAttribute('data-id'));
      const yes = Number(card.querySelector('.vote.yes')?.value || '0');
      const abstain = Number(card.querySelector('.vote.abstain')?.value || '0');
      const no = Number(card.querySelector('.vote.no')?.value || '0');
      
      // Only save if at least one vote is entered
      if (yes + abstain + no === 0) {
        return;
      }
      
      const total = yes + abstain + no;
      const votingData = [{
        proposalId: proposalId,
        votesFor: yes,
        votesAgainst: no,
        votesAbstain: abstain,
        totalVoters: total,
        approved: yes > (total * 0.5)
      }];
      
      // Use dbRoundId (database primary key) for saving
      // Votes are saved to the current step's database round
      const dbRoundId = this.app?.dbRoundId;
      if (!dbRoundId) {
        console.warn('⚠️ [Step4] No dbRoundId available, skipping auto-save');
        return;
      }
      console.log('💾 [Step4] Auto-saving vote for proposal', proposalId, 'to dbRoundId:', dbRoundId, '(roundId:', this.app?.roundId, 'stepId:', this.app?.stepId, ')');
      console.log('💾 [Step4] Vote data:', votingData[0]);
      
      const result = await saveVotingResults(dbRoundId, votingData);
      if (result.success) {
        console.log('✅ [Step4] Vote auto-saved for proposal', proposalId);
      } else {
        console.error('❌ [Step4] Failed to auto-save vote:', result.error);
       }
     } catch (error) {
       console.error('❌ [DEBUG] Error auto-saving vote:', error);
     }
   }

   updateCardBackground(card) {
     const yes = Number(card.querySelector('.vote.yes')?.value || '0');
     const abstain = Number(card.querySelector('.vote.abstain')?.value || '0');
     const no = Number(card.querySelector('.vote.no')?.value || '0');
     
     const total = yes + abstain + no;
     if (total > 0 && yes > total * 0.5) {
       card.classList.add('voting-card-approved');
     } else {
       card.classList.remove('voting-card-approved');
     }
   }

  // Update from comprehensive viewer state (called by app.js)
  updateFromViewerState(viewerState) {
    console.log('📺 [Step4] Updating from viewer state:', viewerState);
    
    // Check if this is the first update (no suggestions yet)
    const isFirstUpdate = !this.liveState.suggestions || this.liveState.suggestions.length === 0;
    
    // Check if voting results changed
    const oldVotingResults = JSON.stringify(this.liveState?.votingResults || {});
    const newVotingResults = JSON.stringify(viewerState.votingResults || {});
    const votingResultsChanged = oldVotingResults !== newVotingResults;
    
    // Check if suggestions changed
    const oldSuggestions = JSON.stringify(this.liveState?.suggestions || []);
    const newSuggestions = JSON.stringify(viewerState.suggestions || []);
    const suggestionsChanged = oldSuggestions !== newSuggestions;
    
    // Update live state with suggestions and voting results
    this.liveState = {
      suggestions: viewerState.suggestions || [],
      votingResults: viewerState.votingResults || {}
    };
    
    // If in viewer mode, re-render if it's first update or if data changed
    if (this.app?.isViewerMode && (isFirstUpdate || votingResultsChanged || suggestionsChanged)) {
      const contentArea = document.querySelector('.timer-content');
      if (contentArea) {
        contentArea.innerHTML = this.renderViewerContent();
        console.log('✅ [Step4] Viewer content updated - firstUpdate:', isFirstUpdate, 'votingResults changed:', votingResultsChanged, 'suggestions changed:', suggestionsChanged);
      }
    } else if (this.app?.isViewerMode) {
      console.log('📺 [Step4] No changes detected, skipping re-render');
    }
  }

  // Do not auto-advance when timer ends in Step 4
  onTimerComplete() {
    playSiren();
  }
}
