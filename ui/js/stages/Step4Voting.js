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
  }

   renderContent() {
     return `
             <div class="content-section">
                 <div id="voting-cards" class="voting-cards"></div>
                 <div style="text-align:left; margin-top:1rem;"><button id="submit-votes" class="btn">ثبت آرا</button></div>
             </div>
         `;
   }

   async bindEvents() {
     const container = document.getElementById("voting-cards");
     const btn = document.getElementById("submit-votes");
     
     // Get roundId and load suggestions from database
     const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
     console.log('🔍 [DEBUG] Loading suggestions for round:', roundId);
     
     const res = await getSuggestions(roundId);
     console.log('🔍 [DEBUG] Suggestions result:', res);
     
     const suggestions = res && res.success ? res.suggestions : [];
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
        const roundId = this.app?.currentRoundId || (this.roundIndex + 1);
        console.log('🔍 [DEBUG] Saving voting results for round:', roundId);
        console.log('🔍 [DEBUG] Voting data:', votingData);
        
        const result = await saveVotingResults(roundId, votingData);
        if (result.success) {
          console.log('✅ [DEBUG] Voting results saved successfully');
          showToast("آرا با موفقیت ثبت شد", { type: "success" });
          
          if (this.app && typeof this.app.setStage === "function") {
            this.app.setStage("stepResult");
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
         input.addEventListener('input', () => {
           this.updateCardBackground(card);
         });
       });
     });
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

   // Do not auto-advance when timer ends in Step 3
   onTimerComplete() {
     playSiren();
   }
}
