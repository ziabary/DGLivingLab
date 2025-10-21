const express = require('express');
const router = express.Router();
const News = require('../models/News');

const newsModel = new News();

// GET /api/news/:roundId - Get news for a specific round
router.get('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;
        
        console.log('🔍 [DEBUG] Fetching news for round:', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        const newsGrouped = await newsModel.getGroupedByReporter(roundId);
        
        // Convert to array format expected by frontend
        const newsArray = Object.keys(newsGrouped).map(reporterName => ({
            name: reporterName,
            items: newsGrouped[reporterName]
        }));

        console.log('✅ [DEBUG] News fetched successfully:', newsArray);

        res.json({
            success: true,
            news: newsArray
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching news:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// GET /api/news - Get news for current round (from query param)
router.get('/', async (req, res) => {
    try {
        const { roundId } = req.query;
        
        console.log('🔍 [DEBUG] Fetching news for round (query):', roundId);
        
        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required as query parameter'
            });
        }

        const newsGrouped = await newsModel.getGroupedByReporter(roundId);
        
        // Convert to array format expected by frontend
        const newsArray = Object.keys(newsGrouped).map(reporterName => ({
            name: reporterName,
            items: newsGrouped[reporterName]
        }));

        console.log('✅ [DEBUG] News fetched successfully:', newsArray);

        res.json({
            success: true,
            news: newsArray
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error fetching news:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// POST /api/news - Add news item
router.post('/', async (req, res) => {
    try {
        const { roundId, reporterName, content } = req.body;

        console.log('🔍 [DEBUG] Adding news:', { roundId, reporterName, content });

        if (!roundId || !reporterName || !content) {
            return res.status(400).json({
                success: false,
                error: 'roundId, reporterName, and content are required'
            });
        }

        const news = await newsModel.addNews(roundId, reporterName, content);

        console.log('✅ [DEBUG] News added successfully:', news);

        res.json({
            success: true,
            news: news
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error adding news:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// DELETE /api/news/:roundId - Delete all news for a round
router.delete('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;

        console.log('🔍 [DEBUG] Deleting news for round:', roundId);

        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        await newsModel.deleteByRoundId(roundId);

        console.log('✅ [DEBUG] News deleted successfully');

        res.json({
            success: true,
            message: 'News deleted successfully'
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error deleting news:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;

