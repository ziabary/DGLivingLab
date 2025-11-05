import { CONFIG, shouldUseMockAPI, getApiUrl, logApiCall } from './config.js';

const SUGGESTIONS_KEY = "dgll_suggestions";

// API Helper Functions
async function apiRequest(method, endpoint, data = null) {
    const url = getApiUrl(endpoint);
    logApiCall(method, url, data);
    
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
        }
    };
    
    if (data && (method === 'POST' || method === 'PUT')) {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(url, options);
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || `HTTP ${response.status}`);
        }
        
        return result;
    } catch (error) {
        console.error(`API Error (${method} ${endpoint}):`, error);
        return { success: false, error: error.message };
    }
}

// Application State Management using rounds table
export async function getApplicationState() {
    if (shouldUseMockAPI()) {
        // Mock implementation - return null for now
        return { success: true, data: null };
    }
    
    return await apiRequest('GET', CONFIG.API.ENDPOINTS.STATE);
}

export async function saveApplicationState(stateData) {
    if (shouldUseMockAPI()) {
        // Mock implementation - store in localStorage
        try {
            localStorage.setItem(CONFIG.APP.STATE_KEY, JSON.stringify(stateData));
            return { success: true };
        } catch (e) {
            return { success: false, error: String(e) };
        }
    }
    
    // Convert frontend state to rounds table format
    const currentStep = stateData.stageClass ? stateData.stageClass.toLowerCase().replace('stage', '') : 'welcome';
    
    // Determine if this is a round-based step or a stage
    const isRoundStep = ['step1', 'step2', 'step3', 'step4', 'step5', 'step1intro', 'step2internal', 'step3intergroups', 'step4voting', 'step5result'].includes(currentStep);
    
    const roundsStateData = {
        currentStep: currentStep,
        durationMinutes: (stateData.stageOptions?.durationMinutes || 1800) / 60, // Convert seconds to minutes
        status: stateData.isTimerRunning ? 'active' : (stateData.isTimerPaused ? 'paused' : 'pending'),
        startedAt: stateData.timerEndEpochMs ? new Date(stateData.timerEndEpochMs - (stateData.timeRemaining || 0) * 1000).toISOString() : null,
        pausedAt: stateData.isTimerPaused ? new Date().toISOString() : null,
        actualDurationSeconds: stateData.timeRemaining || stateData.stageOptions?.durationMinutes || 0
    };
    
    return await apiRequest('POST', CONFIG.API.ENDPOINTS.STATE, { stateData: roundsStateData });
}

export async function updateApplicationState(stateData) {
    if (shouldUseMockAPI()) {
        // Mock implementation - store in localStorage
        try {
            localStorage.setItem(CONFIG.APP.STATE_KEY, JSON.stringify(stateData));
            return { success: true };
        } catch (e) {
            return { success: false, error: String(e) };
        }
    }
    
    // Convert frontend state to rounds table format
    const currentStep = stateData.stageClass ? stateData.stageClass.toLowerCase().replace('stage', '') : 'welcome';
    
    // Determine if this is a round-based step or a stage
    const isRoundStep = ['step1', 'step2', 'step3', 'step4', 'step5', 'step1intro', 'step2internal', 'step3intergroups', 'step4voting', 'step5result'].includes(currentStep);
    
    const roundsStateData = {
        currentStep: currentStep,
        durationMinutes: (stateData.stageOptions?.durationMinutes || 1800) / 60, // Convert seconds to minutes
        status: stateData.isTimerRunning ? 'active' : (stateData.isTimerPaused ? 'paused' : 'pending'),
        startedAt: stateData.timerEndEpochMs ? new Date(stateData.timerEndEpochMs - (stateData.timeRemaining || 0) * 1000).toISOString() : null,
        pausedAt: stateData.isTimerPaused ? new Date().toISOString() : null,
        actualDurationSeconds: stateData.timeRemaining || stateData.stageOptions?.durationMinutes || 0
    };
    
    // Update existing round (don't create new labs automatically)
    console.log("updateApplicationState: Calling PUT to update existing round...");
    console.log("roundsStateData:", roundsStateData);
    return await apiRequest('PUT', CONFIG.API.ENDPOINTS.STATE, { stateData: roundsStateData });
}

export async function clearApplicationState() {
    if (shouldUseMockAPI()) {
        // Mock implementation - clear localStorage
        try {
            localStorage.removeItem(CONFIG.APP.STATE_KEY);
            return { success: true };
        } catch (e) {
            return { success: false, error: String(e) };
        }
    }
    
    return await apiRequest('DELETE', CONFIG.API.ENDPOINTS.STATE);
}

