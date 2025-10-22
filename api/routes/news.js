const express = require('express');
const router = express.Router();
const News = require('../models/News');

const newsModel = new News();

// GET /api/news/:roundId - Get news for a specific round (with IDs for edit/delete)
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

        const newsGrouped = await newsModel.getGroupedByReporterWithIds(roundId);
        
        // Convert to array format expected by frontend
        const newsArray = Object.keys(newsGrouped).map(reporterName => ({
            name: reporterName,
            items: newsGrouped[reporterName] // Now includes {id, content} objects
        }));

        console.log('✅ [DEBUG] News fetched successfully:', newsArray.length, 'reporters');
        if (newsArray.length > 0 && newsArray[0].items.length > 0) {
            console.log('✅ [DEBUG] First reporter:', newsArray[0].name);
            console.log('✅ [DEBUG] First item format:', newsArray[0].items[0]);
        }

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

// PUT /api/news/item/:id - Update a specific news item
router.put('/item/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { content } = req.body;

        console.log('🔍 [DEBUG] Updating news item:', id, 'with content:', content);

        if (!id || !content) {
            return res.status(400).json({
                success: false,
                error: 'News ID and content are required'
            });
        }

        await newsModel.updateNews(id, content);

        console.log('✅ [DEBUG] News item updated successfully');

        res.json({
            success: true,
            message: 'News updated successfully'
        });
    } catch (error) {
        console.error('❌ [DEBUG] Error updating news:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// DELETE /api/news/item/:id - Delete a specific news item
router.delete('/item/:id', async (req, res) => {
    try {
        const { id } = req.params;

        console.log('🔍 [DEBUG] Deleting news item:', id);

        if (!id) {
            return res.status(400).json({
                success: false,
                error: 'News ID is required'
            });
        }

        await newsModel.deleteNews(id);

        console.log('✅ [DEBUG] News item deleted successfully');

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

// DELETE /api/news/:roundId - Delete all news for a round
router.delete('/:roundId', async (req, res) => {
    try {
        const { roundId } = req.params;

        console.log('🔍 [DEBUG] Deleting all news for round:', roundId);

        if (!roundId) {
            return res.status(400).json({
                success: false,
                error: 'Round ID is required'
            });
        }

        await newsModel.deleteByRoundId(roundId);

        console.log('✅ [DEBUG] All news deleted successfully');

        res.json({
            success: true,
            message: 'All news deleted successfully'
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

