const SUGGESTIONS_KEY = "dgll_suggestions";

export function setSuggestions(suggestions) {
  try {
    const payload = Array.isArray(suggestions) ? suggestions : [];
    localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(payload));
    return { success: true };
  } catch (e) {
    return { success: false, error: String(e) };
  }
}

export function getSuggestions() {
  try {
    const raw = localStorage.getItem(SUGGESTIONS_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return { success: true, suggestions: data };
  } catch (e) {
    return { success: false, error: String(e), suggestions: [] };
  }
}

// Mock API for scoring data
export async function getRawScores() {
  // Mock مصوبه scores
  await new Promise((r) => setTimeout(r, 200));
  return {
    success: true,
    data: {
      rules: [
        { id: 1, sustainability: 10, justice: 16, innovation: -6 },
        {
          id: 2,
          sustainability: 8,
          justice: 20,
          innovation: 12,
          invalidated: true,
        },
        { id: 3, sustainability: 12, justice: 18, innovation: 6 },
        { id: 12, sustainability: 6, justice: 16, innovation: -12 },
        { id: 8, sustainability: 3, justice: 7, innovation: -1 },
      ],
      incident: { number: 3, sustainability: 3, justice: 7, innovation: -1 },
      effect: { number: 2, sustainability: -5, justice: 3, innovation: -2 },
    },
  };
}

// Mock API for user scores
export async function getUserScores() {
    await new Promise(r => setTimeout(r, 200)); // Simulate API delay
    
    // Generate 30 users with proper subgroup structure
    const users = [];
    
    // Group A: حکمرانی (10 users)
    const groupAUsers = [
        { name: 'احمد تقنینی', subgroup: 'تقنینی', group: 'حاکمیت' },
        { name: 'فاطمه تقنینی', subgroup: 'تقنینی', group: 'حاکمیت' },
        { name: 'علی تقنینی', subgroup: 'تقنینی', group: 'حاکمیت' },
        { name: 'مریم اجرایی', subgroup: 'اجرایی', group: 'حاکمیت' },
        { name: 'حسن اجرایی', subgroup: 'اجرایی', group: 'حاکمیت' },
        { name: 'زهرا اجرایی', subgroup: 'اجرایی', group: 'حاکمیت' },
        { name: 'محمد قضایی', subgroup: 'قضایی', group: 'حاکمیت' },
        { name: 'نرگس قضایی', subgroup: 'قضایی', group: 'حاکمیت' },
        { name: 'رضا نظارتی', subgroup: 'نظارتی', group: 'حاکمیت' },
        { name: 'سارا نظارتی', subgroup: 'نظارتی', group: 'حاکمیت' }
    ];
    
    // Group B: بخش خصوصی (10 users)
    const groupBUsers = [
        { name: 'امیر سکوها', subgroup: 'سکوها و خدمات دیجیتال', group: 'بخش خصوصی' },
        { name: 'لیلا سکوها', subgroup: 'سکوها و خدمات دیجیتال', group: 'بخش خصوصی' },
        { name: 'حسین سکوها', subgroup: 'سکوها و خدمات دیجیتال', group: 'بخش خصوصی' },
        { name: 'مینا صنایع', subgroup: 'صنایع تولیدی و هلدینگ‌ها', group: 'بخش خصوصی' },
        { name: 'کامران صنایع', subgroup: 'صنایع تولیدی و هلدینگ‌ها', group: 'بخش خصوصی' },
        { name: 'نیما هوش', subgroup: 'شرکت‌های هوش مصنوعی و تحلیل داده', group: 'بخش خصوصی' },
        { name: 'آرزو هوش', subgroup: 'شرکت‌های هوش مصنوعی و تحلیل داده', group: 'بخش خصوصی' },
        { name: 'بهرام زیرساخت', subgroup: 'ارایه‌دهندگان زیرساخت و فناوری اطلاعات', group: 'بخش خصوصی' },
        { name: 'شیدا مالی', subgroup: 'مالی و سلامت دیجیتال', group: 'بخش خصوصی' },
        { name: 'پویا مالی', subgroup: 'مالی و سلامت دیجیتال', group: 'بخش خصوصی' }
    ];
    
    // Group C: جامعه پژوهشی و فعالین اجتماعی (10 users)
    const groupCUsers = [
        { name: 'دکتر احمدی', subgroup: 'محققین و دانش‌پژوهان', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'دکتر رضایی', subgroup: 'محققین و دانش‌پژوهان', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'دکتر محمدی', subgroup: 'محققین و دانش‌پژوهان', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'دکتر حسینی', subgroup: 'محققین و دانش‌پژوهان', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'دکتر کریمی', subgroup: 'محققین و دانش‌پژوهان', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'دکتر نوری', subgroup: 'محققین و دانش‌پژوهان', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'فعال مدنی ۱', subgroup: 'انجمن‌ها و فعالان مدنی', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'فعال مدنی ۲', subgroup: 'انجمن‌ها و فعالان مدنی', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'فعال مدنی ۳', subgroup: 'انجمن‌ها و فعالان مدنی', group: 'جامعه پژوهشی و فعالین اجتماعی' },
        { name: 'فعال مدنی ۴', subgroup: 'انجمن‌ها و فعالان مدنی', group: 'جامعه پژوهشی و فعالین اجتماعی' }
    ];
    
    // Combine all users
    const allUsers = [...groupAUsers, ...groupBUsers, ...groupCUsers];
    
    // Simulate group performance for 3 rounds
    const groupPerformance = [
        { round: 1, winner: 'حاکمیت', groupAScore: 85, groupBScore: 72, groupCScore: 68 },
        { round: 2, winner: 'بخش خصوصی', groupAScore: 78, groupBScore: 92, groupCScore: 75 },
        { round: 3, winner: 'جامعه پژوهشی و فعالین اجتماعی', groupAScore: 70, groupBScore: 80, groupCScore: 88 }
    ];
    
    // Define all possible subgroups for each group
    const groupSubgroups = {
        'حاکمیت': ['تقنینی', 'اجرایی', 'قضایی', 'نظارتی'],
        'بخش خصوصی': ['سکوها و خدمات دیجیتال', 'صنایع تولیدی و هلدینگ‌ها', 'شرکت‌های هوش مصنوعی و تحلیل داده', 'ارایه‌دهندگان زیرساخت و فناوری اطلاعات', 'مالی و سلامت دیجیتال'],
        'جامعه پژوهشی و فعالین اجتماعی': ['محققین و دانش‌پژوهان', 'انجمن‌ها و فعالان مدنی']
    };
    
    // Generate user data with step scores and calculate totals
    const usersWithScores = allUsers.map(user => {
        const userData = {
            name: user.name,
            totalScore: 0
        };
        
        // Assign different groups and subgroups for each step
        const stepGroups = ['حاکمیت', 'بخش خصوصی', 'جامعه پژوهشی و فعالین اجتماعی'];
        const shuffledGroups = stepGroups.sort(() => 0.5 - Math.random()); // Randomize group order for each user
        
        // Generate step data for each round
        ['step1', 'step2', 'step3'].forEach((step, stepIndex) => {
            const round = groupPerformance[stepIndex];
            const assignedGroup = shuffledGroups[stepIndex];
            const availableSubgroups = groupSubgroups[assignedGroup];
            const assignedSubgroup = availableSubgroups[Math.floor(Math.random() * availableSubgroups.length)];
            
            const stepData = { 
                group: assignedGroup,
                subgroup: assignedSubgroup 
            };
            
            // Generate random law scores (-10 to 10) for this step
            const lawIds = [1, 3, 5, 7, 8, 12, 13, 15, 18, 20, 21, 22, 24, 25, 26, 27, 28, 29, 30]; // Extended law IDs
            const numLaws = Math.floor(Math.random() * 4) + 2; // 2-5 laws per step
            const selectedLaws = lawIds.sort(() => 0.5 - Math.random()).slice(0, numLaws);
            
            selectedLaws.forEach(lawId => {
                stepData[lawId] = Math.floor(Math.random() * 21) - 10; // -10 to 10
            });
            
            userData[step] = stepData;
            
            // Calculate step score: sum of law scores if user's assigned group won, else 0
            const isWinner = round.winner === assignedGroup;
            const stepScore = isWinner ? 
                Object.values(stepData).filter(val => typeof val === 'number').reduce((sum, score) => sum + score, 0) : 0;
            
            userData.totalScore += stepScore;
        });
        
        return userData;
    });
    
    // Sort by total score (descending)
    usersWithScores.sort((a, b) => b.totalScore - a.totalScore);
    
    return {
        success: true,
        data: usersWithScores
    };
}
