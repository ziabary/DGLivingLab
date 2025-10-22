# Centralized Database Round ID Management

## 🎯 Problem

Previously, each frontend stage was responsible for figuring out which database round ID (`dbRoundId`) to use for different purposes:
- Step2 would call `/api/step1-state/:roundId` to get Step1's dbRoundId for news
- Step3 would do the same
- Step4 would need to figure out Step3's dbRoundId for suggestions
- This was error-prone and violated the "single source of truth" principle

## ✅ Solution: Backend Central Management

The backend now calculates and provides **ALL** the database round IDs that a stage might need:

```javascript
{
  roundId: 1,           // Logical round (0, 1, 2, 3, 4, 5)
  stepId: 2,            // Current step (1-5)
  dbRoundId: 4,         // Current step's database primary key
  step1DbRoundId: 3,    // Step1's database ID for this round (for participants, news, event cards)
  step3DbRoundId: 6,    // Step3's database ID for this round (for suggestions) - null if not reached yet
  labId: 1
}
```

---

## 📊 Architecture Flow

```
┌─────────────────────────────────────────────┐
│        BACKEND (Single Source of Truth)      │
│                                               │
│  /api/state (Controller)                     │
│  /api/viewer-state (Viewer)                  │
│                                               │
│  ✅ Calculates on EVERY request:             │
│     • roundId (logical)                       │
│     • stepId                                  │
│     • dbRoundId (current step)                │
│     • step1DbRoundId (for data queries)       │
│     • step3DbRoundId (for suggestions)        │
└─────────────┬───────────────────────────────┘
              │
              │ Returns all values in response
              ▼
┌─────────────────────────────────────────────┐
│           FRONTEND (Pure Consumer)           │
│                                               │
│  ✅ Controller/Viewer receives:              │
│     this.roundId = response.roundId           │
│     this.stepId = response.stepId             │
│     this.dbRoundId = response.dbRoundId       │
│     this.step1DbRoundId = response.step1DbRoundId │
│     this.step3DbRoundId = response.step3DbRoundId │
│                                               │
│  ✅ Stages just USE these values:            │
│     • Step1: uses this.app.dbRoundId          │
│     • Step2: uses this.app.step1DbRoundId     │
│     • Step3: uses this.app.step1DbRoundId     │
│     • Step4: uses this.app.step3DbRoundId     │
│     • Step5: uses this.app.step1DbRoundId     │
│                                               │
│  ❌ NO manual lookups                         │
│  ❌ NO calling /api/step1-state               │
│  ❌ NO dbRoundId calculations                 │
└───────────────────────────────────────────────┘
```

---

## 🔧 Implementation Details

### Backend: `/api/routes/state.js` (Controller)

```javascript
// GET /api/state
router.get('/', async (req, res) => {
    const currentRound = await database.get(`
        SELECT * FROM rounds 
        WHERE status IN ('active', 'paused', 'pending')
        ORDER BY created_at DESC LIMIT 1
    `);
    
    // ✅ CENTRAL DB ROUND ID MANAGEMENT
    const roundId = currentRound.round_id;
    const stepId = currentRound.step_id;
    const dbRoundId = currentRound.id;
    
    let step1DbRoundId = null;
    let step3DbRoundId = null;
    
    // Calculate Step1's dbRoundId
    if (stepId === 1) {
        step1DbRoundId = dbRoundId;
    } else if (roundId > 0) {
        const step1Round = await database.get(`
            SELECT id FROM rounds
            WHERE round_id = ? AND step_id = 1
            ORDER BY created_at DESC LIMIT 1
        `, [roundId]);
        step1DbRoundId = step1Round ? step1Round.id : null;
    }
    
    // Calculate Step3's dbRoundId (if we're at or past Step3)
    if (stepId >= 3 && roundId > 0) {
        const step3Round = await database.get(`
            SELECT id FROM rounds
            WHERE round_id = ? AND step_id = 3
            ORDER BY created_at DESC LIMIT 1
        `, [roundId]);
        step3DbRoundId = step3Round ? step3Round.id : null;
    }
    
    // Return ALL values
    res.json({
        success: true,
        data: {
            roundId,
            stepId,
            dbRoundId,
            step1DbRoundId,  // ✅
            step3DbRoundId,  // ✅
            labId,
            ...
        }
    });
});

// PUT /api/state - Same logic
```

### Backend: `/api/routes/viewer-state.js` (Viewer)

```javascript
// GET /api/viewer-state
router.get('/', async (req, res) => {
    // ... fetch current round ...
    
    // ✅ CENTRAL DB ROUND ID MANAGEMENT
    let step1DbRoundId = null;
    let step3DbRoundId = null;
    
    if (stepId === 1) {
        step1DbRoundId = dbRoundId;
    } else if (roundId > 0) {
        step1DbRoundId = await findDataRoundIdNew(roundId);
    }
    
    if (stepId >= 3 && roundId > 0) {
        step3DbRoundId = await findStep3RoundId(roundId);
    }
    
    // Use these centralized values for loading data
    const response = {
        success: true,
        data: {
            roundId,
            stepId,
            dbRoundId,
            step1DbRoundId,  // ✅
            step3DbRoundId,  // ✅
            ...
        }
    };
    
    // Load stage data using centralized values
    if (currentStep === 'step2internal') {
        const step2Data = await loadStep2Data(roundId, step1DbRoundId);  // ✅
        response.data.news = await loadNewsData(step1DbRoundId);         // ✅
    }
    
    if (currentStep === 'step4voting') {
        const step4Data = await loadStep4Data(roundId, step3DbRoundId, dbRoundId);  // ✅
    }
    
    res.json(response);
});
```

