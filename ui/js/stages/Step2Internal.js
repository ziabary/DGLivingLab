import AbstractStage from './AbstractStage.js';

export default class Step2Internal extends AbstractStage {
    constructor({ roundIndex = 0 } = {}) {
        super({ durationMinutes: .1, title: 'مذاکرات درون گروهی', showNews: true, autoStart: true, roundIndex });
    }

    renderContent() {
        const roundLabels = ['دور اول', 'دور دوم', 'دور سوم'];
        const round = roundLabels[this.roundIndex] || '';
        return `
            <div class="content-section">
                <div class="intro-content">
                <ul>
                <li>به نقش خود توجه داشته باشید باید نفع گروه و خودتان را توام در نظر بگیرید</li>
                <li>به نظرات افکار عمومی توجه کنید مبادا مردم از شما ناراضی شوند!</li>
                <li>به داستانک توجه کنید مصوبات شما باید ربطی به داستان داشته باشد</li>                
                </ul>
                </div>
            </div>
        `;
    }
}


