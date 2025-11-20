const db = require('../config/database');

class PostController {
    static async createPost(req, res) {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();
        
        const { content } = req.body;
        const userId = req.user.user_id;
        const mediaFiles = req.files || [];
        
        const mediaUrls = mediaFiles.map(file => ({
            type: file.mimetype.startsWith('image') ? 'image' : 'video',
            url: '/uploads/posts/' + file.filename,
            originalName: file.originalname
        }));
        
        const [result] = await connection.query(
            'INSERT INTO posts (user_id, content, media_urls) VALUES (?, ?, ?)',
            [userId, content, JSON.stringify(mediaUrls)]
        );
        
        const [followers] = await connection.query(
            'SELECT follower_id FROM followers WHERE following_id = ?',
            [userId]
        );
        
        if (followers.length > 0) {
            const [user] = await connection.query(
                'SELECT username FROM users WHERE user_id = ?',
                [userId]
            );
            
            for (const follower of followers) {
                await connection.query(
                    'INSERT INTO notifications (user_id, sender_id, type, reference_id, message) VALUES (?, ?, ?, ?, ?)',
                    [follower.follower_id, userId, 'post', result.insertId, user[0].username + ' created a new post']
                );
                
                if (global.io) {
                    global.io.to('user_' + follower.follower_id).emit('notification', {
                        type: 'post',
                        message: user[0].username + ' created a new post',
                        postId: result.insertId
                    });
                }
            }
        }
        
        await connection.commit();
        
        res.status(201).json({
            success: true,
            message: 'Post created successfully',
            data: { post_id: result.insertId }
        });
        
    } catch (error) {
        await connection.rollback();
        console.error('[POST ERROR]', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to create post' 
        });
    } finally {
        connection.release();
    }
}


    
    static async getFeed(req, res) {
        try {
            const { page = 1, limit = 10 } = req.query;
            const offset = (page - 1) * limit;
            const userId = req.user.user_id;
            
            const [posts] = await db.query(
                `SELECT p.*, u.username, u.full_name, u.profile_image,
                        EXISTS(SELECT 1 FROM likes WHERE post_id = p.post_id AND user_id = ?) as is_liked
                 FROM posts p
                 JOIN users u ON p.user_id = u.user_id
                 WHERE (p.user_id = ? OR p.user_id IN (
                     SELECT following_id FROM followers WHERE follower_id = ?
                 )) AND p.is_active = TRUE AND u.is_active = TRUE
                 ORDER BY p.created_at DESC
                 LIMIT ? OFFSET ?`,
                [userId, userId, userId, parseInt(limit), offset]
            );
            
            res.json({
                success: true,
                data: posts
            });
            
        } catch (error) {
            console.error('Get feed error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch feed' 
            });
        }
    }
    
    static async getPost(req, res) {
        try {
            const { postId } = req.params;
            const userId = req.user.user_id;
            
            const [posts] = await db.query(
                `SELECT p.*, u.username, u.full_name, u.profile_image,
                        EXISTS(SELECT 1 FROM likes WHERE post_id = p.post_id AND user_id = ?) as is_liked
                 FROM posts p
                 JOIN users u ON p.user_id = u.user_id
                 WHERE p.post_id = ? AND p.is_active = TRUE`,
                [userId, postId]
            );
            
            if (posts.length === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Post not found' 
                });
            }
            
            res.json({
                success: true,
                data: posts[0]
            });
            
        } catch (error) {
            console.error('Get post error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch post' 
            });
        }
    }
    
    static async getUserPosts(req, res) {
        try {
            const { userId } = req.params;
            const { page = 1, limit = 10 } = req.query;
            const offset = (page - 1) * limit;
            const currentUserId = req.user.user_id;
            
            const [posts] = await db.query(
                `SELECT p.*, u.username, u.full_name, u.profile_image,
                        EXISTS(SELECT 1 FROM likes WHERE post_id = p.post_id AND user_id = ?) as is_liked
                 FROM posts p
                 JOIN users u ON p.user_id = u.user_id
                 WHERE p.user_id = ? AND p.is_active = TRUE
                 ORDER BY p.created_at DESC
                 LIMIT ? OFFSET ?`,
                [currentUserId, userId, parseInt(limit), offset]
            );
            
            res.json({
                success: true,
                data: posts
            });
            
        } catch (error) {
            console.error('Get user posts error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch user posts' 
            });
        }
    }
    
    static async deletePost(req, res) {
        try {
            const { postId } = req.params;
            const userId = req.user.user_id;
            
            const [result] = await db.query(
                'UPDATE posts SET is_active = FALSE WHERE post_id = ? AND user_id = ?',
                [postId, userId]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Post not found or unauthorized' 
                });
            }
            
            res.json({
                success: true,
                message: 'Post deleted successfully'
            });
            
        } catch (error) {
            console.error('Delete post error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to delete post' 
            });
        }
    }
    
    static async likePost(req, res) {
        const connection = await db.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const { postId } = req.params;
            const userId = req.user.user_id;
            
            const [existing] = await connection.query(
                'SELECT like_id FROM likes WHERE post_id = ? AND user_id = ?',
                [postId, userId]
            );
            
            if (existing.length > 0) {
                await connection.rollback();
                return res.status(409).json({ 
                    success: false, 
                    message: 'Post already liked' 
                });
            }
            
            await connection.query(
                'INSERT INTO likes (post_id, user_id) VALUES (?, ?)',
                [postId, userId]
            );
            
            await connection.query(
                'UPDATE posts SET likes_count = likes_count + 1 WHERE post_id = ?',
                [postId]
            );
            
            const [post] = await connection.query(
                'SELECT user_id FROM posts WHERE post_id = ?',
                [postId]
            );
            
            if (post[0].user_id !== userId) {
                const [user] = await connection.query(
                    'SELECT username FROM users WHERE user_id = ?',
                    [userId]
                );
                
                await connection.query(
                    `INSERT INTO notifications (user_id, sender_id, type, reference_id, message) 
                     VALUES (?, ?, 'like', ?, ?)`,
                    [post[0].user_id, userId, postId, `${user[0].username} liked your post`]
                );
                
                global.io.to(`user_${post[0].user_id}`).emit('notification', {
                    type: 'like',
                    message: `${user[0].username} liked your post`
                });
            }
            
            await connection.commit();
            
            res.json({
                success: true,
                message: 'Post liked successfully'
            });
            
        } catch (error) {
            await connection.rollback();
            console.error('Like post error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to like post' 
            });
        } finally {
            connection.release();
        }
    }
    
    static async unlikePost(req, res) {
        const connection = await db.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const { postId } = req.params;
            const userId = req.user.user_id;
            
            const [result] = await connection.query(
                'DELETE FROM likes WHERE post_id = ? AND user_id = ?',
                [postId, userId]
            );
            
            if (result.affectedRows === 0) {
                await connection.rollback();
                return res.status(404).json({ 
                    success: false, 
                    message: 'Like not found' 
                });
            }
            
            await connection.query(
                'UPDATE posts SET likes_count = likes_count - 1 WHERE post_id = ?',
                [postId]
            );
            
            await connection.commit();
            
            res.json({
                success: true,
                message: 'Post unliked successfully'
            });
            
        } catch (error) {
            await connection.rollback();
            console.error('Unlike post error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to unlike post' 
            });
        } finally {
            connection.release();
        }
    }
}

module.exports = PostController;
