const db = require('../config/database');

class CommentController {
    static async createComment(req, res) {
        const connection = await db.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const { postId } = req.params;
            const { content } = req.body;
            const userId = req.user.user_id;
            
            const [result] = await connection.query(
                'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
                [postId, userId, content]
            );
            
            await connection.query(
                'UPDATE posts SET comments_count = comments_count + 1 WHERE post_id = ?',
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
                     VALUES (?, ?, 'comment', ?, ?)`,
                    [post[0].user_id, userId, postId, `${user[0].username} commented on your post`]
                );
                
                global.io.to(`user_${post[0].user_id}`).emit('notification', {
                    type: 'comment',
                    message: `${user[0].username} commented on your post`
                });
            }
            
            await connection.commit();
            
            res.status(201).json({
                success: true,
                message: 'Comment created successfully',
                data: { comment_id: result.insertId }
            });
            
        } catch (error) {
            await connection.rollback();
            console.error('Create comment error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to create comment' 
            });
        } finally {
            connection.release();
        }
    }
    
    static async getPostComments(req, res) {
        try {
            const { postId } = req.params;
            const { page = 1, limit = 20 } = req.query;
            const offset = (page - 1) * limit;
            
            const [comments] = await db.query(
                `SELECT c.*, u.username, u.full_name, u.profile_image
                 FROM comments c
                 JOIN users u ON c.user_id = u.user_id
                 WHERE c.post_id = ? AND c.is_active = TRUE
                 ORDER BY c.created_at DESC
                 LIMIT ? OFFSET ?`,
                [postId, parseInt(limit), offset]
            );
            
            res.json({
                success: true,
                data: comments
            });
            
        } catch (error) {
            console.error('Get comments error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to fetch comments' 
            });
        }
    }
    
    static async deleteComment(req, res) {
        const connection = await db.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const { commentId } = req.params;
            const userId = req.user.user_id;
            
            const [result] = await connection.query(
                'UPDATE comments SET is_active = FALSE WHERE comment_id = ? AND user_id = ?',
                [commentId, userId]
            );
            
            if (result.affectedRows === 0) {
                await connection.rollback();
                return res.status(404).json({ 
                    success: false, 
                    message: 'Comment not found or unauthorized' 
                });
            }
            
            const [comment] = await connection.query(
                'SELECT post_id FROM comments WHERE comment_id = ?',
                [commentId]
            );
            
            await connection.query(
                'UPDATE posts SET comments_count = comments_count - 1 WHERE post_id = ?',
                [comment[0].post_id]
            );
            
            await connection.commit();
            
            res.json({
                success: true,
                message: 'Comment deleted successfully'
            });
            
        } catch (error) {
            await connection.rollback();
            console.error('Delete comment error:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to delete comment' 
            });
        } finally {
            connection.release();
        }
    }
}

module.exports = CommentController;