// Event Cards API
export async function getEventCards() {
    if (shouldUseMockAPI()) {
        // Mock implementation - return mock event cards
        const mockEvents = [];
        for (let i = 1; i <= 20; i++) {
            mockEvents.push({
                id: i,
                text: `متن کامل واقعه ${i} - توضیحات و جزئیات این واقعه...`,
                short: `خلاصه واقعه ${i}`,
                justice: (i % 5) + 1,
                innovation: (i % 7) + 1,
                sustainability: (i % 3) + 1
            });
        }
        return { success: true, data: mockEvents };
    }
    
    return await apiRequest('GET', '/api/cards/events');
}

// Save event card for a round
export async function saveEventCard(roundId, eventCardId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true };
    }
    
    try {
        const response = await fetch(`/api/rounds/${roundId}/draw-event-card`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ eventCardId })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error saving event card:', error);
        return { success: false, error: error.message };
    }
}

// Get all impact cards
// Get Step1Intro live state (event card + participants) by round number
export async function getStep1State(roundNumber) {
    if (shouldUseMockAPI()) {
        return {
            success: true,
            data: {
                eventCard: null,
                reporters: [],
                publics: []
            }
        };
    }
    
    return await apiRequest('GET', `/api/step1-state/${roundNumber}`);
}

// Get Step2Internal live state (story + event card) by round number
export async function getStep2State(roundNumber) {
    if (shouldUseMockAPI()) {
        return {
            success: true,
            data: {
                eventCard: null,
                story: null
            }
        };
    }
    
    return await apiRequest('GET', `/api/step2-state/${roundNumber}`);
}

export async function getImpactCards() {
    if (shouldUseMockAPI()) {
        // Mock implementation - return mock impact cards
        const mockImpacts = [];
        for (let i = 1; i <= 20; i++) {
            mockImpacts.push({
                id: i,
                text: `متن کامل کارت اثرگذاری ${i} - توضیحات و جزئیات این کارت...`,
                short: `خلاصه کارت اثرگذاری ${i}`,
                impact_justice: (i % 5) - 2,
                impact_innovation: (i % 7) - 3,
                impact_sustainability: (i % 3) - 1
            });
        }
        return { success: true, data: mockImpacts };
    }
    
    return await apiRequest('GET', '/api/cards/impacts');
}

// Save impact card for a round
export async function saveImpactCard(roundId, impactCardId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true };
    }
    
    try {
        const response = await fetch(`/api/rounds/${roundId}/draw-impact-card`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ impactCardId })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error saving impact card:', error);
        return { success: false, error: error.message };
    }
}

// Get all cards (event, impact, society) for a round
export async function getRoundCards(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, cards: [] };
    }
    
    try {
        const response = await fetch(`/api/rounds/${roundId}/cards`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching round cards:', error);
        return { success: false, error: error.message };
    }
}

