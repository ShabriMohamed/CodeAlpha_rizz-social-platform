const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const createUploadDir = (dir) => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
};

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        let uploadPath = '';
        
        if (req.originalUrl.includes('/profile')) {
            uploadPath = path.join(__dirname, '../uploads/profiles');
        } else if (req.originalUrl.includes('/posts') || req.originalUrl.includes('/post')) {
            uploadPath = path.join(__dirname, '../uploads/posts');
        } else {
            uploadPath = path.join(__dirname, '../uploads/misc');
        }
        
        createUploadDir(uploadPath);
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueName = uuidv4() + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp|mp4|mov|avi/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = file.mimetype.startsWith('image') || file.mimetype.startsWith('video');
    
    if (extname && mimetype) {
        return cb(null, true);
    } else {
        cb(new Error('Only image and video files are allowed'));
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760
    },
    fileFilter: fileFilter
});

module.exports = upload;
