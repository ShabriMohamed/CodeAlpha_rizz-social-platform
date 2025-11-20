const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

class AuthController {
    static async register(req, res) {
        const connection = await db.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const { username, email, password, full_name } = req.body;
            
            const [existingUsers] = await connection.query(
                'SELECT user_id FROM users WHERE email = ? OR username = ?',
                [email, username]
            );
            
            if (existingUsers.length > 0) {
                await connection.rollback();
                return res.status(409).json({ 
                    success: false, 
                    message: 'Email or username already exists' 
                });
            }
            
            const passwordHash = await bcrypt.hash(
                password, 
                parseInt(process.env.BCRYPT_ROUNDS)
            );
            
            const [result] = await connection.query(
                'INSERT INTO users (username, email, password_hash, full_name) VALUES (?, ?, ?, ?)',
                [username, email, passwordHash, full_name]
            );
            
            await connection.commit();
            
            const token = jwt.sign(
                { userId: result.insertId },
                process.env.JWT_SECRET,
                { expiresIn: process.env.JWT_EXPIRES_IN }
            );
            
            res.status(201).json({
                success: true,
                message: 'Registration successful',
                data: {
                    token,
                    user: {
                        user_id: result.insertId,
                        username,
                        email,
                        full_name
                    }
                }
            });
            
        } catch (error) {
            await connection.rollback();
            console.error('Registration error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Registration failed' 
            });
        } finally {
            connection.release();
        }
    }
    
    static async login(req, res) {
        try {
            const { email, password } = req.body;
            
            const [users] = await db.query(
                'SELECT * FROM users WHERE email = ? AND is_active = TRUE',
                [email]
            );
            
            if (users.length === 0) {
                return res.status(401).json({ 
                    success: false, 
                    message: 'Invalid credentials' 
                });
            }
            
            const user = users[0];
            const isValidPassword = await bcrypt.compare(password, user.password_hash);
            
            if (!isValidPassword) {
                return res.status(401).json({ 
                    success: false, 
                    message: 'Invalid credentials' 
                });
            }
            
            const token = jwt.sign(
                { userId: user.user_id },
                process.env.JWT_SECRET,
                { expiresIn: process.env.JWT_EXPIRES_IN }
            );
            
            delete user.password_hash;
            
            res.json({
                success: true,
                message: 'Login successful',
                data: { token, user }
            });
            
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Login failed' 
            });
        }
    }
    
    static async getCurrentUser(req, res) {
        try {
            const [users] = await db.query(
                `SELECT u.user_id, u.username, u.email, u.full_name, u.bio, 
                        u.profile_image, u.cover_image, u.is_admin, u.created_at,
                        (SELECT COUNT(*) FROM followers WHERE following_id = u.user_id) as followers_count,
                        (SELECT COUNT(*) FROM followers WHERE follower_id = u.user_id) as following_count,
                        (SELECT COUNT(*) FROM posts WHERE user_id = u.user_id AND is_active = TRUE) as posts_count
                 FROM users u 
                 WHERE u.user_id = ?`,
                [req.user.user_id]
            );
            
            if (users.length === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'User not found' 
                });
            }
            
            res.json({
                success: true,
                data: users[0]
            });
            
        } catch (error) {
            console.error('Get current user error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch user data' 
            });
        }
    }
}

module.exports = AuthController;
