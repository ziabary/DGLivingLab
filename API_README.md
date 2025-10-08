# DG-LivingLab API Documentation

## Overview

The DG-LivingLab API provides a comprehensive backend system for managing Living Lab sessions for data governance. It supports multi-round workflows, role-based participant management, proposal voting, and automated scoring calculations.

## Features

- **Lab Session Management**: Create, manage, and track Living Lab sessions
- **Multi-Step Workflow**: Support for complete lab workflow including welcome, intro, 3 rounds, voting, results, and final steps
- **Step Timing & State Management**: Track step timing with start, pause, resume, and completion timestamps
- **Subgroup-Based Assignments**: Assign participants to specific subgroups within groups
- **Proposal Voting System**: Cast votes on proposals with aggregation and approval logic
- **Event & Impact Cards**: Random card drawing system for dynamic gameplay
- **Society Events**: Special events with flexible JSON-based effects
- **Automated Scoring**: Calculate group and individual satisfaction scores
- **Penalty System**: Track and apply penalties for unethical actions
- **Page Refresh Recovery**: Maintain step state across page refreshes and browser sessions

## Database Schema

### Core Tables

1. **groups** - Main stakeholder groups (حاکمیت, بخش خصوصی, جامعه پژوهشی)
2. **subgroups** - Subdivisions within groups (e.g., تقنینی, اجرایی) with motivations and constraints
3. **proposals** - Predefined proposals with base scores
4. **users** - Lab participants
5. **labs** - Lab sessions
6. **rounds** - Individual steps within labs (includes rounds, voting, results, etc.)
7. **assignments** - Subgroup assignments per round

### Voting & Scoring Tables

9. **round_voting_results** - Aggregated voting results (OK/absent/No counts)
10. **penalties** - Deductions for unethical actions
11. **round_group_scores** - Computed group scores
12. **round_player_satisfactions** - Individual satisfaction scores

### Card System Tables

13. **event_cards** - Event cards with impacts
14. **impact_cards** - Impact cards for unexpected effects
15. **society_events** - Special society events with JSON effects
16. **round_events** - Drawn event cards per round
17. **round_impact_cards** - Drawn impact cards per round
18. **round_society_events** - Activated society events

## API Endpoints

### Labs Management
```
GET    /api/labs                    - Get all active labs
POST   /api/labs                    - Create new lab
GET    /api/labs/:id                - Get lab details
PUT    /api/labs/:id                - Update lab
DELETE /api/labs/:id                - Delete lab
POST   /api/labs/:id/participants   - Add participant
DELETE /api/labs/:id/participants/:userId - Remove participant
GET    /api/labs/:id/participants   - Get lab participants
POST   /api/labs/:id/workflow       - Create complete lab workflow
POST   /api/labs/:id/rounds         - Create new round
GET    /api/labs/:id/rounds         - Get lab rounds
POST   /api/labs/:id/complete       - Complete lab
POST   /api/labs/:id/cancel         - Cancel lab
```

### Steps/Rounds Management
```
GET    /api/rounds/:id                    - Get step details
PUT    /api/rounds/:id/status             - Update step status
POST   /api/rounds/:id/start              - Start step
POST   /api/rounds/:id/pause              - Pause step
POST   /api/rounds/:id/resume             - Resume step
POST   /api/rounds/:id/complete           - Complete step
GET    /api/rounds/:id/assignments        - Get assignments
POST   /api/rounds/:id/assignments        - Assign role
GET    /api/rounds/:id/available-roles    - Get available roles
POST   /api/rounds/:id/draw-event-card    - Draw event card
POST   /api/rounds/:id/draw-impact-card   - Draw impact card
POST   /api/rounds/:id/activate-society-event - Activate society event
GET    /api/rounds/:id/cards              - Get step cards
GET    /api/rounds/:id/proposals          - Get proposals
GET    /api/rounds/:id/voting-results     - Get voting results
GET    /api/rounds/:id/approved-proposals - Get approved proposals
GET    /api/rounds/:id/scores             - Get scores
POST   /api/rounds/:id/calculate-scores   - Calculate scores
GET    /api/rounds/lab/:labId/steps       - Get all steps for lab
GET    /api/rounds/lab/:labId/current-step - Get current active step
GET    /api/rounds/lab/:labId/step/:stepName - Get step by name
GET    /api/rounds/lab/:labId/step-order/:stepOrder - Get step by order
GET    /api/rounds/lab/:labId/step-status - Get step status
```

