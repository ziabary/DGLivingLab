# 🔄 REFACTORING NEEDED: Round & Step ID Structure

## Current Problem

The current structure uses a confusing mix of:
- `roundIndex`: 0 for welcome/intro, 1-3 for rounds
- `dbRoundId`: Database primary key for rounds table (increments for EVERY step)
- `round_number`: Stored in database, supposed to be logical round number
- Each step (Step1, Step2, Step3, Step4, Step5) creates a NEW row in `rounds` table with a new `id`

This makes:
- Debugging very difficult
- Data querying complex (e.g., Step4 needs to find Step3's `round_id` to get suggestions)
- Code hard to maintain

## Proposed Solution

Use TWO clear variables:

### 1. `roundId` (Logical Round Number)
Only increments on:
- Intro → Step1: `roundId` = 0 → 1
- Step5 → Step1: `roundId` = N → N+1
- Step5 → Final: `roundId` = N → N+1 (special final round)

### 2. `stepId` (Step within Round)
Resets on each new round:
- Welcome: `stepId` = 1
- Intro: `stepId` = 2
- Step1: `stepId` = 1
- Step2: `stepId` = 2
- Step3: `stepId` = 3
- Step4: `stepId` = 4
- Step5: `stepId` = 5
- Final: `stepId` = 1

## Example Flow

```
roundId=0, stepId=1 => Welcome
roundId=0, stepId=2 => Intro
roundId=1, stepId=1 => Step1 on round 1
roundId=1, stepId=2 => Step2 on round 1
roundId=1, stepId=3 => Step3 on round 1
roundId=1, stepId=4 => Step4 on round 1
roundId=1, stepId=5 => Step5 on round 1
roundId=2, stepId=1 => Step1 on round 2
roundId=2, stepId=2 => Step2 on round 2
...
roundId=4, stepId=3 => Step3 on round 4
roundId=4, stepId=5 => Step5 on round 4
roundId=5, stepId=1 => Final result
```

## Database Schema Changes

### Current `rounds` table:
```sql
CREATE TABLE rounds (
    id INTEGER PRIMARY KEY,
    step_name TEXT,
    round_number INTEGER,  -- confusing!
    ...
)
```

### Proposed `rounds` table:
```sql
CREATE TABLE rounds (
    id INTEGER PRIMARY KEY,
    round_id INTEGER NOT NULL,  -- logical round (0, 1, 2, 3, ...)
    step_id INTEGER NOT NULL,   -- step within round (1, 2, 3, 4, 5)
    step_name TEXT,
    ...
    UNIQUE(round_id, step_id)  -- one entry per (round, step) combination
)
```

## Benefits

1. **Clear debugging**: Logs show `roundId=1, stepId=3` instead of confusing `dbRoundId=6, roundIndex=1`
2. **Simple queries**: Get Step3 data for round 1: `WHERE round_id=1 AND step_id=3`
3. **Data relationships**: Step4 can easily find Step3: same `round_id`, `step_id=3`
4. **No confusion**: Everyone understands what round and step they're in

## Implementation Plan

1. Add `round_id` and `step_id` columns to `rounds` table
2. Update `app-state` table to store `(roundId, stepId)` instead of `(roundIndex, dbRoundId)`
3. Update all stage classes to use `(roundId, stepId)`
4. Update API endpoints to query by `(round_id, step_id)`
5. Update frontend to display `roundId` and `stepId` in UI/logs
6. Write migration script to convert existing data
7. Remove old `round_number` and `roundIndex` fields

## Temporary Workaround

Until refactoring is complete, we use "most recent step" queries:
- Step4 finds suggestions from most recent Step3 (by `created_at DESC`)
- This works but is fragile if steps are created out of order

## Priority

🔴 **HIGH** - This refactoring should be done ASAP to prevent future bugs and confusion.

