# Step3 News Sync Bug Fix

## 🔍 Problem

In Step3, the viewer was showing news from Step2, indicating that the controller was saving news to the wrong database round ID.

**Root Cause:** Same bug as Step2 - Step3 was using the **logical** `roundId` instead of the **database** `step1DbRoundId` for news operations.

---

## 🐛 The Bug

**File:** `ui/js/stages/Step3InterGroups.js`

**Before (Broken):**
```javascript
const step1State = await getStep1State(roundNumber);
const step1RoundId = step1State.data.roundId; // ❌ Gets logical roundId (1)
await this.app.newsModule.loadNewsFromAPI(step1RoundId); // ❌ Saves to wrong round
```

**Result:** News was being saved to `round_id=1` (Welcome stage) instead of `round_id=3` (Step1 stage where reporters are).

---

## ✅ The Fix

**After (Fixed):**
```javascript
// ✅ Use centrally managed step1DbRoundId
const step1DbRoundId = this.app?.step1DbRoundId;

if (!step1DbRoundId) {
    console.error('❌ step1DbRoundId not available from app');
    return;
}

// ✅ Load news using centrally managed database ID
await this.app.newsModule.loadNewsFromAPI(step1DbRoundId);
```

---

## 🔧 Changes Made

1. ✅ **Step3InterGroups.js** - Updated `loadReportersAndInitNews()` to use `this.app.step1DbRoundId`
2. ✅ **Database cleanup** - Removed incorrectly saved news entries with `round_id=1`
3. ✅ **Database cleanup** - Removed duplicate Step3 round entry

---

## 📊 Database State

**Before:**
```
rounds table:
id=1: round_id=0, step_id=1, step_name=welcome
id=3: round_id=1, step_id=1, step_name=step1intro  ← News should go here
id=5: round_id=1, step_id=3, step_name=step3intergroups
id=6: round_id=0, step_id=3, step_name=step3intergroups  ← Duplicate (BAD)

news table:
round_id=1  ← WRONG (Welcome stage)
round_id=3  ← CORRECT (Step1 stage)
round_id=3  ← CORRECT (Step1 stage)
```

**After:**
```
rounds table:
id=1: round_id=0, step_id=1, step_name=welcome
id=2: round_id=0, step_id=2, step_name=introduction
id=3: round_id=1, step_id=1, step_name=step1intro  ← News saved here ✅
id=4: round_id=1, step_id=2, step_name=step2internal
id=5: round_id=1, step_id=3, step_name=step3intergroups

news table:
round_id=3  ← CORRECT (Step1 stage)
round_id=3  ← CORRECT (Step1 stage)
```

---

## 🎯 Key Takeaway

**ALL steps (Step2, Step3, Step4, Step5) should use `this.app.step1DbRoundId` for news operations**, because:
- Reporters are saved in Step1
- All news for a round is stored with Step1's database ID
- This ensures consistency across all steps

---

## 🚀 Testing

1. **Refresh controller and viewer pages**
2. **Navigate through steps:** Step1 → Step2 → Step3
3. **Add news in Step2** - verify it appears in viewer
4. **Add news in Step3** - verify it appears in viewer (not Step2 news!)
5. **Check console logs:**
   ```
   🔍 [DEBUG] Step3 - app.step1DbRoundId: 3
   📰 [DEBUG] Step3 - Loading news from API with step1DbRoundId: 3
   ```

---

## 📝 Files Modified

- `ui/js/stages/Step3InterGroups.js` - Use centralized `step1DbRoundId` for news
- Database cleanup - Removed incorrect entries

---

**Date:** 2025-10-22  
**Issue:** Step3 viewer showing Step2 news (wrong database round ID)  
**Status:** ✅ Fixed - Step3 now uses centralized `step1DbRoundId` for news

