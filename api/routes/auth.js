const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// POST /api/auth/login - Login endpoint
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ 
                success: false, 
                error: 'Username and password are required' 
            });
        }
        
        // Check credentials against environment variables
        const validUsername = process.env.CONTROL_PANEL_USERNAME || 'admin';
        const validPassword = process.env.CONTROL_PANEL_PASSWORD || 'admin123';
        
        if (username !== validUsername || password !== validPassword) {
            return res.status(401).json({ 
                success: false, 
                error: 'Invalid username or password' 
            });
        }
        
        // Generate JWT token
        const token = jwt.sign(
            { username: username, role: 'control' },
            process.env.JWT_SECRET || 'default-secret-key',
            { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
        );
        
        // Set token in cookie
        res.cookie('authToken', token, {
            httpOnly: true,
            maxAge: 24 * 60 * 60 * 1000, // 24 hours
            sameSite: 'strict'
        });
        
        res.json({ 
            success: true, 
            data: { 
                token: token,
                username: username,
                message: 'Login successful' 
            } 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// POST /api/auth/logout - Logout endpoint
router.post('/logout', (req, res) => {
    try {
        // Clear auth cookie
        res.clearCookie('authToken');
        
        res.json({ 
            success: true, 
            data: { 
                message: 'Logout successful' 
            } 
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// GET /api/auth/verify - Verify token endpoint
router.get('/verify', (req, res) => {
    try {
        // Get token from cookie or header
        const token = req.cookies?.authToken || req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                error: 'No token provided' 
            });
        }
        
        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret-key');
        
        res.json({ 
            success: true, 
            data: { 
                valid: true,
                username: decoded.username 
            } 
        });
    } catch (error) {
        res.status(403).json({ 
            success: false, 
            error: 'Invalid or expired token' 
        });
    }
});

module.exports = router;

