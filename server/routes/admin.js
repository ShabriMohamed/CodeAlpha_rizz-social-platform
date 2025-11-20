const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/adminController');
const { authenticateToken, isAdmin } = require('../middleware/auth');

router.get('/dashboard', authenticateToken, isAdmin, AdminController.getDashboardStats);
router.get('/users', authenticateToken, isAdmin, AdminController.getAllUsers);
router.put('/users/:userId/toggle', authenticateToken, isAdmin, AdminController.toggleUserStatus);
router.get('/posts', authenticateToken, isAdmin, AdminController.getAllPosts);
router.delete('/posts/:postId', authenticateToken, isAdmin, AdminController.deletePost);

module.exports = router;