### Frontend: `control-app.js` & `app.js`

```javascript
class ControlPanelApp {
    constructor() {
        // ✅ Centrally managed state from backend
        this.roundId = 0;
        this.stepId = 1;
        this.dbRoundId = null;          // Current step's database ID
        this.step1DbRoundId = null;     // Step1's database ID
        this.step3DbRoundId = null;     // Step3's database ID
        this.labId = null;
    }
    
    async persistState() {
        const result = await updateApplicationState(currentState);
        if (result.data) {
            // ✅ Update ALL values from server response
            this.roundId = result.data.roundId;
            this.stepId = result.data.stepId;
            this.dbRoundId = result.data.id;
            this.step1DbRoundId = result.data.step1DbRoundId;  // ✅
            this.step3DbRoundId = result.data.step3DbRoundId;  // ✅
            this.labId = result.data.labId;
        }
    }
}
```

### Frontend Stages: Using Centralized Values

**Step2Internal.js:**
```javascript
async loadReportersAndInitNews(readOnly = false) {
    // ✅ Use centrally managed step1DbRoundId
    const step1DbRoundId = this.app.step1DbRoundId;
    
    if (!step1DbRoundId) {
        console.error('❌ step1DbRoundId not available from app');
        return;
    }
    
    // ✅ Use it directly for news
    await this.app.newsModule.loadNewsFromAPI(step1DbRoundId);
    
    // ❌ NO manual API calls to /api/step1-state
    // ❌ NO manual calculations
}
```

---

## 📋 Usage Guide for Stages

### Which `dbRoundId` to Use?

| Stage | For Participants/Reporters | For News | For Event Cards | For Suggestions | For Votes |
|-------|---------------------------|----------|-----------------|-----------------|-----------|
| Step1 | `this.app.dbRoundId` | `this.app.dbRoundId` | `this.app.dbRoundId` | - | - |
| Step2 | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | - | - |
| Step3 | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | `this.app.dbRoundId` | - |
| Step4 | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | `this.app.step3DbRoundId` | `this.app.dbRoundId` |
| Step5 | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | `this.app.step1DbRoundId` | `this.app.step3DbRoundId` | `this.app.dbRoundId` |

### Rule of Thumb:
- **Setup data** (participants, reporters, event cards, news): Use `step1DbRoundId`
- **Suggestions**: Use `step3DbRoundId`
- **Current step data** (votes, current round scores): Use `dbRoundId`

---

## ✨ Benefits

1. ✅ **Single Source of Truth** - Backend is the ONLY place that calculates dbRoundIds
2. ✅ **No Manual Lookups** - Stages don't need to call `/api/step1-state` or similar
3. ✅ **Consistency** - All parts of the app use the same values
4. ✅ **Simplicity** - Stages just use `this.app.step1DbRoundId` directly
5. ✅ **Centralized Logic** - All dbRoundId calculation in one place (backend)
6. ✅ **Easier Debugging** - Clear logs showing all dbRoundIds from backend

---

## 🚀 Migration Checklist

If you're updating a stage to use centralized dbRoundIds:

- [ ] Remove any calls to `/api/step1-state/:roundId`
- [ ] Replace `const step1DbRoundId = ...` with `this.app.step1DbRoundId`
- [ ] Replace `const step3DbRoundId = ...` with `this.app.step3DbRoundId`
- [ ] Verify news uses `this.app.step1DbRoundId`
- [ ] Verify suggestions use `this.app.step3DbRoundId`
- [ ] Add null checks: `if (!this.app.step1DbRoundId) return;`
- [ ] Test in both controller and viewer modes

---

## 📝 Files Modified

**Backend:**
- `api/routes/state.js` - Added step1DbRoundId, step3DbRoundId to GET/POST/PUT responses
- `api/routes/viewer-state.js` - Added centralized dbRoundId calculation and usage

**Frontend:**
- `ui/js/control-app.js` - Added step1DbRoundId, step3DbRoundId properties
- `ui/js/app.js` - Added step1DbRoundId, step3DbRoundId properties
- `ui/js/stages/Step2Internal.js` - Use centralized step1DbRoundId

**To Update:**
- `ui/js/stages/Step3InterGroups.js` - Should use centralized step1DbRoundId
- `ui/js/stages/Step4Voting.js` - Should use centralized step3DbRoundId
- `ui/js/stages/Step5Result.js` - Should use centralized step1DbRoundId

---

**Date:** 2025-10-22  
**Issue:** dbRoundId management was scattered across stages  
**Status:** ✅ Centralized - Backend is now the single authority for all dbRoundId values

