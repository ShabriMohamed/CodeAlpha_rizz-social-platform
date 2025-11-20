const express = require('express');
const router = express.Router();
const CommentController = require('../controllers/commentController');
const { authenticateToken } = require('../middleware/auth');
const { commentValidation } = require('../middleware/validation');

router.post('/post/:postId', authenticateToken, commentValidation, CommentController.createComment);
router.get('/post/:postId', authenticateToken, CommentController.getPostComments);
router.delete('/:commentId', authenticateToken, CommentController.deleteComment);

module.exports = router;
