const express = require('express');
const router = express.Router();
const UserController = require('../controllers/userController');
const { authenticateToken } = require('../middleware/auth');
const upload = require('../config/multer');

router.get('/search', authenticateToken, UserController.searchUsers);
router.get('/:userId', authenticateToken, UserController.getProfile);
router.put('/profile', authenticateToken, UserController.updateProfile);
router.post('/profile/image', authenticateToken, upload.single('image'), UserController.uploadProfileImage);
router.post('/:userId/follow', authenticateToken, UserController.followUser);
router.delete('/:userId/follow', authenticateToken, UserController.unfollowUser);
router.get('/:userId/followers', authenticateToken, UserController.getFollowers);
router.get('/:userId/following', authenticateToken, UserController.getFollowing);

module.exports = router;
