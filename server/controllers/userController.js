const db = require('../config/database');
const path = require('path');

class UserController {
    static async getProfile(req, res) {
        try {
            const { userId } = req.params;
            const currentUserId = req.user.user_id;
            
            const [users] = await db.query(
                `SELECT u.user_id, u.username, u.email, u.full_name, u.bio, 
                        u.profile_image, u.cover_image, u.created_at,
                        (SELECT COUNT(*) FROM followers WHERE following_id = u.user_id) as followers_count,
                        (SELECT COUNT(*) FROM followers WHERE follower_id = u.user_id) as following_count,
                        (SELECT COUNT(*) FROM posts WHERE user_id = u.user_id AND is_active = TRUE) as posts_count,
                        EXISTS(SELECT 1 FROM followers WHERE follower_id = ? AND following_id = u.user_id) as is_following
                 FROM users u 
                 WHERE u.user_id = ? AND u.is_active = TRUE`,
                [currentUserId, userId]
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
            console.error('Get profile error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch profile' 
            });
        }
    }
    
    static async updateProfile(req, res) {
        try {
            const { full_name, bio } = req.body;
            const userId = req.user.user_id;
            
            await db.query(
                'UPDATE users SET full_name = ?, bio = ? WHERE user_id = ?',
                [full_name, bio, userId]
            );
            
            res.json({
                success: true,
                message: 'Profile updated successfully'
            });
            
        } catch (error) {
            console.error('Update profile error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to update profile' 
            });
        }
    }
    
    static async uploadProfileImage(req, res) {
        try {
            if (!req.file) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'No file uploaded' 
                });
            }
            
            const filename = req.file.filename;
            const userId = req.user.user_id;
            
            await db.query(
                'UPDATE users SET profile_image = ? WHERE user_id = ?',
                [filename, userId]
            );
            
            res.json({
                success: true,
                message: 'Profile image updated successfully',
                data: { profile_image: filename }
            });
            
        } catch (error) {
            console.error('Upload profile image error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to upload profile image' 
            });
        }
    }
    
    static async followUser(req, res) {
        const connection = await db.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const { userId } = req.params;
            const followerId = req.user.user_id;
            
            if (parseInt(userId) === followerId) {
                await connection.rollback();
                return res.status(400).json({ 
                    success: false, 
                    message: 'Cannot follow yourself' 
                });
            }
            
            const [existing] = await connection.query(
                'SELECT follow_id FROM followers WHERE follower_id = ? AND following_id = ?',
                [followerId, userId]
            );
            
            if (existing.length > 0) {
                await connection.rollback();
                return res.status(409).json({ 
                    success: false, 
                    message: 'Already following this user' 
                });
            }
            
            await connection.query(
                'INSERT INTO followers (follower_id, following_id) VALUES (?, ?)',
                [followerId, userId]
            );
            
            const [users] = await connection.query(
                'SELECT username FROM users WHERE user_id = ?',
                [followerId]
            );
            
            await connection.query(
                `INSERT INTO notifications (user_id, sender_id, type, reference_id, message) 
                 VALUES (?, ?, 'follow', ?, ?)`,
                [userId, followerId, followerId, `${users[0].username} started following you`]
            );
            
            await connection.commit();
            
            global.io.to(`user_${userId}`).emit('notification', {
                type: 'follow',
                message: `${users[0].username} started following you`
            });
            
            res.json({
                success: true,
                message: 'Successfully followed user'
            });
            
        } catch (error) {
            await connection.rollback();
            console.error('Follow user error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to follow user' 
            });
        } finally {
            connection.release();
        }
    }
    
    static async unfollowUser(req, res) {
        try {
            const { userId } = req.params;
            const followerId = req.user.user_id;
            
            const [result] = await db.query(
                'DELETE FROM followers WHERE follower_id = ? AND following_id = ?',
                [followerId, userId]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Follow relationship not found' 
                });
            }
            
            res.json({
                success: true,
                message: 'Successfully unfollowed user'
            });
            
        } catch (error) {
            console.error('Unfollow user error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to unfollow user' 
            });
        }
    }
    
    static async getFollowers(req, res) {
        try {
            const { userId } = req.params;
            const { page = 1, limit = 20 } = req.query;
            const offset = (page - 1) * limit;
            
            const [followers] = await db.query(
                `SELECT u.user_id, u.username, u.full_name, u.profile_image, f.created_at
                 FROM followers f
                 JOIN users u ON f.follower_id = u.user_id
                 WHERE f.following_id = ? AND u.is_active = TRUE
                 ORDER BY f.created_at DESC
                 LIMIT ? OFFSET ?`,
                [userId, parseInt(limit), offset]
            );
            
            const [total] = await db.query(
                'SELECT COUNT(*) as count FROM followers WHERE following_id = ?',
                [userId]
            );
            
            res.json({
                success: true,
                data: {
                    followers,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: total[0].count
                    }
                }
            });
            
        } catch (error) {
            console.error('Get followers error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch followers' 
            });
        }
    }
    
    static async getFollowing(req, res) {
        try {
            const { userId } = req.params;
            const { page = 1, limit = 20 } = req.query;
            const offset = (page - 1) * limit;
            
            const [following] = await db.query(
                `SELECT u.user_id, u.username, u.full_name, u.profile_image, f.created_at
                 FROM followers f
                 JOIN users u ON f.following_id = u.user_id
                 WHERE f.follower_id = ? AND u.is_active = TRUE
                 ORDER BY f.created_at DESC
                 LIMIT ? OFFSET ?`,
                [userId, parseInt(limit), offset]
            );
            
            const [total] = await db.query(
                'SELECT COUNT(*) as count FROM followers WHERE follower_id = ?',
                [userId]
            );
            
            res.json({
                success: true,
                data: {
                    following,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: total[0].count
                    }
                }
            });
            
        } catch (error) {
            console.error('Get following error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch following' 
            });
        }
    }
    
    static async searchUsers(req, res) {
        try {
            const { query, page = 1, limit = 20 } = req.query;
            const offset = (page - 1) * limit;
            const searchTerm = `%${query}%`;
            
            const [users] = await db.query(
                `SELECT user_id, username, full_name, profile_image, bio
                 FROM users
                 WHERE (username LIKE ? OR full_name LIKE ?) AND is_active = TRUE
                 LIMIT ? OFFSET ?`,
                [searchTerm, searchTerm, parseInt(limit), offset]
            );
            
            res.json({
                success: true,
                data: users
            });
            
        } catch (error) {
            console.error('Search users error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to search users' 
            });
        }
    }
}

module.exports = UserController;