// Story Generation API with streaming support
export async function generateStory({
    roundNumber,
    stage,
    eventCardId,
    impactCardId,
    approvedProposals,
    previousStories,
    reporters,
    publics,
    roundId
}, onChunk = null) {
    if (shouldUseMockAPI()) {
        // Mock implementation - return mock story based on stage
        let mockStory = '';
        if (stage === 'step2intro') {
            mockStory = `داستانک دور ${roundNumber} بر اساس واقعه ${eventCardId}\nخبرنگاران: ${reporters?.join('، ') || 'نام‌های خبرنگاران'}\nنمایندگان: ${publics?.join('، ') || 'نام‌های نمایندگان'}`;
        } else if (stage === 'step5result') {
            mockStory = `تحلیل نتایج دور ${roundNumber}\nکارت واقعه: ${eventCardId}\n${impactCardId ? `کارت اثرگذاری: ${impactCardId}` : ''}\n${approvedProposals ? `پیشنهادهای مصوب: ${approvedProposals}` : ''}`;
        } else if (stage === 'finalresult') {
            mockStory = `نتیجه نهایی بازی - دور ${roundNumber}\n${eventCardId ? `کارت واقعه نهایی: ${eventCardId}` : ''}\n${impactCardId ? `کارت اثرگذاری نهایی: ${impactCardId}` : ''}\n${approvedProposals ? `پیشنهادهای نهایی: ${approvedProposals}` : ''}`;
        }
        
        // Simulate streaming for mock
        if (onChunk) {
            const words = mockStory.split(' ');
            let currentStory = '';
            for (let i = 0; i < words.length; i++) {
                currentStory += words[i] + ' ';
                onChunk(currentStory);
                await new Promise(resolve => setTimeout(resolve, 100)); // Simulate streaming delay
            }
        }
        
        return { success: true, data: mockStory };
    }
    
    // Call the streaming API endpoint
    try {
        const response = await fetch('/api/stories/generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                roundNumber,
                stage,
                eventCardId,
                impactCardId,
                approvedProposals,
                previousStories,
                reporters,
                publics,
                roundId
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        console.log('🔍 [DEBUG] Response status:', response.status);
        console.log('🔍 [DEBUG] Response headers:', response.headers);
        
        // Read the streaming response as plain text (backend already parsed SSE)
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let story = '';
        
        console.log('🔍 [DEBUG] Starting to read stream...');
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) {
                console.log('✅ [DEBUG] Stream reading completed');
                break;
            }
            
            const chunk = decoder.decode(value, { stream: true });
            console.log('📦 [DEBUG] Raw chunk received:', chunk);
            
            if (chunk.trim()) {
                story += chunk;
                console.log('📝 [DEBUG] Story so far:', story.substring(0, 100) + '...');
                
                // Call the onChunk callback if provided
                if (onChunk) {
                    console.log('📤 [DEBUG] Calling onChunk with story length:', story.length);
                    onChunk(story);
                }
            }
        }
        
        return { success: true, data: story };
    } catch (error) {
        console.error('Story generation error:', error);
        return { success: false, error: error.message };
    }
}

// Suggestions Management
export async function setSuggestions(suggestions, roundId = null) {
  if (shouldUseMockAPI()) {
    try {
      const payload = Array.isArray(suggestions) ? suggestions : [];
      localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(payload));
      return { success: true };
    } catch (e) {
      return { success: false, error: String(e) };
    }
  }
  
  // Save to database
  try {
    const proposalIds = suggestions.map(s => s.id || s);
    const response = await fetch('/api/suggestions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ roundId, proposalIds })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error saving suggestions:', error);
    return { success: false, error: error.message };
  }
}

export async function getSuggestions(roundId = null) {
  if (shouldUseMockAPI()) {
    try {
      const raw = localStorage.getItem(SUGGESTIONS_KEY);
      const data = raw ? JSON.parse(raw) : [];
      return { success: true, suggestions: data };
    } catch (e) {
      return { success: false, error: String(e), suggestions: [] };
    }
  }
  
  // Get from database
  if (!roundId) {
    console.warn('No roundId provided for getSuggestions');
    return { success: false, error: 'Round ID is required', suggestions: [] };
  }
  
  try {
    const response = await fetch(`/api/suggestions/${roundId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    
    // Transform to match expected format
    if (result.success && result.suggestions) {
      const formatted = result.suggestions.map(s => ({
        id: s.proposal_id,
        text: s.text || `پیشنهاد شماره ${s.proposal_id}`, // متن کامل
        short: s.short || s.text || `پیشنهاد شماره ${s.proposal_id}`, // خلاصه
        description: s.short || s.text || `پیشنهاد شماره ${s.proposal_id}`, // برای سازگاری با کد قدیمی
        score_innovation: s.score_innovation || 0,
        score_justice: s.score_justice || 0,
        score_sustainability: s.score_sustainability || 0
      }));
      return { success: true, suggestions: formatted };
    }
    
    return result;
  } catch (error) {
    console.error('Error getting suggestions:', error);
    return { success: false, error: error.message, suggestions: [] };
  }
}

// News API functions
export async function getNews(roundId) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            news: [
                { name: 'خبرنگار ۱', items: ['هنوز خبری گزارش نکرده است'] },
                { name: 'خبرنگار ۲', items: ['هنوز خبری گزارش نکرده است'] },
                { name: 'خبرنگار ۳', items: ['هنوز خبری گزارش نکرده است'] }
            ]
        };
    }
    
    try {
        const response = await fetch(`/api/news/${roundId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching news:', error);
        return { success: false, error: error.message };
    }
}

export async function addNews(roundId, reporterName, content) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, news: { id: Date.now(), roundId, reporterName, content } };
    }
    
    try {
        const response = await fetch('/api/news', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ roundId, reporterName, content })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error adding news:', error);
        return { success: false, error: error.message };
    }
}

