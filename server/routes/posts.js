const express = require('express');
const router = express.Router();
const PostController = require('../controllers/postController');
const { authenticateToken } = require('../middleware/auth');
const { postValidation } = require('../middleware/validation');
const upload = require('../config/multer');

router.post('/', authenticateToken, upload.array('media', 5), postValidation, PostController.createPost);
router.get('/feed', authenticateToken, PostController.getFeed);
router.get('/:postId', authenticateToken, PostController.getPost);
router.get('/user/:userId', authenticateToken, PostController.getUserPosts);
router.delete('/:postId', authenticateToken, PostController.deletePost);
router.post('/:postId/like', authenticateToken, PostController.likePost);
router.delete('/:postId/like', authenticateToken, PostController.unlikePost);

module.exports = router;