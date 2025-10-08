const express = require('express');
const router = express.Router();
const User = require('../models/User');

// GET /api/users - Get all users
router.get('/', async (req, res) => {
    try {
        const { withLabs = false } = req.query;
        
        let users;
        if (withLabs === 'true') {
            users = await User.getUsersWithLabParticipation();
        } else {
            users = await User.findAll({}, 'name ASC');
        }
        
        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/users/:id - Get specific user
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { withStats = false } = req.query;
        
        let user;
        if (withStats === 'true') {
            user = await User.getUserStats(id);
        } else {
            user = await User.findById(id);
        }
        
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        res.json({ success: true, data: user });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/users - Create new user
router.post('/', async (req, res) => {
    try {
        const { name, email } = req.body;
        
        if (!name) {
            return res.status(400).json({ success: false, error: 'Name is required' });
        }

        // Check if user with same name already exists
        const existingUser = await User.findByName(name);
        if (existingUser) {
            return res.status(409).json({ 
                success: false, 
                error: 'User with this name already exists' 
            });
        }

        // Check if user with same email already exists (if email provided)
        if (email) {
            const existingEmail = await User.findByEmail(email);
            if (existingEmail) {
                return res.status(409).json({ 
                    success: false, 
                    error: 'User with this email already exists' 
                });
            }
        }

        const user = await User.createUser(name, email);
        res.status(201).json({ success: true, data: user });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/users/:id - Update user
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email } = req.body;

        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (email !== undefined) updateData.email = email;

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields to update' });
        }

        // Check for duplicate names (if name is being updated)
        if (name) {
            const existingUser = await User.findByName(name);
            if (existingUser && existingUser.id != id) {
                return res.status(409).json({ 
                    success: false, 
                    error: 'User with this name already exists' 
                });
            }
        }

        // Check for duplicate emails (if email is being updated)
        if (email) {
            const existingEmail = await User.findByEmail(email);
            if (existingEmail && existingEmail.id != id) {
                return res.status(409).json({ 
                    success: false, 
                    error: 'User with this email already exists' 
                });
            }
        }

        const user = await User.update(id, updateData);
        res.json({ success: true, data: user });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/users/:id - Delete user
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await User.delete(id);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/users/search/:name - Search users by name
router.get('/search/:name', async (req, res) => {
    try {
        const { name } = req.params;
        const sql = 'SELECT * FROM users WHERE name LIKE ? ORDER BY name ASC';
        const users = await User.db.all(sql, [`%${name}%`]);
        
        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
