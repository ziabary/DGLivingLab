const express = require('express');
const router = express.Router();
const Subgroup = require('../models/Subgroup');
const BaseModel = require('../models/BaseModel');
const baseModel = new BaseModel();

// GET /api/subgroups/groups - Get all groups
router.get('/groups', async (req, res) => {
    try {
        const groups = await baseModel.db.all('SELECT * FROM groups ORDER BY id');
        res.json({ success: true, data: groups });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/subgroups - Get all subgroups with hierarchy
router.get('/', async (req, res) => {
    try {
        const subgroups = await Subgroup.getAllSubgroupsWithHierarchy();
        res.json({ success: true, data: subgroups });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/subgroups/:id - Get specific subgroup with details
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const subgroup = await Subgroup.getSubgroupWithDetails(id);
        
        if (!subgroup) {
            return res.status(404).json({ success: false, error: 'Subgroup not found' });
        }

        res.json({ success: true, data: subgroup });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/subgroups - Create new subgroup
router.post('/', async (req, res) => {
    try {
        const { groupId, name, abstractName, description, motivation, redLines, tasks } = req.body;
        
        if (!groupId || !name || !abstractName) {
            return res.status(400).json({ 
                success: false, 
                error: 'Group ID, name, and abstract name are required' 
            });
        }

        const subgroupData = {
            name,
            abstract_name: abstractName,
            description,
            motivation,
            red_lines: redLines,
            tasks
        };

        const subgroup = await Subgroup.createSubgroup(groupId, subgroupData);
        res.status(201).json({ success: true, data: subgroup });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/subgroups/:id - Update subgroup
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, abstractName, description, motivation, redLines, tasks } = req.body;

        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (abstractName !== undefined) updateData.abstract_name = abstractName;
        if (description !== undefined) updateData.description = description;
        if (motivation !== undefined) updateData.motivation = motivation;
        if (redLines !== undefined) updateData.red_lines = redLines;
        if (tasks !== undefined) updateData.tasks = tasks;

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields to update' });
        }

        const subgroup = await Subgroup.update(id, updateData);
        res.json({ success: true, data: subgroup });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/subgroups/:id - Delete subgroup
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await Subgroup.delete(id);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/subgroups/group/:groupId - Get subgroups by group
router.get('/group/:groupId', async (req, res) => {
    try {
        const { groupId } = req.params;
        const subgroups = await Subgroup.getSubgroupsByGroup(groupId);
        res.json({ success: true, data: subgroups });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