### Voting System (Simplified - Aggregate Only)
```
POST   /api/votes                         - Record voting results for a proposal
GET    /api/votes/round/:roundId          - Get all voting results for a round
GET    /api/votes/round/:roundId/proposal/:proposalId - Get voting result for a specific proposal
PUT    /api/votes/round/:roundId/proposal/:proposalId - Update voting results for a proposal
GET    /api/votes/round/:roundId/approved - Get approved proposals
GET    /api/votes/round/:roundId/summary  - Get voting summary
DELETE /api/votes/round/:roundId          - Clear all voting results for a round
```

### Users Management
```
GET    /api/users                    - Get all users
POST   /api/users                    - Create user
GET    /api/users/:id                - Get user details
PUT    /api/users/:id                - Update user
DELETE /api/users/:id                - Delete user
GET    /api/users/search/:name       - Search users
```

### Proposals Management
```
GET    /api/proposals                     - Get all proposals
POST   /api/proposals                     - Create proposal
GET    /api/proposals/:id                 - Get proposal
PUT    /api/proposals/:id                 - Update proposal
DELETE /api/proposals/:id                 - Delete proposal
GET    /api/proposals/:id/role-satisfactions - Get role satisfactions
POST   /api/proposals/:id/role-satisfactions - Set role satisfaction
```

### Cards System
```
GET    /api/cards/events                  - Get event cards
POST   /api/cards/events                  - Create event card
GET    /api/cards/events/random/:roundId  - Get random event card
GET    /api/cards/impacts                 - Get impact cards
POST   /api/cards/impacts                 - Create impact card
GET    /api/cards/impacts/random/:roundId - Get random impact card
GET    /api/cards/society-events          - Get society events
POST   /api/cards/society-events          - Create society event
GET    /api/cards/society-events/random   - Get random society event
GET    /api/cards/round/:roundId          - Get round cards
GET    /api/cards/all                     - Get all cards
```

### Roles Management
```
GET    /api/roles                    - Get all roles
POST   /api/roles                    - Create role
GET    /api/roles/:id                - Get role details
PUT    /api/roles/:id                - Update role
DELETE /api/roles/:id                - Delete role
GET    /api/roles/group/:groupId     - Get roles by group
GET    /api/roles/subgroup/:subgroupId - Get roles by subgroup
```

## Usage Examples

### Creating a Lab Session

1. **Create Users**:
```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": "احمد تقنینی", "email": "ahmad@example.com"}'
```

2. **Create Lab**:
```bash
curl -X POST http://localhost:3000/api/labs \
  -H "Content-Type: application/json" \
  -d '{"name": "آزمایشگاه تنظیم‌گری داده‌ها - دور اول"}'
```

3. **Add Participants**:
```bash
curl -X POST http://localhost:3000/api/labs/1/participants \
  -H "Content-Type: application/json" \
  -d '{"userId": 1}'
```

4. **Create Complete Lab Workflow**:
```bash
curl -X POST http://localhost:3000/api/labs/1/workflow \
  -H "Content-Type: application/json"
```

4. **Create Individual Round** (alternative):
```bash
curl -X POST http://localhost:3000/api/labs/1/rounds \
  -H "Content-Type: application/json" \
  -d '{"roundNumber": 1, "durationMinutes": 15}'
```

5. **Assign Roles**:
```bash
curl -X POST http://localhost:3000/api/rounds/1/assignments \
  -H "Content-Type: application/json" \
  -d '{"userId": 1, "roleId": 1}'
```