export async function updateNews(newsId, content) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, message: 'News updated' };
    }
    
    try {
        const response = await fetch(`/api/news/item/${newsId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ content })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error updating news:', error);
        return { success: false, error: error.message };
    }
}

export async function deleteNews(newsId) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, message: 'News deleted' };
    }
    
    try {
        const response = await fetch(`/api/news/item/${newsId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error deleting news:', error);
        return { success: false, error: error.message };
    }
}

// Participants API functions
export async function addParticipants(roundId, reporters, publics) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, participants: [...reporters.map(name => ({ name, role: 'reporter' })), ...publics.map(name => ({ name, role: 'public' }))] };
    }
    
    try {
        const response = await fetch('/api/participants', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ roundId, reporters, publics })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error adding participants:', error);
        return { success: false, error: error.message };
    }
}

export async function getParticipants(roundId) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            participants: [
                { name: 'خبرنگار ۱', role: 'reporter' },
                { name: 'خبرنگار ۲', role: 'reporter' },
                { name: 'خبرنگار ۳', role: 'reporter' },
                { name: 'نماینده ۱', role: 'public' },
                { name: 'نماینده ۲', role: 'public' },
                { name: 'نماینده ۳', role: 'public' }
            ]
        };
    }
    
    try {
        const response = await fetch(`/api/participants/${roundId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching participants:', error);
        return { success: false, error: error.message };
    }
}

export async function getGroupedParticipants(roundId) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            data: {
                reporters: ['خبرنگار ۱', 'خبرنگار ۲', 'خبرنگار ۳'],
                publics: ['نماینده ۱', 'نماینده ۲', 'نماینده ۳']
            }
        };
    }
    
    try {
        const response = await fetch(`/api/participants/${roundId}/grouped`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching grouped participants:', error);
        return { success: false, error: error.message };
    }
}

export async function getReporters(roundId) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            reporters: ['خبرنگار ۱', 'خبرنگار ۲', 'خبرنگار ۳']
        };
    }
    
    try {
        const response = await fetch(`/api/participants/${roundId}/reporters`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching reporters:', error);
        return { success: false, error: error.message };
    }
}

// Player Profiles API functions
export async function savePlayerProfiles(roundId, players) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, players: players };
    }
    
    try {
        const response = await fetch('/api/players', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ roundId, players })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error saving player profiles:', error);
        return { success: false, error: error.message };
    }
}

export async function getPlayerProfiles(roundId) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            players: []
        };
    }
    
    try {
        const response = await fetch(`/api/players/${roundId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching player profiles:', error);
        return { success: false, error: error.message };
    }
}

export async function searchPlayerNames(query) {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            names: []
        };
    }
    
    try {
        const response = await fetch(`/api/players/names/search?q=${encodeURIComponent(query)}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error searching player names:', error);
        return { success: false, error: error.message };
    }
}

export async function getAllSubgroups() {
    if (shouldUseMockAPI()) {
        // Mock implementation
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            data: [
                { id: 1, name: 'تقنینی', group_name: 'حاکمیت' },
                { id: 2, name: 'اجرایی', group_name: 'حاکمیت' },
                { id: 3, name: 'قضایی', group_name: 'حاکمیت' }
            ]
        };
    }
    
    try {
        const response = await fetch('/api/subgroups', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching subgroups:', error);
        return { success: false, error: error.message };
    }
}

// Advisor API functions
export async function getAdvisors(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            advisors: []
        };
    }
    
    try {
        const response = await fetch(`/api/advisors/${roundId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching advisors:', error);
        return { success: false, error: error.message };
    }
}

export async function getGroupedAdvisors(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            data: {}
        };
    }
    
    try {
        const response = await fetch(`/api/advisors/${roundId}/grouped`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching grouped advisors:', error);
        return { success: false, error: error.message };
    }
}

export async function addAdvisor(roundId, name, groupId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, advisor: { id: Date.now(), roundId, name, groupId } };
    }
    
    try {
        const response = await fetch('/api/advisors', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ roundId, name, groupId })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error adding advisor:', error);
        return { success: false, error: error.message };
    }
}

