const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class Database {
    constructor() {
        this.db = null;
        this.dbPath = path.join(__dirname, '../../data/living_lab.db');
    }

    async initialize() {
        return new Promise((resolve, reject) => {
            // Ensure data directory exists
            const fs = require('fs');
            const dataDir = path.dirname(this.dbPath);
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
            }

            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('Error opening database:', err);
                    reject(err);
                } else {
                    console.log('Connected to SQLite database');
                    this.createTables().then(resolve).catch(reject);
                }
            });
        });
    }

    async createTables() {
        const tables = [
            // Groups table
            `CREATE TABLE IF NOT EXISTS groups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                coeff_innovation REAL NOT NULL DEFAULT 1.0,
                coeff_justice REAL NOT NULL DEFAULT 1.0,
                coeff_sustainability REAL NOT NULL DEFAULT 1.0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Subgroups table (now includes role fields)
            `CREATE TABLE IF NOT EXISTS subgroups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                group_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                abstract_name TEXT NOT NULL,
                motivation TEXT,
                red_lines TEXT,
                tasks TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
                UNIQUE(group_id, name)
            )`,

            // Proposals table
            `CREATE TABLE IF NOT EXISTS proposals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                short TEXT NOT NULL,
                score_innovation INTEGER NOT NULL DEFAULT 0,
                score_justice INTEGER NOT NULL DEFAULT 0,
                score_sustainability INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Subgroup proposal satisfactions table
            `CREATE TABLE IF NOT EXISTS subgroup_proposal_satisfactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                subgroup_id INTEGER NOT NULL,
                proposal_id INTEGER NOT NULL,
                score INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (subgroup_id) REFERENCES subgroups(id) ON DELETE CASCADE,
                FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE,
                UNIQUE(subgroup_id, proposal_id)
            )`,

            // Event cards table
            `CREATE TABLE IF NOT EXISTS event_cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                short TEXT NOT NULL,
                impact_innovation INTEGER NOT NULL DEFAULT 0,
                impact_justice INTEGER NOT NULL DEFAULT 0,
                impact_sustainability INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Impact cards table
            `CREATE TABLE IF NOT EXISTS impact_cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                short TEXT NOT NULL,
                impact_innovation INTEGER NOT NULL DEFAULT 0,
                impact_justice INTEGER NOT NULL DEFAULT 0,
                impact_sustainability INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Society events table
            `CREATE TABLE IF NOT EXISTS society_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT,
                effect_json TEXT, -- JSON string for flexible effects
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,
            
            // Round event actions table (for civil protests, strikes, etc.)
            `CREATE TABLE IF NOT EXISTS round_event_actions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                event_type TEXT NOT NULL, -- 'civil', 'support', 'strike'
                proposal_id INTEGER NOT NULL,
                decision TEXT, -- 'approved' or 'rejected' (for civil protests)
                votes INTEGER, -- vote count (for support/strike events)
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (proposal_id) REFERENCES proposals(id),
                UNIQUE(round_id, event_type)
            )`,
            
            // Stories table (for generated stories at each round)
            `CREATE TABLE IF NOT EXISTS round_stories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                stage TEXT NOT NULL, -- 'step2intro' or 'step5result'
                story_text TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                UNIQUE(round_id, stage)
            )`,
            
            // News table for reporters
            `CREATE TABLE IF NOT EXISTS news (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                reporter_name TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE
            )`,

            // Round participants table (reporters and civil society members)
            `CREATE TABLE IF NOT EXISTS round_participants (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                role TEXT NOT NULL, -- 'reporter' or 'public'
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE
            )`,

            // Player profiles table (for 30 participants with subgroup assignments)
            `CREATE TABLE IF NOT EXISTS player_profiles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                player_number INTEGER NOT NULL, -- 1 to 30
                name TEXT NOT NULL,
                subgroup_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (subgroup_id) REFERENCES subgroups(id),
                UNIQUE(round_id, player_number)
            )`,

            // Advisors table (مشاور - up to 2 per group)
            `CREATE TABLE IF NOT EXISTS advisors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                group_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (group_id) REFERENCES groups(id),
                UNIQUE(round_id, group_id, name)
            )`,

            // Users table
            `CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Labs table
            `CREATE TABLE IF NOT EXISTS labs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active', -- active, completed, cancelled
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Lab participants table
            `CREATE TABLE IF NOT EXISTS lab_participants (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lab_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (lab_id) REFERENCES labs(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(lab_id, user_id)
            )`,

            // Rounds table (supports multiple steps including pre/post round steps)
            // NEW STRUCTURE: Uses (round_id, step_id) instead of confusing round_number
            // round_id: Logical round number (0=welcome/intro, 1-4=game rounds, 5=final)
            // step_id: Step within round (1=welcome/step1/final, 2=intro/step2, 3=step3, 4=step4, 5=step5)
            `CREATE TABLE IF NOT EXISTS rounds (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lab_id INTEGER NOT NULL,
                round_id INTEGER NOT NULL, -- Logical round: 0=welcome/intro, 1-4=game rounds, 5=final
                step_id INTEGER NOT NULL, -- Step within round: 1-5 for steps, resets each round
                step_name TEXT NOT NULL, -- 'welcome', 'intro', 'step1intro', 'step2internal', 'step3intergroups', 'step4voting', 'step5result', 'final'
                status TEXT NOT NULL DEFAULT 'pending', -- pending, active, paused, finished, cancelled
                started_at DATETIME, -- When step was started
                paused_at DATETIME, -- When step was paused
                continued_at DATETIME, -- When step was resumed after pause
                finished_at DATETIME, -- When step was completed
                duration_minutes INTEGER, -- Expected duration in minutes
                actual_duration_seconds INTEGER, -- Actual time spent in seconds
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (lab_id) REFERENCES labs(id) ON DELETE CASCADE,
                UNIQUE(lab_id, round_id, step_id)
            )`,

            // Assignments table (subgroup assignments per round)
            `CREATE TABLE IF NOT EXISTS assignments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                subgroup_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (subgroup_id) REFERENCES subgroups(id) ON DELETE CASCADE,
                UNIQUE(round_id, user_id)
            )`,

            // Round events table
            `CREATE TABLE IF NOT EXISTS round_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                event_card_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (event_card_id) REFERENCES event_cards(id) ON DELETE CASCADE,
                UNIQUE(round_id)
            )`,

            // Round impact cards table
            `CREATE TABLE IF NOT EXISTS round_impact_cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                impact_card_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (impact_card_id) REFERENCES impact_cards(id) ON DELETE CASCADE,
                UNIQUE(round_id)
            )`,

            // Round society events table
            `CREATE TABLE IF NOT EXISTS round_society_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                society_event_id INTEGER NOT NULL,
                details TEXT, -- Additional details about the event
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (society_event_id) REFERENCES society_events(id) ON DELETE CASCADE
            )`,

            // Round suggestions table (proposals selected for voting in Step3)
            `CREATE TABLE IF NOT EXISTS round_suggestions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                proposal_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE,
                UNIQUE(round_id, proposal_id)
            )`,

            // Round final scores table (calculated scores for each group at the end of each round)
            `CREATE TABLE IF NOT EXISTS round_final_scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                group_name TEXT NOT NULL,
                final_score INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                UNIQUE(round_id, group_name)
            )`,

            // Round voting results table (aggregated votes)
            `CREATE TABLE IF NOT EXISTS round_voting_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                proposal_id INTEGER NOT NULL,
                votes_for INTEGER NOT NULL DEFAULT 0, -- OK votes
                votes_against INTEGER NOT NULL DEFAULT 0, -- No votes
                votes_abstain INTEGER NOT NULL DEFAULT 0, -- Absent votes
                total_voters INTEGER NOT NULL DEFAULT 0,
                approved INTEGER NOT NULL DEFAULT 0, -- 1 if approved (votes_for > 50%), 0 otherwise
                approval_rate REAL NOT NULL DEFAULT 0, -- percentage of votes_for
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE,
                UNIQUE(round_id, proposal_id)
            )`,

            // Penalties table
            `CREATE TABLE IF NOT EXISTS penalties (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                entity_id INTEGER NOT NULL, -- user_id or group_id
                entity_type TEXT NOT NULL, -- 'user' or 'group'
                deduction INTEGER NOT NULL DEFAULT 0,
                reason TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE
            )`,

            // Round group scores table
            `CREATE TABLE IF NOT EXISTS round_group_scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                group_id INTEGER NOT NULL,
                innovation INTEGER NOT NULL DEFAULT 0,
                justice INTEGER NOT NULL DEFAULT 0,
                sustainability INTEGER NOT NULL DEFAULT 0,
                total INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
                UNIQUE(round_id, group_id)
            )`,

            // Round player satisfactions table
            `CREATE TABLE IF NOT EXISTS round_player_satisfactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                score INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(round_id, user_id)
            )`,

            // Card holders table (voting cards and story compliance cards)
            `CREATE TABLE IF NOT EXISTS round_card_holders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                round_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                card_type TEXT NOT NULL, -- 'vote' or 'story_compliance'
                card_number INTEGER NOT NULL, -- 1 to 10
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
                UNIQUE(round_id, card_type, card_number)
            )`
        ];

        return new Promise((resolve, reject) => {
            let completed = 0;
            let hasError = false;

            tables.forEach((tableSQL) => {
                this.db.run(tableSQL, (err) => {
                    if (err && !hasError) {
                        console.error('Error creating table:', err);
                        hasError = true;
                        reject(err);
                    } else {
                        completed++;
                        if (completed === tables.length && !hasError) {
                            console.log('All tables created successfully');
                            resolve();
                        }
                    }
                });
            });
        });
    }

    async seedInitialData() {
        const initialData = {
            groups: [
                { name: 'حاکمیت', coeff_innovation: 1.0, coeff_justice: 2, coeff_sustainability: 3 },
                { name: 'بخش خصوصی', coeff_innovation: 3, coeff_justice: 2, coeff_sustainability: 1.0 },
                { name: 'جامعه پژوهشی و فعالین اجتماعی', coeff_innovation: 2, coeff_justice: 2, coeff_sustainability: 2 }
            ],
            subgroups: [
                // حکومت subgroups
                { group_id: 1, name: 'تقنینی', abstract_name: 'مجلس' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 1, name: 'اجرایی', abstract_name: 'دولت' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 1, name: 'قضایی', abstract_name: 'قضا' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 1, name: 'نظارتی', abstract_name: 'نظارت' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                // بخش خصوصی subgroups
                { group_id: 2, name: 'سکوها و خدمات دیجیتال', abstract_name: 'سکو' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 2, name: 'صنایع تولیدی و هلدینگ‌ها', abstract_name: 'هلدینگ' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 2, name: 'شرکت‌های هوش مصنوعی و تحلیل داده', abstract_name: 'توسعه' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 2, name: 'ارایه‌دهندگان زیرساخت و فناوری اطلاعات', abstract_name: 'سکو' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 2, name: 'مالی و سلامت دیجیتال', abstract_name: 'سلامت' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                // جامعه پژوهشی subgroups
                { group_id: 3, name: 'محققین و دانش‌پژوهان', abstract_name: 'سلامت' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
                { group_id: 3, name: 'انجمن‌ها و فعالان مدنی', abstract_name: 'سلامت' , motivation: 'انه', red_lines: 'شهروندی', tasks: 'ایح' },
            ],
            proposals: [
                {short:'الزام به رضایت آگاهانه پویا',text:"الزام سکوها به مکانیزم «رضایت آگاهانه پویا» برای داده‌های شخصی", score_innovation:-2, score_justice:8, score_sustainability:5},
                {short:'ایجاد سکوی ملی تبادل داده',text:"ایجاد «سکوی ملی تبادل داده‌های عمومی» برای دسترسی آزاد و شفاف", score_innovation:7, score_justice:6, score_sustainability:4},
                {short:'حق فراموش‌شدن',text:"تصویب قانون «حق فراموش شدن» در بازارگاه داده (با چالش‌های فنی و حقوقی)", score_innovation:-3, score_justice:9, score_sustainability:-1},
                {short:'تخصیص بودجه ه.م. مولد',text:"تخصیص بودجه کلان برای توسعه «هوش مصنوعی مولد بومی» با شرط اشتراک عمومی مدل‌ها", score_innovation:9, score_justice:3, score_sustainability:5},
                {short:'جریمه نقض مالکیت محتوا',text:"وضع جریمه‌های سنگین برای نقض «مالکیت محتوای تولیدشده توسط کاربر»", score_innovation:-1, score_justice:7, score_sustainability:3},
                {short:'الزام به ممیزی دوره‌ای',text:"الزامی شدن «ممیزی دوره‌ای الگوریتم‌های هوش مصنوعی» در بازارگاه داده", score_innovation:2, score_justice:8, score_sustainability:6},
                {short:'ایجاد مرکز ملی مدیریت داده',text:"ایجاد «مرکز ملی مدیریت داده‌های صنعتی» با استانداردهای یکپارچه تبادل", score_innovation:7, score_justice:2, score_sustainability:6},
                {short:'الزام امنیت سایبری پیشرفته', text:"الزام امنیت سایبری پیشرفته برای تبادل داده‌های حساس در بازارگاه ", score_innovation:4, score_justice:5, score_sustainability:9},
                //{short:'تسهیل تبادل داده همراه',text:"تسهیل تبادل «فراداده‌های تلفن همراه» (به صورت ناشناس) برای تحلیل ترافیک شهری", score_innovation:5, score_justice:-6, score_sustainability:-3},
                {short:'تصویب قانون اخلاق داده',text:"تصویب قانون «اخلاق داده» با تمرکز بر داده‌های عصبی و زیست‌سنجی", score_innovation:-4, score_justice:10, score_sustainability:8},
                {short:'ایجاد کارگروه مشترک', text:"ایجاد «کارگروه مشترک حاکمیت-صنعت-دانشگاه» برای توسعه بازارگاه داده", score_innovation:5, score_justice:5, score_sustainability:5},
                {short:'الزام به گزارش شفافیت', text:"الزام به ارائه گزارش شفافیت سالانه توسط سکوها در مورد استفاده از داده‌ها", score_innovation:2, score_justice:7, score_sustainability:5},
                {short:'تخصیص یارانه انطباق قوانین', text:"تخصیص یارانه به شرکت‌های کوچک برای انطباق با قوانین جدید حریم خصوصی", score_innovation:4, score_justice:5, score_sustainability:3},
                {short:'ایجاد سند ملی پژوهش', text:"ایجاد «سند ملی اولویت‌های پژوهشی داده» با تأکید بر هوش مصنوعی بومی", score_innovation:6, score_justice:2, score_sustainability:4},
                {short:'مقررات سخت‌گیرانه پزشکی', text:"وضع مقررات سخت‌گیرانه بر «استفاده از داده‌های پزشکی ناشناس‌سازی شده» برای بازاریابی", score_innovation:-2, score_justice:9, score_sustainability:6},
                {short:'پروتوکول امنیتی مشترک ', text:"تدوین «پروتکل امنیتی مشترک برای تبادل داده‌های مالی» در بازارگاه بین‌بانکی", score_innovation:3, score_justice:5, score_sustainability:9},
                //{short:'الزام به رمزنگاری کوانتومی', text:"الزام به استفاده از «فناوری رمزنگاری کوانتومی» برای تبادل داده‌های حساس", score_innovation:2, score_justice:6, score_sustainability:10},
                {short:'الزام به رمزنگاری بومی', text:"الزام به استفاده از فناوری رمزنگاری بومی در تبادل داده‌های حساس", score_innovation:3, score_justice:6, score_sustainability:10},
                {short:'صندوق حمایت از استارتاپ‌ها', text:"ایجاد «صندوق حمایت از استارتاپ‌های داده‌محور» با تمرکز بر مناطق محروم", score_innovation:6, score_justice:5, score_sustainability:4},
                {short:'قانون مالکیت داده‌های مشارکتی', text:"وضع قانون «مالکیت داده‌های مشارکتی» برای پروژه‌های تحقیقاتی دانشگاهی", score_innovation:4, score_justice:7, score_sustainability:3},
                {short:'توسعه استاندادرهای بین المللی', text:"توسعه «استانداردهای بین‌المللی تبادل داده» با همکاری شرکای منطقه‌ای", score_innovation:7, score_justice:3, score_sustainability:6},
                {short:'الزام به ناشناس‌سازی پیشرفته', text:"الزام به «ناشناس‌سازی پیشرفته داده‌ها» قبل از تبادل در بازارگاه", score_innovation:-3, score_justice:9, score_sustainability:7},
                {short:'ایجاد سکوی شکایات کاربران', text:"ایجاد «سکو شکایات کاربران» برای گزارش نقض حریم خصوصی", score_innovation:1, score_justice:8, score_sustainability:4},
                {short:'تدوین قانون برای داده‌های IoT', text:"تدوین «چارچوب قانونی برای داده‌های تولیدشده توسط IoT»", score_innovation:5, score_justice:4, score_sustainability:6},
                {short:'آموزش عمومی سواد داده', text:"تخصیص بودجه برای «آموزش عمومی سواد داده» در سطح ملی", score_innovation:3, score_justice:6, score_sustainability:4},
                {short:'محدودیت تبادل داده کودکان', text:"وضع محدودیت بر «تبادل داده‌های کودکان» در سکوهای دیجیتال", score_innovation:-4, score_justice:10, score_sustainability:5},
                {short:'مرجع مستقل نظارت داده', text:"ایجاد «مرجع مستقل نظارت بر داده» برای بررسی تخلفات بازارگاه", score_innovation:2, score_justice:7, score_sustainability:8},
                {short:'سکوی داده‌های زیست محیطی', text:"توسعه «سکو داده‌های زیست‌محیطی» برای مدیریت منابع طبیعی", score_innovation:6, score_justice:4, score_sustainability:5},
                {short:'الزام به تست‌های امنیتی سالانه', text:"الزام به «تست‌های امنیتی سالانه» برای زیرساخت‌های بازارگاه داده", score_innovation:1, score_justice:5, score_sustainability:9},
                {short:'برنامه حمایت از نوآوری بومی', text:"ایجاد «برنامه حمایت از نوآوری‌های بومی در تحلیل داده»", score_innovation:8, score_justice:3, score_sustainability:4},
                {short:'شفافیت الگوریتم‌های توصیه‌گر', text:"وضع قانون «شفافیت الگوریتم‌های توصیه‌گر» در سکوهای دیجیتال", score_innovation:2, score_justice:8, score_sustainability:5},
                {short:'تدوین اخلاق هوش مصنوعی', text:"تدوین «استانداردهای اخلاقی برای داده‌های هوش مصنوعی مولد»", score_innovation:-2, score_justice:9, score_sustainability:7},
                
            ],
            subgroup_proposal_satisfactions: [
                // تقنینی (subgroup_id: 1)
                { subgroup_id: 1, proposal_id: 1, score:4},
                { subgroup_id: 1, proposal_id: 2, score:3},
                { subgroup_id: 1, proposal_id: 3, score:5},
                { subgroup_id: 1, proposal_id: 4, score:4},
                { subgroup_id: 1, proposal_id: 5, score:5},
                { subgroup_id: 1, proposal_id: 6, score:4},
                { subgroup_id: 1, proposal_id: 7, score:3},
                { subgroup_id: 1, proposal_id: 8, score:-2},
                { subgroup_id: 1, proposal_id: 9, score:7},
                { subgroup_id: 1, proposal_id: 10, score:3},
                { subgroup_id: 1, proposal_id: 11, score:2},
                { subgroup_id: 1, proposal_id: 12, score:2},
                { subgroup_id: 1, proposal_id: 13, score:2},
                { subgroup_id: 1, proposal_id: 14, score:5},
                { subgroup_id: 1, proposal_id: 15, score:4},
                { subgroup_id: 1, proposal_id: 16, score:5},
                { subgroup_id: 1, proposal_id: 17, score:2},
                { subgroup_id: 1, proposal_id: 18, score:3},
                { subgroup_id: 1, proposal_id: 19, score:4},
                { subgroup_id: 1, proposal_id: 20, score:5},
                { subgroup_id: 1, proposal_id: 21, score:3},
                { subgroup_id: 1, proposal_id: 22, score:4},
                { subgroup_id: 1, proposal_id: 23, score:2},
                { subgroup_id: 1, proposal_id: 24, score:6},
                { subgroup_id: 1, proposal_id: 25, score:5},
                { subgroup_id: 1, proposal_id: 26, score:3},
                { subgroup_id: 1, proposal_id: 27, score:4},
                { subgroup_id: 1, proposal_id: 28, score:3},
                { subgroup_id: 1, proposal_id: 29, score:4},
                { subgroup_id: 1, proposal_id: 30, score:6},

                // اجرایی (subgroup_id: 2)
                { subgroup_id: 2, proposal_id: 1,  score:3},
                { subgroup_id: 2, proposal_id: 2,  score:5},
                { subgroup_id: 2, proposal_id: 3,  score:2},
                { subgroup_id: 2, proposal_id: 4,  score:-7},
                { subgroup_id: 2, proposal_id: 5,  score:3},
                { subgroup_id: 2, proposal_id: 6,  score:-3},
                { subgroup_id: 2, proposal_id: 7,  score:5},
                { subgroup_id: 2, proposal_id: 8,  score:-2},
                { subgroup_id: 2, proposal_id: 9,  score:4},
                { subgroup_id: 2, proposal_id: 10, score:3},
                { subgroup_id: 2, proposal_id: 11, score:2},
                { subgroup_id: 2, proposal_id: 12, score:-5},
                { subgroup_id: 2, proposal_id: 13, score:4},
                { subgroup_id: 2, proposal_id: 14, score:3},
                { subgroup_id: 2, proposal_id: 15, score:6},
                { subgroup_id: 2, proposal_id: 16, score:6},
                { subgroup_id: 2, proposal_id: 17, score:-4},
                { subgroup_id: 2, proposal_id: 18, score:2},
                { subgroup_id: 2, proposal_id: 19, score:5},
                { subgroup_id: 2, proposal_id: 20, score:4},
                { subgroup_id: 2, proposal_id: 21, score:-6},
                { subgroup_id: 2, proposal_id: 22, score:3},
                { subgroup_id: 2, proposal_id: 23, score:3},
                { subgroup_id: 2, proposal_id: 24, score:3},
                { subgroup_id: 2, proposal_id: 25, score:-8},
                { subgroup_id: 2, proposal_id: 26, score:4},
                { subgroup_id: 2, proposal_id: 27, score:5},
                { subgroup_id: 2, proposal_id: 28, score:5},
                { subgroup_id: 2, proposal_id: 29, score:3},
                { subgroup_id: 2, proposal_id: 30, score:4},

                // قضایی (subgroup_id: 3)
                { subgroup_id: 3, proposal_id: 1,  score:6},
                { subgroup_id: 3, proposal_id: 2,  score:2},
                { subgroup_id: 3, proposal_id: 3,  score:7},
                { subgroup_id: 3, proposal_id: 4,  score:1},
                { subgroup_id: 3, proposal_id: 5,  score:8},
                { subgroup_id: 3, proposal_id: 6,  score:7},
                { subgroup_id: 3, proposal_id: 7,  score:2},
                { subgroup_id: 3, proposal_id: 8,  score:-4},
                { subgroup_id: 3, proposal_id: 9,  score:9},
                { subgroup_id: 3, proposal_id: 10, score:3},
                { subgroup_id: 3, proposal_id: 11, score:4},
                { subgroup_id: 3, proposal_id: 12, score:1},
                { subgroup_id: 3, proposal_id: 13, score:1},
                { subgroup_id: 3, proposal_id: 14, score:8},
                { subgroup_id: 3, proposal_id: 15, score:7},
                { subgroup_id: 3, proposal_id: 16, score:3},
                { subgroup_id: 3, proposal_id: 17, score:2},
                { subgroup_id: 3, proposal_id: 18, score:5},
                { subgroup_id: 3, proposal_id: 19, score:3},
                { subgroup_id: 3, proposal_id: 20, score:7},
                { subgroup_id: 3, proposal_id: 21, score:0},
                { subgroup_id: 3, proposal_id: 22, score:5},
                { subgroup_id: 3, proposal_id: 23, score:2},
                { subgroup_id: 3, proposal_id: 24, score:8},
                { subgroup_id: 3, proposal_id: 25, score:7},
                { subgroup_id: 3, proposal_id: 26, score:-2},
                { subgroup_id: 3, proposal_id: 27, score:6},
                { subgroup_id: 3, proposal_id: 28, score:2},
                { subgroup_id: 3, proposal_id: 29, score:6},
                { subgroup_id: 3, proposal_id: 30, score:8},
    
                // نظارتی (subgroup_id: 4)
                { subgroup_id: 4, proposal_id: 1,  score:5},
                { subgroup_id: 4, proposal_id: 2,  score:4},
                { subgroup_id: 4, proposal_id: 3,  score:-7},
                { subgroup_id: 4, proposal_id: 4,  score:-3},
                { subgroup_id: 4, proposal_id: 5,  score:5},
                { subgroup_id: 4, proposal_id: 6,  score:9},
                { subgroup_id: 4, proposal_id: 7,  score:7},
                { subgroup_id: 4, proposal_id: 8,  score:1},
                { subgroup_id: 4, proposal_id: 9,  score:6},
                { subgroup_id: 4, proposal_id: 10, score:3},
                { subgroup_id: 4, proposal_id: 11, score:6},
                { subgroup_id: 4, proposal_id: 12, score:2},
                { subgroup_id: 4, proposal_id: 13, score:2},
                { subgroup_id: 4, proposal_id: 14, score:7},
                { subgroup_id: 4, proposal_id: 15, score:8},
                { subgroup_id: 4, proposal_id: 16, score:7},
                { subgroup_id: 4, proposal_id: 17, score:3},
                { subgroup_id: 4, proposal_id: 18, score:3},
                { subgroup_id: 4, proposal_id: 19, score:5},
                { subgroup_id: 4, proposal_id: 20, score:6},
                { subgroup_id: 4, proposal_id: 21, score:5},
                { subgroup_id: 4, proposal_id: 22, score:4},
                { subgroup_id: 4, proposal_id: 23, score:3},
                { subgroup_id: 4, proposal_id: 24, score:6},
                { subgroup_id: 4, proposal_id: 25, score:9},
                { subgroup_id: 4, proposal_id: 26, score:4},
                { subgroup_id: 4, proposal_id: 27, score:8},
                { subgroup_id: 4, proposal_id: 28, score:3},
                { subgroup_id: 4, proposal_id: 29, score:5},
                { subgroup_id: 4, proposal_id: 30, score:6},

                // سکوها و خدمات دیجیتال (subgroup_id: 5)
                { subgroup_id: 5, proposal_id: 1,  score:-7},
                { subgroup_id: 5, proposal_id: 2,  score:1},
                { subgroup_id: 5, proposal_id: 3,  score:-8},
                { subgroup_id: 5, proposal_id: 4,  score:4},
                { subgroup_id: 5, proposal_id: 5,  score:-6},
                { subgroup_id: 5, proposal_id: 6,  score:-5},
                { subgroup_id: 5, proposal_id: 7,  score:2},
                { subgroup_id: 5, proposal_id: 8,  score:7},
                { subgroup_id: 5, proposal_id: 9,  score:-9},
                { subgroup_id: 5, proposal_id: 10, score:3},
                { subgroup_id: 5, proposal_id: 11, score:-4},
                { subgroup_id: 5, proposal_id: 12, score:1},
                { subgroup_id: 5, proposal_id: 13, score:2},
                { subgroup_id: 5, proposal_id: 14, score:-8},
                { subgroup_id: 5, proposal_id: 15, score:2},
                { subgroup_id: 5, proposal_id: 16, score:-3},
                { subgroup_id: 5, proposal_id: 17, score:3},
                { subgroup_id: 5, proposal_id: 18, score:-2},
                { subgroup_id: 5, proposal_id: 19, score:4},
                { subgroup_id: 5, proposal_id: 20, score:-6},
                { subgroup_id: 5, proposal_id: 21, score:-5},
                { subgroup_id: 5, proposal_id: 22, score:2},
                { subgroup_id: 5, proposal_id: 23, score:1},
                { subgroup_id: 5, proposal_id: 24, score:-7},
                { subgroup_id: 5, proposal_id: 25, score:-4},
                { subgroup_id: 5, proposal_id: 26, score:2},
                { subgroup_id: 5, proposal_id: 27, score:-3},
                { subgroup_id: 5, proposal_id: 28, score:4},
                { subgroup_id: 5, proposal_id: 29, score:-5},
                { subgroup_id: 5, proposal_id: 30, score:-6},

                // صنایع تولیدی و هلدینگ‌ها (subgroup_id: 6)
                { subgroup_id: 6, proposal_id: 1,  score:0},
                { subgroup_id: 6, proposal_id: 2,  score:2},
                { subgroup_id: 6, proposal_id: 3,  score:-3},
                { subgroup_id: 6, proposal_id: 4,  score:3},
                { subgroup_id: 6, proposal_id: 5,  score:-2},
                { subgroup_id: 6, proposal_id: 6,  score:-3},
                { subgroup_id: 6, proposal_id: 7,  score:9},
                { subgroup_id: 6, proposal_id: 8,  score:2},
                { subgroup_id: 6, proposal_id: 9,  score:-4},
                { subgroup_id: 6, proposal_id: 10, score:3},
                { subgroup_id: 6, proposal_id: 11, score:-1},
                { subgroup_id: 6, proposal_id: 12, score:2},
                { subgroup_id: 6, proposal_id: 13, score:2},
                { subgroup_id: 6, proposal_id: 14, score:-4},
                { subgroup_id: 6, proposal_id: 15, score:2},
                { subgroup_id: 6, proposal_id: 16, score:-1},
                { subgroup_id: 6, proposal_id: 17, score:4},
                { subgroup_id: 6, proposal_id: 18, score:-1},
                { subgroup_id: 6, proposal_id: 19, score:5},
                { subgroup_id: 6, proposal_id: 20, score:-3},
                { subgroup_id: 6, proposal_id: 21, score:-2},
                { subgroup_id: 6, proposal_id: 22, score:3},
                { subgroup_id: 6, proposal_id: 23, score:1},
                { subgroup_id: 6, proposal_id: 24, score:-3},
                { subgroup_id: 6, proposal_id: 25, score:-2},
                { subgroup_id: 6, proposal_id: 26, score:3},
                { subgroup_id: 6, proposal_id: 27, score:-2},
                { subgroup_id: 6, proposal_id: 28, score:3},
                { subgroup_id: 6, proposal_id: 29, score:-2},
                { subgroup_id: 6, proposal_id: 30, score:-3},

                // شرکت‌های هوش مصنوعی و تحلیل داده (subgroup_id: 7)
                { subgroup_id: 7, proposal_id: 1,  score:-5},
                { subgroup_id: 7, proposal_id: 2,  score:5},
                { subgroup_id: 7, proposal_id: 3,  score:-6},
                { subgroup_id: 7, proposal_id: 4,  score:9},
                { subgroup_id: 7, proposal_id: 5,  score:-5},
                { subgroup_id: 7, proposal_id: 6,  score:-7},
                { subgroup_id: 7, proposal_id: 7,  score:7},
                { subgroup_id: 7, proposal_id: 8,  score:6},
                { subgroup_id: 7, proposal_id: 9,  score:-8},
                { subgroup_id: 7, proposal_id: 10, score:3},
                { subgroup_id: 7, proposal_id: 11, score:-3},
                { subgroup_id: 7, proposal_id: 12, score:3},
                { subgroup_id: 7, proposal_id: 13, score:3},
                { subgroup_id: 7, proposal_id: 14, score:-7},
                { subgroup_id: 7, proposal_id: 15, score:3},
                { subgroup_id: 7, proposal_id: 16, score:-4},
                { subgroup_id: 7, proposal_id: 17, score:5},
                { subgroup_id: 7, proposal_id: 18, score:2},
                { subgroup_id: 7, proposal_id: 19, score:6},
                { subgroup_id: 7, proposal_id: 20, score:-5},
                { subgroup_id: 7, proposal_id: 21, score:-4},
                { subgroup_id: 7, proposal_id: 22, score:5},
                { subgroup_id: 7, proposal_id: 23, score:2},
                { subgroup_id: 7, proposal_id: 24, score:-6},
                { subgroup_id: 7, proposal_id: 25, score:-5},
                { subgroup_id: 7, proposal_id: 26, score:4},
                { subgroup_id: 7, proposal_id: 27, score:-4},
                { subgroup_id: 7, proposal_id: 28, score:6},
                { subgroup_id: 7, proposal_id: 29, score:-4},
                { subgroup_id: 7, proposal_id: 30, score:-5},

                // ارایه‌دهندگان زیرساخت و فناوری اطلاعات (subgroup_id: 8)
                { subgroup_id: 8, proposal_id: 1,  score:-3},
                { subgroup_id: 8, proposal_id: 2,  score:3},
                { subgroup_id: 8, proposal_id: 3,  score:-4},
                { subgroup_id: 8, proposal_id: 4,  score:6},
                { subgroup_id: 8, proposal_id: 5,  score:-3},
                { subgroup_id: 8, proposal_id: 6,  score:-4},
                { subgroup_id: 8, proposal_id: 7,  score:5},
                { subgroup_id: 8, proposal_id: 8,  score:5},
                { subgroup_id: 8, proposal_id: 9,  score:-5},
                { subgroup_id: 8, proposal_id: 10, score:3},
                { subgroup_id: 8, proposal_id: 11, score:-2},
                { subgroup_id: 8, proposal_id: 12, score:2},
                { subgroup_id: 8, proposal_id: 13, score:5},
                { subgroup_id: 8, proposal_id: 14, score:-5},
                { subgroup_id: 8, proposal_id: 15, score:7},
                { subgroup_id: 8, proposal_id: 16, score:-2},
                { subgroup_id: 8, proposal_id: 17, score:4},
                { subgroup_id: 8, proposal_id: 18, score:-1},
                { subgroup_id: 8, proposal_id: 19, score:4},
                { subgroup_id: 8, proposal_id: 20, score:-4},
                { subgroup_id: 8, proposal_id: 21, score:-3},
                { subgroup_id: 8, proposal_id: 22, score:4},
                { subgroup_id: 8, proposal_id: 23, score:2},
                { subgroup_id: 8, proposal_id: 24, score:-4},
                { subgroup_id: 8, proposal_id: 25, score:-3},
                { subgroup_id: 8, proposal_id: 26, score:3},
                { subgroup_id: 8, proposal_id: 27, score:-3},
                { subgroup_id: 8, proposal_id: 28, score:5},
                { subgroup_id: 8, proposal_id: 29, score:-3},
                { subgroup_id: 8, proposal_id: 30, score:-4},

                // مالی و سلامت دیجیتال (subgroup_id: 9)
                { subgroup_id: 9, proposal_id: 1,  score:-6},
                { subgroup_id: 9, proposal_id: 2,  score:1},
                { subgroup_id: 9, proposal_id: 3,  score:-5},
                { subgroup_id: 9, proposal_id: 4,  score:2},
                { subgroup_id: 9, proposal_id: 5,  score:-4},
                { subgroup_id: 9, proposal_id: 6,  score:-6},
                { subgroup_id: 9, proposal_id: 7,  score:2},
                { subgroup_id: 9, proposal_id: 8,  score:3},
                { subgroup_id: 9, proposal_id: 9,  score:-7},
                { subgroup_id: 9, proposal_id: 10, score:3},
                { subgroup_id: 9, proposal_id: 11, score:-3},
                { subgroup_id: 9, proposal_id: 12, score:2},
                { subgroup_id: 9, proposal_id: 13, score:2},
                { subgroup_id: 9, proposal_id: 14, score:-9},
                { subgroup_id: 9, proposal_id: 15, score:8},
                { subgroup_id: 9, proposal_id: 16, score:-5},
                { subgroup_id: 9, proposal_id: 17, score:2},
                { subgroup_id: 9, proposal_id: 18, score:-2},
                { subgroup_id: 9, proposal_id: 19, score:3},
                { subgroup_id: 9, proposal_id: 20, score:-7},
                { subgroup_id: 9, proposal_id: 21, score:-4},
                { subgroup_id: 9, proposal_id: 22, score:3},
                { subgroup_id: 9, proposal_id: 23, score:1},
                { subgroup_id: 9, proposal_id: 24, score:-5},
                { subgroup_id: 9, proposal_id: 25, score:-4},
                { subgroup_id: 9, proposal_id: 26, score:2},
                { subgroup_id: 9, proposal_id: 27, score:-5},
                { subgroup_id: 9, proposal_id: 28, score:3},
                { subgroup_id: 9, proposal_id: 29, score:-4},
                { subgroup_id: 9, proposal_id: 30, score:-6},

                // محققین و دانش‌پژوهان (subgroup_id: 10)
                { subgroup_id: 10, proposal_id: 1,  score:2},
                { subgroup_id: 10, proposal_id: 2,  score:8},
                { subgroup_id: 10, proposal_id: 3,  score:-3},
                { subgroup_id: 10, proposal_id: 4,  score:7},
                { subgroup_id: 10, proposal_id: 5,  score:-3},
                { subgroup_id: 10, proposal_id: 6,  score:6},
                { subgroup_id: 10, proposal_id: 7,  score:5},
                { subgroup_id: 10, proposal_id: 8,  score:4},
                { subgroup_id: 10, proposal_id: 9,  score:-2},
                { subgroup_id: 10, proposal_id: 10, score:3},
                { subgroup_id: 10, proposal_id: 11, score:4},
                { subgroup_id: 10, proposal_id: 12, score:2},
                { subgroup_id: 10, proposal_id: 13, score:2},
                { subgroup_id: 10, proposal_id: 14, score:-3},
                { subgroup_id: 10, proposal_id: 15, score:1},
                { subgroup_id: 10, proposal_id: 16, score:3},
                { subgroup_id: 10, proposal_id: 17, score:7},
                { subgroup_id: 10, proposal_id: 18, score:8},
                { subgroup_id: 10, proposal_id: 19, score:5},
                { subgroup_id: 10, proposal_id: 20, score:2},
                { subgroup_id: 10, proposal_id: 21, score:4},
                { subgroup_id: 10, proposal_id: 22, score:5},
                { subgroup_id: 10, proposal_id: 23, score:7},
                { subgroup_id: 10, proposal_id: 24, score:-2},
                { subgroup_id: 10, proposal_id: 25, score:3},
                { subgroup_id: 10, proposal_id: 26, score:6},
                { subgroup_id: 10, proposal_id: 27, score:2},
                { subgroup_id: 10, proposal_id: 28, score:7},
                { subgroup_id: 10, proposal_id: 29, score:3},
                { subgroup_id: 10, proposal_id: 30, score:3},

                // انجمن‌ها و فعالان مدنی (subgroup_id: 11)
                { subgroup_id: 11, proposal_id: 1,  score:9},
                { subgroup_id: 11, proposal_id: 2,  score:7},
                { subgroup_id: 11, proposal_id: 3,  score:8},
                { subgroup_id: 11, proposal_id: 4,  score:1},
                { subgroup_id: 11, proposal_id: 5,  score:9},
                { subgroup_id: 11, proposal_id: 6,  score:8},
                { subgroup_id: 11, proposal_id: 7,  score:1},
                { subgroup_id: 11, proposal_id: 8,  score:-8},
                { subgroup_id: 11, proposal_id: 9,  score:10},
                { subgroup_id: 11, proposal_id: 10, score:3},
                { subgroup_id: 11, proposal_id: 11, score:8},
                { subgroup_id: 11, proposal_id: 12, score:1},
                { subgroup_id: 11, proposal_id: 13, score:8},
                { subgroup_id: 11, proposal_id: 14, score:9},
                { subgroup_id: 11, proposal_id: 15, score:2},
                { subgroup_id: 11, proposal_id: 16, score:6},
                { subgroup_id: 11, proposal_id: 17, score:6},
                { subgroup_id: 11, proposal_id: 18, score:7},
                { subgroup_id: 11, proposal_id: 19, score:4},
                { subgroup_id: 11, proposal_id: 20, score:8},
                { subgroup_id: 11, proposal_id: 21, score:9},
                { subgroup_id: 11, proposal_id: 22, score:3},
                { subgroup_id: 11, proposal_id: 23, score:8},
                { subgroup_id: 11, proposal_id: 24, score:9},
                { subgroup_id: 11, proposal_id: 25, score:8},
                { subgroup_id: 11, proposal_id: 26, score:5},
                { subgroup_id: 11, proposal_id: 27, score:6},
                { subgroup_id: 11, proposal_id: 28, score:3},
                { subgroup_id: 11, proposal_id: 29, score:8},
                { subgroup_id: 11, proposal_id: 30, score:9},
                                                                        ],
            event_cards: [
                { impact_innovation: -2, impact_justice: -5, impact_sustainability: -7, short: 'حمله سایبری به دولت', text: 'حمله سایبری به یکی از زیرساخت‌های حیاتی (مثل سامانه اطلاعاتی یک شرکت دولتی) و لو رفتن حجم زیادی از داده‌های «فوق محرمانه»' },
                { impact_innovation: 5, impact_justice: -6, impact_sustainability: 4, short: 'شیوع بیماری همه‌گیر', text: 'شیوع یک بیماری همه‌گیر و لزوم ترکیب «داده‌های موقعیت مکانی» کاربران از پلتفرم‌ها با «داده‌های سلامت» شهرداری برای مدیریت بحران' },
                { impact_innovation: -3, impact_justice: -4, impact_sustainability: -1, short: 'پرونده حقوقی بر سر مالکیت UGC', text: 'یک کاربر  علیه یک پلتفرم داخلی به دلیل مالکیت محتوای تولیدشده‌اش شکایت کرده، تنش حقوقی بازارگاه را متشنج کرده است.' },
                { impact_innovation: 7, impact_justice: 3, impact_sustainability: 6, short: 'بومی‌سازی با مشکلات فنی', text: 'در پی تحریم‌های جدید، یک شرکت داخلی پلتفرم بومی برای تبادل داده در بازارگاه راه‌اندازی کرده تا جایگزین خدمات خارجی شود، اما با چالش‌های فنی مواجه است.' },
                { impact_innovation: 8, impact_justice: 3, impact_sustainability: 5, short: 'شرکت داخلی راهکار نوآورانه بهینه‌سازی انرژی', text: 'یک شرکت داخلی با استفاده از «داده‌های صنعتی ناشناس‌سازی شده» ، راه‌حل نوآورانه‌ای برای بهینه‌سازی مصرف انرژی در بازارگاه داده عرضه کرده است.' },
                { impact_innovation: 9, impact_justice: -7, impact_sustainability: -2, short: 'شرکت داخلی HCI چالش اخلاقی', text: 'یک شرکت با استفاده از داده‌های رابط مغز و کامپیوتر در بازارگاه، خدمت کنترل وسایل با ذهن را عرضه کرده، اما چالش‌های اخلاقی و حریم خصوصی جنجال‌ساز شده است.' },
                { impact_innovation: -3, impact_justice: -7, impact_sustainability: -2, short: 'سکوی داخلی تبعیض در پرداخت وام', text: 'یک سکوی بومی، به دلیل استفاده از داده‌های آموزشی تبعیض‌آمیز، در سیستم وام‌دهی خود، ناخواسته به گروه‌های خاصی از کاربران وام نداده و این امر منجر به اعتراض گسترده شده است. ' },
                { impact_innovation: 4, impact_justice: -6, impact_sustainability: -3, short: 'استفاده از داده‌های مردم بدون رضایت', text: 'یک شرکت هوش مصنوعی از داده‌های تولیدشده توسط کاربر (تصاویر، نظرات) در یک پلتفرم داخلی برای آموزش مدل‌های خود استفاده کرده و این موضوع بدون رضایت آگاهانه کاربران صورت گرفته است' },
                { impact_innovation: -5, impact_justice: -3, impact_sustainability: -4, short: 'جریمه سکو به دلیل افشای اطلاعات توسط کارمند', text: 'کارمند یک سکوی بزرگ داده‌های شخصی کاربران را افشا کرده، جریمه سنگین و بی‌اعتمادی عمومی به این سکو و موجودیت بازارگاه داده ضربه زده است.' },
                { impact_innovation: 5, impact_justice: 6, impact_sustainability: 8, short: 'شرکت زیرساخت با بلاکچین شفافیت  مالی بین بانکی', text: 'یک شرکت زیرساختی با فناوری بلاکچین، سیستم امن و شفافی برای تبادل داده‌های مالی در بازارگاه بین‌بانکی راه‌اندازی کرده که مورد استقبال قرار گرفته است.' },
                { impact_innovation: 3, impact_justice: 5, impact_sustainability: 2, short: 'یک NGO گزارش آلودگی و بی‌اعتمادی مردم', text: 'یک سازمان مردم‌نهاد با راه‌اندازی سامانه شفافیت داده‌های عمومی در بازارگاه، اطلاعات آلودگی هوا را منتشر کرده که با داده‌های دولتی در تضاد است.' },
                { impact_innovation: 4, impact_justice: -5, impact_sustainability: -3, short: 'یک خصولتی کار ناعادلانه ', text: 'یک نهاد خصولتی با دسترسی به داده‌های دولتی، پلتفرم غیررقابتی در بازارگاه راه‌اندازی کرده و بخش خصوصی را به حاشیه رانده است.' },
                { impact_innovation: 6, impact_justice: 5, impact_sustainability: 3, short: 'سواستفاده از قانونی که تازه تصویب شده', text: 'یک اپلیکیشن بومی با بهره‌گیری خلاقانه از قانون جدید بازارگاه داده، خدمتی نوآورانه ارائه کرده و رضایت عمومی را جلب کرده است.' },
                { impact_innovation: -4, impact_justice: -3, impact_sustainability: -3, short: 'بروکراسی مانع دسترسی به داده‌ها', text: 'یک سازمان دولتی به دلیل بوروکراسی، دسترسی پژوهشگران به پایگاه داده عمومی بازارگاه را مسدود کرده و انتقادات گسترده‌ای را برانگیخته است.' },
                { impact_innovation: -3, impact_justice: -4, impact_sustainability: -7, short: 'حمله سایبری گسترده به زیرساخت‌ها', text: 'یک حمله سایبری گسترده به برخ شرکت‌های مهم بخش خصوصی، زیرساخت‌های فناوری اطلاعات کشور را هدف قرار داده است' },
                { impact_innovation: 3, impact_justice: 0, impact_sustainability: 5, short: 'سخت‌گیری گوگل و مشکلات آن', text: 'گوگل به دلیل تحریم‌های سخت‌گیرانه داده‌ای، فعالیت‌هایش را در ایران متوقف کرده و شرکت‌های داخلی بازارگاه با چالش جایگزینی مواجه شده‌اند.' },
                { impact_innovation: -1, impact_justice: 7, impact_sustainability: 3, short: 'تقاضای شفافیت توسط مردم', text: 'فعالان مدنی با کمپین آگاهی‌بخشی، مردم را نسبت به حقوق داده‌ای در بازارگاه حساس کرده و تقاضای شفافیت از دولت و پلتفرم‌ها را افزایش داده‌اند.' },
                { impact_innovation: 7, impact_justice: 4, impact_sustainability: 2, short: 'استارتاپ خدمت جذاب ترافیکی', text: 'یک استارتاپ کوچک با استفاده از داده‌های آزاد و عمومی دولتی، یک خدمت ارزشمند برای تحلیل ترافیک شهری توسعه داده و مورد استقبال قرار گرفته است' },
                { impact_innovation: -4, impact_justice: -2, impact_sustainability: -5, short: 'فقدان استاندارد IoT', text: 'فقدان استانداردها در حوزه اینترنت اشیا (IoT) باعث شده است که داده‌های حسگرها از کارخانه‌های مختلف با یکدیگر سازگار نباشند و بهینه‌سازی صنعتی را دشوار کند' },
                { impact_innovation: 6, impact_justice: -3, impact_sustainability: 3, short: 'تحلیل روند مهاجرت نخبگان', text: 'یک شرکت پژوهشی با استفاده از داده‌های ناشناس‌سازی شده از شبکه‌های اجتماعی، یک مدل پیش‌بینی‌کننده برای تشخیص روند مهاجرت نخبگان ارائه داده که بازخوردهای مختلفی را در جامعه به دنبال داشته است.' },
            ],
            impact_cards: [
                { impact_innovation: -2, impact_justice: -5, impact_sustainability: -10, short: 'مقاومت بوروکراتیک شدید در دولت', text: 'مقاومت بوروکراتیک مانع اجرای کامل یکی از مصوبات شد و سرعت اجرای آن را به نصف کاهش داد.' },
                { impact_innovation: 5, impact_justice: -5, impact_sustainability: 3, short: 'کشف یک راهکار نوآورانه برای انطباق', text: 'یک شرکت داخلی، با استفاده از خلاقیت، راهی برای انطباق سریع و ارزان با قوانین جدید حریم خصوصی پیدا کرد و به نوآوری سرعت بخشید.' },
                { impact_innovation: -3, impact_justice: -5, impact_sustainability: -2, short: 'نقص فنی غیرمنتظره در زیرساخت‌ها', text: 'یک نقص فنی ناشناخته در یکی از زیرساخت‌های اصلی، باعث کاهش امنیت و تأخیر در تبادل داده‌ها شد.' },
                { impact_innovation: -6, impact_justice: 0, impact_sustainability: 2, short: 'افزایش شدید آگاهی عمومی', text: 'کمپین آگاهی‌بخشی نهادهای مدنی به صورت ویروسی گسترش یافت و مردم به شدت از حقوق داده‌ای خود آگاه شدند و درخواست‌های شفافیت افزایش یافت.' },
                { impact_innovation: -2, impact_justice: -5, impact_sustainability: -10, short: 'سوءاستفاده از یک بند قانونی', text: 'یک شرکت به صورت ناخواسته از یک بند قانونی برای جمع‌آوری داده‌های بیشتری از کاربران خود سوءاستفاده کرده.' },
                { impact_innovation: 5, impact_justice: -8, impact_sustainability: 3, short: 'همکاری موفق صنعت و  دانشگاه', text: 'یک پروژه مشترک بین یک شرکت و یک مؤسسه پژوهشی به یک مدل هوش مصنوعی بومی منجر شد که توانست یکی از چالش‌های اصلی کشور را حل کند.' },
                { impact_innovation: -3, impact_justice: -5, impact_sustainability: -2, short: 'کاهش اعتماد سرمایه‌گذاران', text: 'قوانین سخت‌گیرانه تصویب شده، باعث شده سرمایه‌گذاران داخلی و خارجی از ورود به بازار داده ایران منصرف شوند.' },
                { impact_innovation: 8, impact_justice: -4, impact_sustainability: 2, short: 'افزایش سرعت توسعه فناوری', text: 'یک پیشرفت فناورانه (مثلاً در زمینه رمزنگاری کوانتومی) سرعت توسعه نوآوری‌ها در بازارگاه داده را افزایش داد' },
                { impact_innovation: -2, impact_justice: -5, impact_sustainability: -4, short: 'فشار رسانه‌ای بین‌المللی', text: 'یک گزارش بین‌المللی، عملکرد کشور در حوزه حکمرانی داده را ناکارآمد و ناقض حریم خصوصی کاربران معرفی کرده و فشار بر نهادهای نظارتی را افزایش داد.' },
                { impact_innovation: 5, impact_justice: -8, impact_sustainability: 3, short: 'یکپارچه‌سازی داده‌های صنعتی', text: 'یک استارتاپ کوچک، یک پلتفرم برای استانداردسازی خودکار داده‌های صنعتی ارائه داده که به اشتراک‌گذاری داده‌ها میان کارخانه‌ها کمک کرد.' },
                { impact_innovation: -3, impact_justice: -5, impact_sustainability: -2, short: 'اثر جانبی بر داده‌های حساس', text: 'یک قانون جدید که برای داده‌های عمومی طراحی شده بود، به صورت ناخواسته به داده‌های حساس نیز سرایت کرد و به نقض حریم خصوصی منجر شد.' },
                { impact_innovation: -6, impact_justice: -4, impact_sustainability: 2, short: 'افزایش همکاری میان‌بخشی', text: 'تصمیمات گروهی در این دور، همکاری بین بخش خصوصی و دولت را افزایش داده و موجب راه‌اندازی پروژه‌های مشترک جدید شد.' },
                { impact_innovation: -2, impact_justice: -5, impact_sustainability: -10, short: 'پرونده حقوقی غیرمنتظره', text: 'یک پرونده حقوقی بر سر مالکیت داده‌های زیست‌سنجی مطرح شده و نهادهای قضایی را با چالش‌های پیچیده‌ای مواجه ساخته است.' },
                { impact_innovation: 5, impact_justice: -8, impact_sustainability: 3, short: 'توسعه مدل هوش مصنوعی عادلانه', text: ' یک شرکت هوش مصنوعی، با تمرکز بر داده‌های غیرتبعیض‌آمیز، یک مدل هوش مصنوعی عادلانه برای استخدام نیرو توسعه داده است. ' },
                { impact_innovation: -3, impact_justice: -5, impact_sustainability: -2, short: 'بی‌توجهی بخش خصوصی به قوانین', text: 'برخی شرکت‌ها، به دلیل عدم وجود جریمه‌های کافی یا ضعف نظارتی، تصمیمات و قوانین تصویب‌شده را نادیده گرفته‌اند.' },
                { impact_innovation: 5, impact_justice: -4, impact_sustainability: 2, short: 'یکپارچه‌سازی پلتفرم‌ها', text: 'دو پلتفرم بزرگ داخلی، با هدف ارائه خدمات یکپارچه، داده‌های خود را با یکدیگر به صورت امن به اشتراک گذاشتند.' },
                { impact_innovation: 5, impact_justice: -3, impact_sustainability: 5, short: 'کاهش مصرف انرژی با بهینه‌سازی', text: 'یک شرکت صنعتی با استفاده از داده‌های داخلی خود، راه‌حلی برای بهینه‌سازی مصرف انرژی پیدا کرد که به سود کل کشور بود.' },
                { impact_innovation: 5, impact_justice: -8, impact_sustainability: 3, short: 'کاهش اعتماد عمومی', text: 'یک گزارش مردمی فاش کرد که داده‌های کاربران بدون شفافیت و رضایت کافی استفاده شده است.' },
                { impact_innovation: -3, impact_justice: -5, impact_sustainability: -2, short: 'توسعه یک پروتکل امنیتی جدید', text: 'یک شرکت زیرساختی، با سرمایه‌گذاری داخلی، یک پروتکل امنیتی پیشرفته برای تبادل داده‌ها توسعه داده است.' },
                { impact_innovation: -6, impact_justice: -4, impact_sustainability: 2, short: 'نقش‌آفرینی در کنترل داده', text: 'کاربران با استفاده از ابزارهای جدید، به صورت فعالانه درخواست حذف داده‌های شخصی خود را مطرح کردند و پلتفرم‌ها را وادار به پاسخگویی کردند.' },
            ],
            society_events: [
                {
                    name: 'اعتصاب عمومی',
                    description: 'کارگران فناوری اعتصاب می‌کنند',
                    effect_json: JSON.stringify({
                        condition: 'if votes_against > 50%',
                        effect: 'block proposal approval'
                    })
                },
                {
                    name: 'تجمع مدنی',
                    description: 'فعالان محیط‌زیست خواستار سیاست‌های سبز هستند',
                    effect_json: JSON.stringify({
                        condition: 'if sustainability_score < 10',
                        effect: 'add +3 to sustainability for next round'
                    })
                }
            ]
        };

        // Insert groups
        for (const group of initialData.groups) {
            await this.run(
                'INSERT OR IGNORE INTO groups (name, coeff_innovation, coeff_justice, coeff_sustainability) VALUES (?, ?, ?, ?)',
                [group.name, group.coeff_innovation, group.coeff_justice, group.coeff_sustainability]
            );
        }

        // Insert subgroups
        for (const subgroup of initialData.subgroups) {
            await this.run(
                'INSERT OR IGNORE INTO subgroups (group_id, name, abstract_name, motivation, red_lines, tasks) VALUES (?, ?, ?, ?, ?, ?)',
                [subgroup.group_id, subgroup.name, subgroup.abstract_name, subgroup.motivation, subgroup.red_lines, subgroup.tasks]
            );
        }

        // Insert proposals
        for (const proposal of initialData.proposals) {
            await this.run(
                'INSERT OR IGNORE INTO proposals (text, short, score_innovation, score_justice, score_sustainability) VALUES (?, ?, ?, ?, ?)',
                [proposal.text || proposal.short, proposal.short, proposal.score_innovation, proposal.score_justice, proposal.score_sustainability]
            );
        }

        // Insert subgroup proposal satisfactions
        for (const satisfaction of initialData.subgroup_proposal_satisfactions) {
            await this.run(
                'INSERT OR IGNORE INTO subgroup_proposal_satisfactions (subgroup_id, proposal_id, score) VALUES (?, ?, ?)',
                [satisfaction.subgroup_id, satisfaction.proposal_id, satisfaction.score]
            );
        }

        // Insert event cards
        for (const eventCard of initialData.event_cards) {
            await this.run(
                'INSERT OR IGNORE INTO event_cards (text, short, impact_innovation, impact_justice, impact_sustainability) VALUES (?, ?, ?, ?, ?)',
                [eventCard.text, eventCard.short, eventCard.impact_innovation, eventCard.impact_justice, eventCard.impact_sustainability]
            );
        }

        // Insert impact cards
        for (const impactCard of initialData.impact_cards) {
            await this.run(
                'INSERT OR IGNORE INTO impact_cards (text, short, impact_innovation, impact_justice, impact_sustainability) VALUES (?, ?, ?, ?, ?)',
                [impactCard.text, impactCard.short, impactCard.impact_innovation, impactCard.impact_justice, impactCard.impact_sustainability]
            );
        }

        // Insert society events
        for (const societyEvent of initialData.society_events) {
            await this.run(
                'INSERT OR IGNORE INTO society_events (name, description, effect_json) VALUES (?, ?, ?)',
                [societyEvent.name, societyEvent.description, societyEvent.effect_json]
            );
        }

        console.log('Initial data seeded successfully');
    }

    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ id: this.lastID, changes: this.changes });
                }
            });
        });
    }

    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }


    close() {
        return new Promise((resolve) => {
            if (this.db) {
                this.db.close((err) => {
                    if (err) {
                        console.error('Error closing database:', err);
                    } else {
                        console.log('Database connection closed');
                    }
                    resolve();
                });
            } else {
                resolve();
            }
        });
    }
}

module.exports = new Database();