### Voting Process (Simplified)

1. **Record Voting Results**:
```bash
curl -X POST http://localhost:3000/api/votes \
  -H "Content-Type: application/json" \
  -d '{"roundId": 1, "proposalId": 1, "votesFor": 15, "votesAgainst": 3, "votesAbstain": 2, "totalVoters": 20}'
```

2. **Get Voting Results**:
```bash
curl http://localhost:3000/api/votes/round/1
```

3. **Get Approved Proposals**:
```bash
curl http://localhost:3000/api/votes/round/1/approved
```

4. **Update Voting Results**:
```bash
curl -X PUT http://localhost:3000/api/votes/round/1/proposal/1 \
  -H "Content-Type: application/json" \
  -d '{"votesFor": 16, "votesAgainst": 3, "votesAbstain": 1, "totalVoters": 20}'
```

### Step Management

1. **Get Current Step**:
```bash
curl http://localhost:3000/api/rounds/lab/1/current-step
```

2. **Start Step**:
```bash
curl -X POST http://localhost:3000/api/rounds/1/start
```

3. **Pause Step**:
```bash
curl -X POST http://localhost:3000/api/rounds/1/pause
```

4. **Resume Step**:
```bash
curl -X POST http://localhost:3000/api/rounds/1/resume
```

5. **Complete Step**:
```bash
curl -X POST http://localhost:3000/api/rounds/1/complete
```

6. **Get Step by Name**:
```bash
curl http://localhost:3000/api/rounds/lab/1/step/welcome
```

7. **Get Step Status**:
```bash
curl "http://localhost:3000/api/rounds/lab/1/step-status?stepName=step1"
```

### Scoring System

1. **Calculate Scores**:
```bash
curl -X POST http://localhost:3000/api/rounds/1/calculate-scores
```

2. **Get Group Scores**:
```bash
curl http://localhost:3000/api/rounds/1/scores?type=group
```

3. **Get Player Satisfactions**:
```bash
curl http://localhost:3000/api/rounds/1/scores?type=player
```

## Database Setup

The API automatically creates the SQLite database and all required tables on first run. Initial data includes:

- **Groups**: حاکمیت, بخش خصوصی, جامعه پژوهشی و فعالین اجتماعی
- **Subgroups**: All predefined subgroups for each group
- **Sample Data**: Basic structure for testing

## Error Handling

The API includes comprehensive error handling:

- **400 Bad Request**: Invalid input data
- **404 Not Found**: Resource not found
- **409 Conflict**: Duplicate entries
- **500 Internal Server Error**: Server-side errors

All errors return JSON format:
```json
{
  "success": false,
  "error": "Error message",
  "stack": "Stack trace (development only)"
}
```

## Security Features

- **Helmet.js**: Security headers
- **CORS**: Configurable cross-origin requests
- **Rate Limiting**: 1000 requests per 15 minutes per IP
- **Input Validation**: Request data validation
- **SQL Injection Protection**: Parameterized queries

## Development

### Running the Server

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Or start production server
npm start
```

### Testing

```bash
# Run API tests
node test-api.js
```

### Database Location

The SQLite database is stored at: `./data/living_lab.db`

## Integration with Frontend

The API is designed to work seamlessly with the existing Persian frontend application. The frontend can now:

1. **Replace localStorage**: Use API endpoints instead of local storage
2. **Real-time Updates**: Sync data across multiple clients
3. **Persistent Data**: Data survives browser refreshes
4. **Multi-user Support**: Support concurrent users
5. **Advanced Features**: Leverage scoring, voting, and card systems

## Next Steps

1. **Frontend Integration**: Update the UI to use API endpoints
2. **Real-time Features**: Add WebSocket support for live updates
3. **Authentication**: Implement user authentication system
4. **Data Export**: Add export functionality for lab results
5. **Advanced Analytics**: Enhanced reporting and analytics