export async function deleteAdvisor(advisorId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, message: 'Advisor deleted' };
    }
    
    try {
        const response = await fetch(`/api/advisors/${advisorId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error deleting advisor:', error);
        return { success: false, error: error.message };
    }
}

// Get all groups
export async function getAllGroups() {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return {
            success: true,
            data: [
                { id: 1, name: 'حاکمیت' },
                { id: 2, name: 'بخش خصوصی' },
                { id: 3, name: 'جامعه پژوهشی و فعالین اجتماعی' }
            ]
        };
    }
    
    try {
        const response = await fetch('/api/subgroups/groups', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching groups:', error);
        return { success: false, error: error.message };
    }
}

// Voting API functions
export async function saveVotingResults(roundId, votingData) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true };
    }
    
    try {
        const response = await fetch('/api/votes/round/' + roundId, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ votes: votingData })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error saving voting results:', error);
        return { success: false, error: error.message };
    }
}

export async function getVotingResults(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, results: [] };
    }
    
    try {
        const response = await fetch(`/api/votes/round/${roundId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching voting results:', error);
        return { success: false, error: error.message };
    }
}

export async function getApprovedProposals(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, proposals: [] };
    }
    
    try {
        const response = await fetch(`/api/votes/round/${roundId}/approved`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching approved proposals:', error);
        return { success: false, error: error.message };
    }
}

// Get player scores for final result
export async function getPlayerScores(labId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, players: [] };
    }
    
    return await apiRequest('GET', `/api/scores/players/${labId}`);
}

// Get group scores for all rounds
export async function getGroupScores(labId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, rounds: [] };
    }
    
    return await apiRequest('GET', `/api/scores/groups/${labId}`);
}

// Save final scores for a round
export async function saveRoundScores(roundId, scores) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true };
    }
    
    return await apiRequest('POST', `/api/scores/round/${roundId}`, { scores });
}

// Get round scores (group and/or player) for a specific round
export async function getRoundScores(roundId, type = 'both') {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, data: { groupScores: [], playerScores: [] } };
    }
    try {
        const response = await fetch(`/api/rounds/${roundId}/scores?type=${encodeURIComponent(type)}`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching round scores:', error);
        return { success: false, error: error.message };
    }
}

// Mock API for scoring data (deprecated - kept for backward compatibility)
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

// Save event action for a round (civil protest, strike, support rally)
export async function saveEventAction(roundId, actionData) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        console.log('📝 [MOCK] Saving event action:', { roundId, actionData });
        return { success: true, data: actionData };
    }
    
    return await apiRequest('POST', `/api/event-actions/${roundId}`, actionData);
}

// Get event actions for a round
export async function getEventActions(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, data: [] };
    }
    
    return await apiRequest('GET', `/api/event-actions/${roundId}`);
}

// Save a generated story
export async function saveStory(roundId, stage, storyText) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        console.log('📝 [MOCK] Saving story:', { roundId, stage, storyText: storyText.substring(0, 100) + '...' });
        return { success: true };
    }
    
    return await apiRequest('POST', '/api/stories/save', { roundId, stage, storyText });
}

// Get previous round stories for the same lab
export async function getPreviousStories(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, data: [] };
    }
    
    return await apiRequest('GET', `/api/stories/previous/${roundId}`);
}

// Get previous round approved proposals for the same lab
export async function getPreviousApprovedProposals(labId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, data: [] };
    }
    
    try {
        const response = await fetch(`/api/rounds/lab/${labId}/approved-proposals`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching previous approved proposals:', error);
        return { success: false, error: error.message };
    }
}

// ==================== Card Holders API ====================

// Get all card holders for a round
export async function getCardHolders(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, cardHolders: [] };
    }
    
    return await apiRequest('GET', `/api/card-holders/${roundId}`);
}

// Get card holders by type (vote or story_compliance)
export async function getCardHoldersByType(roundId, cardType) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, cardHolders: [] };
    }
    
    return await apiRequest('GET', `/api/card-holders/${roundId}/${cardType}`);
}

// Save card holders for a round
export async function saveCardHolders(roundId, cardHolders) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        console.log('📝 [MOCK] Saving card holders:', { roundId, count: cardHolders.length });
        return { success: true, message: `Saved ${cardHolders.length} card holders` };
    }
    
    return await apiRequest('POST', `/api/card-holders/${roundId}`, { cardHolders });
}

// Delete all card holders for a round
export async function deleteCardHolders(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, deleted: 0 };
    }
    
    return await apiRequest('DELETE', `/api/card-holders/${roundId}`);
}

// Get summary of card holders for a round
export async function getCardHoldersSummary(roundId) {
    if (shouldUseMockAPI()) {
        await new Promise(resolve => setTimeout(resolve, 200));
        return { success: true, summary: { vote: 0, story_compliance: 0, total: 0 } };
    }
    
    return await apiRequest('GET', `/api/card-holders/${roundId}/summary`);
}
