const express = require('express');
const router = express.Router();
const Subgroup = require('../models/Subgroup');

// GET /api/roles - Get all roles with hierarchy
router.get('/', async (req, res) => {
    try {
        const roles = await Role.getAllRolesWithHierarchy();
        res.json({ success: true, data: roles });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/roles/:id - Get specific role with details
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const role = await Role.getRoleWithDetails(id);
        
        if (!role) {
            return res.status(404).json({ success: false, error: 'Role not found' });
        }

        res.json({ success: true, data: role });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/roles - Create new role
router.post('/', async (req, res) => {
    try {
        const { subgroupId, name, description, motivation, redLines, tasks } = req.body;
        
        if (!subgroupId || !name) {
            return res.status(400).json({ 
                success: false, 
                error: 'Subgroup ID and name are required' 
            });
        }

        const roleData = {
            name,
            description,
            motivation,
            red_lines: redLines,
            tasks
        };

        const role = await Role.createRole(subgroupId, roleData);
        res.status(201).json({ success: true, data: role });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/roles/:id - Update role
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, motivation, redLines, tasks } = req.body;

        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (description !== undefined) updateData.description = description;
        if (motivation !== undefined) updateData.motivation = motivation;
        if (redLines !== undefined) updateData.red_lines = redLines;
        if (tasks !== undefined) updateData.tasks = tasks;

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields to update' });
        }

        const role = await Role.update(id, updateData);
        res.json({ success: true, data: role });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/roles/:id - Delete role
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await Role.delete(id);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/roles/group/:groupId - Get roles by group
router.get('/group/:groupId', async (req, res) => {
    try {
        const { groupId } = req.params;
        const roles = await Role.getRolesByGroup(groupId);
        res.json({ success: true, data: roles });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/roles/subgroup/:subgroupId - Get roles by subgroup
router.get('/subgroup/:subgroupId', async (req, res) => {
    try {
        const { subgroupId } = req.params;
        const roles = await Role.getRolesBySubgroup(subgroupId);
        res.json({ success: true, data: roles });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
