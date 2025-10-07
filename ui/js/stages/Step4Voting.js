import AbstractStage from "./AbstractStage.js";
import { getSuggestions } from "../api.js";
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

   bindEvents() {
     const container = document.getElementById("voting-cards");
     const btn = document.getElementById("submit-votes");
     const res = getSuggestions();
     const suggestions = res && res.success ? res.suggestions : [];
     if (container) {
       container.innerHTML = suggestions.map((s) => this.renderCard(s)).join("");
       if (suggestions.length < 3) container.classList.add('few');
       else container.classList.remove('few');
       
       // Add vote change listeners for real-time background updates
       this.addVoteListeners();
     }
    if (btn) {
      btn.addEventListener("click", () => {
        // Validate each card has at least one vote
        const cards = Array.from(document.querySelectorAll(".voting-card"));
        for (const card of cards) {
          const yes = Number(card.querySelector(".vote.yes")?.value || "0");
          const abstain = Number(
            card.querySelector(".vote.abstain")?.value || "0"
          );
          const no = Number(card.querySelector(".vote.no")?.value || "0");
          if (yes + abstain + no <= 0) {
            const id = card.getAttribute("data-id") || "";
            showToast(`برای پیشنهاد ${id} حداقل یک رأی وارد کنید`, {
              type: "error",
            });
            return;
          }
        }
        showToast("آرا با موفقیت ثبت شد", { type: "success" });
        if (this.app && typeof this.app.setStage === "function") {
          this.app.setStage("stepResult");
        }
      });
    }
  }

  renderCard(s) {
    const id = s?.id ?? "";
    const desc = s?.description ?? "";
    return `
            <div class="voting-card" data-id="${id}">
                <h2>${id}</h2>
                <div class="voting-card-description">${desc}</div>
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
