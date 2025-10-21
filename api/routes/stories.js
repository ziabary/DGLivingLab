const express = require('express');
const router = express.Router();
const axios = require('axios');
const Story = require('../models/Story');
const Card = require('../models/Card');

// POST /api/stories/generate - Generate story using Grok API
router.post('/generate', async (req, res) => {
    console.log('🔍 [DEBUG] Stories API called with body:', JSON.stringify(req.body, null, 2));
    
    try {
        let { 
            roundNumber, 
            stage, 
            eventCardId,
            eventCardText, 
            impactCardId,
            impactCardText, 
            prevApprovedProposals, 
            newlyApprovedProposals, 
            previousStories,
            scoreTableJson,
            roundWinner,
            civilSocietyEvents,
            reporters, 
            publics, 
            roundId 
        } = req.body;
        
        // Fetch event card text from database if eventCardId is provided but not eventCardText
        if (eventCardId && !eventCardText) {
            try {
                const eventCard = await Card.getEventCardById(eventCardId);
                if (eventCard) {
                    eventCardText = eventCard.text;
                    console.log('✅ [DEBUG] Fetched event card text from database:', eventCardText);
                } else {
                    console.warn('⚠️ [DEBUG] Event card not found:', eventCardId);
                }
            } catch (error) {
                console.error('❌ [DEBUG] Error fetching event card:', error);
            }
        }
        
        // Fetch impact card text from database if impactCardId is provided but not impactCardText
        if (impactCardId && !impactCardText) {
            try {
                const impactCard = await Card.getImpactCardById(impactCardId);
                if (impactCard) {
                    impactCardText = impactCard.text;
                    console.log('✅ [DEBUG] Fetched impact card text from database:', impactCardText);
                } else {
                    console.warn('⚠️ [DEBUG] Impact card not found:', impactCardId);
                }
            } catch (error) {
                console.error('❌ [DEBUG] Error fetching impact card:', error);
            }
        }
        
        console.log('🔍 [DEBUG] Extracted parameters:', {
            roundNumber,
            stage,
            eventCardText,
            impactCardText,
            prevApprovedProposals,
            newlyApprovedProposals,
            previousStories,
            scoreTableJson,
            roundWinner,
            civilSocietyEvents,
            reporters,
            publics,
            roundId
        });
        
        if (!roundNumber || !stage || !roundId) {
            console.log('❌ [DEBUG] Missing required fields:', { roundNumber, stage, roundId });
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: roundNumber, stage, roundId' 
            });
        }
        
        console.log('✅ [DEBUG] Required fields validation passed');

        // Prepare the prompt based on stage and round
        let prompt = '';
        
        console.log('🔍 [DEBUG] Preparing prompt for stage:', stage);
        
        if (stage === 'step2intro') {
            // Story generation for step2intro
            prompt = `You are Houshrun, an AI storyteller specialized in creating narrative stories for a living lab simulation game about data governance in a data marketplace. The game involves rounds where participants play roles in governance, private sector, and civil society, dealing with data innovation, privacy, and security. Stories are told from the perspective of "حمید", a 32-year-old teacher who uses apps like "هوش‌راه" (for navigation) and "یادبگیر" (for teaching), reflecting on how previous game decisions affect his daily life in a digital world.

Create a short story (300 - 400 words) without any title. The story should:
- The first character of the story should be حمید introduce him if round number is 1 (in Persian we don't like self introduce we like introducing by an anonymous story teller for example "حمید یک دبیر است که از هوش راه و یادبگیر استفاده می کند") but start with a time jump if the round number is greater than 1 (e.g., "شش ماه از ... گذشته است" or "یک سال از ... گذشته است") summarizing how previous rounds' approved proposals (مصوبات) have positively and negatively impacted حمید's life, apps, privacy concerns, and society.
- don't use any known city name or place name or organization name or company name or product name or service name or anything that is known to the public use anonymous words instead.
- For rounds 2 and beyond, explicitly reference the previous round's story to ensure the new story builds on it without repeating the same events or tone, introducing fresh developments or consequences.
- Incorporate the new event card as a recent news or incident that creates tension, excitement, or ethical dilemmas related to data (e.g., cyber attack, innovation in neural data).
- End with حمید's internal reflection on the balance between innovation, privacy, and security, leaving him uncertain or hopeful.
- Use simple and informal Persian language, simple and engaging narrative style, with everyday examples tied to the game's themes.
- Maintain consistency with previous stories: حمید is optimistic but cautious, focused on kids' education and personal privacy.

Input details:
- Round number: ${roundNumber}
- Previous approved proposals: ${prevApprovedProposals}
- Previous round's story (for rounds 2+): ${previousStories}
- Current round approved proposals: ${newlyApprovedProposals}
- Current round event card: ${eventCardText}

Output only the story in Persian, without any additional explanations.`;

        } else if (stage === 'step5result') {
            // Analysis for step5result
            prompt = `You are Houshrun, an AI analyst and storyteller for a living lab simulation game on data governance. After each round, create a short analytical story (400-600 words) without any title. The story analyzes the round's outcomes from حمید's perspective, reflecting on how the approved proposals, impact cards, and civil society events (like strikes, protests, or marches) affect society, balancing innovation, justice, and sustainability.

Structure:
**تحلیل نتایج**: A factual analysis in bullet points (in Persian):
   - Summarize current round approved proposals and their scores on innovation, justice, sustainability.
   - Explain how event cards and civil society events(if any) (e.g., اعتصاب adding votes, تجمع مدنی overriding a proposal) altered outcomes.
   - Note which group won the round and why (e.g., due to unexpected creativity from private sector or by natual scoring).
   - Highlight overall societal impact (e.g., "جامعه به خواسته‌های خود رسیده اما بخش خصوصی راضی نیست").
2. **قصه نتیجه‌گیری دور**: A narrative continuation from حمید's view (300-400 words):
   - the first character of the story should be حمید.
   - Describe how the round's decisions change حمید's daily life (e.g., new apps, privacy issues, or disruptions).
   - For rounds 2 and beyond, use the previous round's story to ensure the narrative progresses without repeating events, showing new developments or consequences.
   - Incorporate civil society events as public reactions (e.g., a strike causing delays in services).
   - End with حمید's reflection on the round's lessons, tying back to the game's hidden goal of understanding conflicts.
Use Persian language. Keep analytical yet engaging, consistent with حمید's character: a teacher concerned with ethics and education.

Input details:
- Round number: ${roundNumber}
- Approved proposals: ${newlyApprovedProposals}
- Previous approved proposals: ${prevApprovedProposals}
- Previous round's story (for rounds 2+): ${previousStories}
- Impact card: ${impactCardText}
- Civil society events: ${civilSocietyEvents}
- Score table: ${scoreTableJson}
- Round winner: ${roundWinner}

Output in Persian: First the bullet-point analysis, then the narrative story.`;

        } else if (stage === 'finalresult') {
            // Final narrative for finalresult
            prompt = `You are Houshrun, an AI storyteller concluding a living lab simulation game on data governance. Create a final story (500-700 words) without any title. The story wraps up the entire game from حمید's perspective, reflecting on all rounds, final scores, and the hidden educational goal.

Structure:
- Start with حمید looking at the final scoreboard, realizing no simple decisions exist.
- Summarize key events from all rounds: How proposals evolved, unexpected cards turned tides, and civil society influenced outcomes, referencing stories from all previous rounds [لیست داستان‌های دورهای قبلی] to ensure continuity and avoid repetition.
- Highlight the final round's surprise (e.g., private sector winning due to innovation despite low scores).
- Announce the overall winner group with a narrow margin, emphasizing balanced scores across innovation, justice, and sustainability.
- Narrative reflection: حمید gains deeper understanding of data governance complexities, feeling empowered to participate in real-world digital shaping.
- End optimistically: Data marketplace as a dynamic orchestra needing flexible solutions, with حمید leaving with new insights.

Use Persian language, engaging narrative style. Tie back to حمید's life: apps, teaching, privacy fears turned into informed hope.

Input details:
- Total rounds: ${roundNumber}
- All approved proposals across rounds: ${{...prevApprovedProposals, ...newlyApprovedProposals}}
- Stories of previous rounds: ${previousStories}
- Final scores: ${scoreTableJson}

Output only the story in Persian, without additional text.`;
        }
        
        console.log('🔍 [DEBUG] Generated prompt length:', prompt.length);
        console.log('🔍 [DEBUG] API_KEY exists:', !!process.env.API_KEY);
        console.log('🔍 [DEBUG] API_KEY length:', process.env.API_KEY ? process.env.API_KEY.length : 0);

        // Check if API_KEY is available
        if (!process.env.API_KEY) {
            console.error('❌ [DEBUG] API_KEY environment variable is not set!');
            console.log('🔧 [DEBUG] Returning mock response for development...');
            
            // Return a mock story for development
            const mockStory = `این داستان یک نمونه برای تست است. در حالت توسعه، API_KEY تنظیم نشده است.

برای استفاده از API واقعی، لطفاً متغیر محیطی API_KEY را تنظیم کنید.

Round: ${roundNumber}
Stage: ${stage}
Event Card: ${eventCardText || 'N/A'}
Impact Card: ${impactCardText || 'N/A'}

این یک پاسخ آزمایشی است.`;

            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.send(mockStory);
        }

        // Call Grok API
        console.log('🚀 [DEBUG] Making API call to Grok...');
        const response = await axios({
            method: 'POST',
            url: 'https://api.avalai.ir/v1/chat/completions',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${process.env.API_KEY}`,
            },
            data: {
                model: 'grok-3-beta',
                messages: [
                    {
                        role: 'system',
                        content: 'You are Houshrun, an AI storyteller specialized in creating narrative stories for a living lab simulation game about data governance in a data marketplace. The game involves rounds where participants play roles in governance, private sector, and civil society, dealing with data innovation, privacy, and security. Stories are told from the perspective of "حمید", a 32-year-old teacher who uses apps like "Hosh-Rah" (for navigation) and "Yadbegir" (for teaching), reflecting on how previous game decisions affect his daily life in a digital world.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                stream: true,
            },
            responseType: 'stream',
        });
        
        console.log('✅ [DEBUG] API call successful, status:', response.status);
        console.log('🔍 [DEBUG] Response headers:', response.headers);

        // Set up streaming response
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Transfer-Encoding', 'chunked');

        // Process the stream and extract content from SSE chunks
        let buffer = '';
        
        response.data.on('data', (chunk) => {
            buffer += chunk.toString();
            
            // Split by newlines to get individual SSE events
            const lines = buffer.split('\n');
            buffer = lines.pop(); // Keep the last incomplete line in buffer
            
            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const jsonStr = line.slice(6); // Remove 'data: ' prefix
                        if (jsonStr.trim() === '[DONE]') {
                            console.log('✅ [DEBUG] Stream completed');
                            return;
                        }
                        
                        const data = JSON.parse(jsonStr);
                        console.log('🔍 [DEBUG] Parsed chunk:', data);
                        
                        // Extract content from the chunk
                        if (data.choices && data.choices[0] && data.choices[0].delta && data.choices[0].delta.content) {
                            const content = data.choices[0].delta.content;
                            console.log('📝 [DEBUG] Content chunk:', content);
                            res.write(content);
                        }
                    } catch (parseError) {
                        console.error('❌ [DEBUG] JSON parse error:', parseError, 'Line:', line);
                    }
                }
            }
        });

        response.data.on('end', () => {
            console.log('✅ [DEBUG] Stream ended');
            res.end();
        });

        response.data.on('error', (error) => {
            console.error('❌ [DEBUG] Streaming error:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Error generating story' 
            });
        });

    } catch (error) {
        console.error('❌ [DEBUG] Story generation error:', error);
        console.error('❌ [DEBUG] Error details:', {
            message: error.message,
            code: error.code,
            status: error.response?.status,
            statusText: error.response?.statusText,
            data: error.response?.data
        });
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// POST /api/stories/save - Save a generated story
router.post('/save', async (req, res) => {
    try {
        const { roundId, stage, storyText } = req.body;
        
        if (!roundId || !stage || !storyText) {
            return res.status(400).json({ 
                success: false, 
                error: 'roundId, stage, and storyText are required' 
            });
        }
        
        const result = await Story.saveStory(roundId, stage, storyText);
        res.json({ success: true, data: result });
    } catch (error) {
        console.error('Error saving story:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/stories/round/:roundId/:stage - Get a specific story
router.get('/round/:roundId/:stage', async (req, res) => {
    try {
        const { roundId, stage } = req.params;
        const story = await Story.getStory(roundId, stage);
        
        if (!story) {
            return res.status(404).json({ success: false, error: 'Story not found' });
        }
        
        res.json({ success: true, data: story });
    } catch (error) {
        console.error('Error getting story:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/stories/lab/:labId - Get all stories for a lab
router.get('/lab/:labId', async (req, res) => {
    try {
        const { labId } = req.params;
        const stories = await Story.getStoriesByLab(labId);
        res.json({ success: true, data: stories });
    } catch (error) {
        console.error('Error getting stories:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/stories/previous/:roundId - Get previous round stories
router.get('/previous/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        const stories = await Story.getPreviousStories(roundId);
        res.json({ success: true, data: stories });
    } catch (error) {
        console.error('Error getting previous stories:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
