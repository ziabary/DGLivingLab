# News Sync Bug Fix: Wrong roundId for News Saving

## 🔍 Problem

News added in Step2 controller was not appearing in Step2 viewer.

### Root Cause

The `/api/step1-state/:roundId` endpoint was returning the **logical** `roundId` (e.g., `1`), but Step2 was using this value to save news to the database.

**Example:**
```
Database rounds table:
- id=1: roundId=0, stepId=1, stepName=welcome
- id=3: roundId=1, stepId=1, stepName=step1intro  ← Step1 for round 1
- id=4: roundId=1, stepId=2, stepName=step2internal

News table:
- round_id=1 ← Saved to Welcome round (WRONG!)
```

News should have been saved with `round_id=3` (Step1's database ID), but was saved with `round_id=1` (Welcome's database ID).

### Why This Happened

```javascript
// api/routes/step1-state.js - OLD CODE
res.json({
    data: {
        roundId: parseInt(roundId), // ❌ Returns logical roundId (1)
        ...
    }
});

// ui/js/stages/Step2Internal.js - OLD CODE
const step1RoundId = step1State.data.roundId; // Gets 1 (logical)
await this.app.newsModule.loadNewsFromAPI(step1RoundId); // ❌ Sets dbRoundId = 1

// News saved to round_id = 1 (Welcome) instead of 3 (Step1)
```

## ✅ Solution

### 1. Added `dbRoundId` to Step1 State API Response

**File:** `api/routes/step1-state.js`

```javascript
res.json({
    success: true,
    data: {
        roundId: parseInt(roundId), // Logical round ID (1, 2, 3...)
        dbRoundId: dbRoundId, // ✅ Database primary key (3, 7, 11...)
        eventCard: eventCard || null,
        reporters: reporters,
        publics: publics,
        story: story ? story.story_text : null
    }
});
```

### 2. Updated Step2 to Use `dbRoundId` for News

**File:** `ui/js/stages/Step2Internal.js`

```javascript
// Before
const step1RoundId = step1State.data.roundId; // ❌ Logical ID
await this.app.newsModule.loadNewsFromAPI(step1RoundId);

// After
const step1DbRoundId = step1State.data.dbRoundId; // ✅ Database ID
await this.app.newsModule.loadNewsFromAPI(step1DbRoundId);
```

### 3. Added Debug Logging

Added console logs in:
- `api/routes/viewer-state.js` - To trace news loading in Step2
- `api/models/News.js` - To see SQL queries and results

### 4. Cleaned Up Database

Deleted incorrect news entries:
```sql
DELETE FROM news WHERE round_id = 1;
```

## 🚀 Testing

1. **Refresh both controller and viewer pages**
2. **Make sure you're in Step2**
3. **Add news in the controller** (e.g., type "test news" and press Enter)
4. **Check the viewer** - News should now appear!

### Expected Console Logs

**Controller:**
```
✅ [DEBUG] Step1 dbRoundId (for news): 3
📰 [DEBUG] Loading news with step1DbRoundId: 3
```

**Backend:**
```
📰 [NEWS MODEL] getGroupedByReporterWithIds called with roundId: 3
📰 [NEWS MODEL] Query returned 1 rows: [...]
```

**Viewer:**
```
📺 [VIEWER-STATE] Step2 - Loading news with dataRoundId: 3
📺 [VIEWER-STATE] Step2 - News loaded: {reporters: [...], items: {...}}
```

## 📝 Files Changed

- `api/routes/step1-state.js` - Added `dbRoundId` to response
- `ui/js/stages/Step2Internal.js` - Use `dbRoundId` instead of `roundId` for news
- `api/routes/viewer-state.js` - Added debug logging
- `api/models/News.js` - Added debug logging

## 🎯 Key Takeaway

**Distinguish between:**
- **Logical `roundId`**: User-facing round number (0, 1, 2, 3, 4, 5)
- **Database `dbRoundId`**: Database primary key (`rounds.id`) used for queries

Always use `dbRoundId` for database operations (saving/loading news, participants, etc.).

---

**Date:** 2025-10-22  
**Issue:** News not syncing between controller and viewer in Step2  
**Status:** ✅ Fixed - News now uses correct database round ID

