const db = require('../config/database');

class AdminController {
    static async getDashboardStats(req, res) {
        try {
            const [stats] = await db.query(`
                SELECT 
                    (SELECT COUNT(*) FROM users WHERE is_active = TRUE) as total_users,
                    (SELECT COUNT(*) FROM posts WHERE is_active = TRUE) as total_posts,
                    (SELECT COUNT(*) FROM comments WHERE is_active = TRUE) as total_comments,
                    (SELECT COUNT(*) FROM likes) as total_likes
            `);
            
            const [recentUsers] = await db.query(
                `SELECT user_id, username, email, full_name, created_at
                 FROM users
                 WHERE is_active = TRUE
                 ORDER BY created_at DESC
                 LIMIT 10`
            );
            
            const [recentPosts] = await db.query(
                `SELECT p.post_id, p.content, p.created_at, u.username
                 FROM posts p
                 JOIN users u ON p.user_id = u.user_id
                 WHERE p.is_active = TRUE
                 ORDER BY p.created_at DESC
                 LIMIT 10`
            );
            
            res.json({
                success: true,
                data: {
                    stats: stats[0],
                    recentUsers,
                    recentPosts
                }
            });
            
        } catch (error) {
            console.error('Get dashboard stats error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch dashboard stats' 
            });
        }
    }
    
    static async getAllUsers(req, res) {
        try {
            const { page = 1, limit = 20 } = req.query;
            const offset = (page - 1) * limit;
            
            const [users] = await db.query(
                `SELECT user_id, username, email, full_name, is_active, is_admin, created_at
                 FROM users
                 ORDER BY created_at DESC
                 LIMIT ? OFFSET ?`,
                [parseInt(limit), offset]
            );
            
            const [total] = await db.query('SELECT COUNT(*) as count FROM users');
            
            res.json({
                success: true,
                data: {
                    users,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: total[0].count
                    }
                }
            });
            
        } catch (error) {
            console.error('Get all users error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch users' 
            });
        }
    }
    
    static async toggleUserStatus(req, res) {
        try {
            const { userId } = req.params;
            
            await db.query(
                'UPDATE users SET is_active = NOT is_active WHERE user_id = ?',
                [userId]
            );
            
            res.json({
                success: true,
                message: 'User status updated successfully'
            });
            
        } catch (error) {
            console.error('Toggle user status error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to update user status' 
            });
        }
    }
    
    static async deletePost(req, res) {
        try {
            const { postId } = req.params;
            
            await db.query(
                'UPDATE posts SET is_active = FALSE WHERE post_id = ?',
                [postId]
            );
            
            res.json({
                success: true,
                message: 'Post deleted successfully'
            });
            
        } catch (error) {
            console.error('Admin delete post error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to delete post' 
            });
        }
    }
    
    static async getAllPosts(req, res) {
        try {
            const { page = 1, limit = 20 } = req.query;
            const offset = (page - 1) * limit;
            
            const [posts] = await db.query(
                `SELECT p.post_id, p.content, p.likes_count, p.comments_count, p.is_active, p.created_at,
                        u.username, u.full_name
                 FROM posts p
                 JOIN users u ON p.user_id = u.user_id
                 ORDER BY p.created_at DESC
                 LIMIT ? OFFSET ?`,
                [parseInt(limit), offset]
            );
            
            const [total] = await db.query('SELECT COUNT(*) as count FROM posts');
            
            res.json({
                success: true,
                data: {
                    posts,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: total[0].count
                    }
                }
            });
            
        } catch (error) {
            console.error('Get all posts error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch posts' 
            });
        }
    }
}

module.exports = AdminController;
