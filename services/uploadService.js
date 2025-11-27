const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs').promises;
const sharp = require('sharp');

// ==================== CONFIGURATION ====================

const config = {
    // Storage provider: 'local', 's3', 'cloudinary', 'gcs'
    provider: process.env.STORAGE_PROVIDER || 'local',
    
    // Local storage
    local: {
        uploadDir: process.env.UPLOAD_DIR || './uploads',
        baseUrl: process.env.LOCAL_CDN_URL || 'http://localhost:3001/uploads'
    },
    
    // AWS S3
    s3: {
        bucket: process.env.AWS_S3_BUCKET,
        region: process.env.AWS_REGION || 'eu-west-1',
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        cdnUrl: process.env.AWS_CDN_URL // CloudFront URL if using CDN
    },
    
    // Cloudinary
    cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        apiKey: process.env.CLOUDINARY_API_KEY,
        apiSecret: process.env.CLOUDINARY_API_SECRET
    },
    
    // Google Cloud Storage
    gcs: {
        bucket: process.env.GCS_BUCKET,
        projectId: process.env.GCS_PROJECT_ID,
        keyFilename: process.env.GCS_KEY_FILE
    },
    
    // File restrictions
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
    maxFiles: parseInt(process.env.MAX_FILES) || 5,
    
    // Allowed file types
    allowedTypes: {
        image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
        document: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        video: ['video/mp4', 'video/webm'],
        audio: ['audio/mpeg', 'audio/wav', 'audio/ogg']
    },
    
    // Image processing
    imageProcessing: {
        avatar: { width: 200, height: 200, fit: 'cover' },
        thumbnail: { width: 150, height: 150, fit: 'cover' },
        medium: { width: 800, height: 600, fit: 'inside' },
        large: { width: 1920, height: 1080, fit: 'inside' }
    }
};

// ==================== STORAGE PROVIDERS ====================

// AWS S3 Provider
class S3Provider {
    constructor() {
        const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
        this.client = new S3Client({
            region: config.s3.region,
            credentials: {
                accessKeyId: config.s3.accessKeyId,
                secretAccessKey: config.s3.secretAccessKey
            }
        });
        this.bucket = config.s3.bucket;
    }
    
    async upload(file, folder, filename) {
        const key = `${folder}/${filename}`;
        const command = new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
            ACL: 'public-read'
        });
        
        await this.client.send(command);
        
        const url = config.s3.cdnUrl 
            ? `${config.s3.cdnUrl}/${key}`
            : `https://${this.bucket}.s3.${config.s3.region}.amazonaws.com/${key}`;
        
        return { url, key };
    }
    
    async delete(key) {
        const command = new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: key
        });
        await this.client.send(command);
    }
}

// Cloudinary Provider
class CloudinaryProvider {
    constructor() {
        const cloudinary = require('cloudinary').v2;
        cloudinary.config({
            cloud_name: config.cloudinary.cloudName,
            api_key: config.cloudinary.apiKey,
            api_secret: config.cloudinary.apiSecret
        });
        this.cloudinary = cloudinary;
    }
    
    async upload(file, folder, filename) {
        return new Promise((resolve, reject) => {
            const uploadStream = this.cloudinary.uploader.upload_stream(
                {
                    folder: folder,
                    public_id: filename.split('.')[0],
                    resource_type: 'auto'
                },
                (error, result) => {
                    if (error) reject(error);
                    else resolve({
                        url: result.secure_url,
                        key: result.public_id
                    });
                }
            );
            uploadStream.end(file.buffer);
        });
    }
    
    async delete(publicId) {
        await this.cloudinary.uploader.destroy(publicId);
    }
}

// Local Storage Provider
class LocalProvider {
    constructor() {
        this.uploadDir = config.local.uploadDir;
        this.baseUrl = config.local.baseUrl;
        this.ensureDirectories();
    }
    
    async ensureDirectories() {
        const dirs = ['avatars', 'messages', 'reviews', 'documents', 'temp'];
        for (const dir of dirs) {
            const fullPath = path.join(this.uploadDir, dir);
            await fs.mkdir(fullPath, { recursive: true });
        }
    }
    
    async upload(file, folder, filename) {
        const filePath = path.join(this.uploadDir, folder, filename);
        await fs.writeFile(filePath, file.buffer);
        
        return {
            url: `${this.baseUrl}/${folder}/${filename}`,
            key: `${folder}/${filename}`
        };
    }
    
    async delete(key) {
        const filePath = path.join(this.uploadDir, key);
        await fs.unlink(filePath).catch(() => {});
    }
}

// Get storage provider based on configuration
const getStorageProvider = () => {
    switch (config.provider) {
        case 's3':
            return new S3Provider();
        case 'cloudinary':
            return new CloudinaryProvider();
        case 'gcs':
            // GCS implementation similar to S3
            throw new Error('GCS provider not implemented');
        default:
            return new LocalProvider();
    }
};

const storageProvider = getStorageProvider();

// ==================== FILE PROCESSING ====================

// Generate unique filename
const generateFilename = (originalname, prefix = '') => {
    const ext = path.extname(originalname);
    const hash = crypto.randomBytes(16).toString('hex');
    const timestamp = Date.now();
    return `${prefix}${timestamp}_${hash}${ext}`;
};

// Validate file type
const validateFileType = (file, allowedCategories = ['image']) => {
    const allowedMimes = allowedCategories.flatMap(cat => config.allowedTypes[cat] || []);
    return allowedMimes.includes(file.mimetype);
};

// Process image (resize, compress)
const processImage = async (buffer, preset = 'medium') => {
    const settings = config.imageProcessing[preset];
    if (!settings) return buffer;
    
    return await sharp(buffer)
        .resize(settings.width, settings.height, { fit: settings.fit })
        .jpeg({ quality: 80 })
        .toBuffer();
};

// ==================== MULTER CONFIGURATION ====================

// Memory storage for processing before upload
const memoryStorage = multer.memoryStorage();

// File filter
const fileFilter = (allowedCategories = ['image']) => {
    return (req, file, cb) => {
        if (validateFileType(file, allowedCategories)) {
            cb(null, true);
        } else {
            cb(new Error('Type de fichier non autorisé'), false);
        }
    };
};

// Create multer instance
const createUploader = (options = {}) => {
    return multer({
        storage: memoryStorage,
        limits: {
            fileSize: options.maxSize || config.maxFileSize,
            files: options.maxFiles || config.maxFiles
        },
        fileFilter: fileFilter(options.allowedTypes || ['image'])
    });
};

// Pre-configured uploaders
const uploaders = {
    avatar: createUploader({ 
        maxSize: 5 * 1024 * 1024, 
        maxFiles: 1, 
        allowedTypes: ['image'] 
    }),
    messageAttachment: createUploader({ 
        maxSize: 10 * 1024 * 1024, 
        maxFiles: 5, 
        allowedTypes: ['image', 'document'] 
    }),
    reviewPhoto: createUploader({ 
        maxSize: 5 * 1024 * 1024, 
        maxFiles: 5, 
        allowedTypes: ['image'] 
    }),
    document: createUploader({ 
        maxSize: 20 * 1024 * 1024, 
        maxFiles: 3, 
        allowedTypes: ['document'] 
    })
};

// ==================== UPLOAD SERVICE ====================

class UploadService {
    // Upload avatar with processing
    static async uploadAvatar(file, userId) {
        const processedBuffer = await processImage(file.buffer, 'avatar');
        const filename = generateFilename(file.originalname, `avatar_${userId}_`);
        
        const result = await storageProvider.upload(
            { ...file, buffer: processedBuffer },
            'avatars',
            filename
        );
        
        return {
            url: result.url,
            key: result.key,
            filename
        };
    }
    
    // Upload message attachment
    static async uploadMessageAttachment(file, threadId) {
        let buffer = file.buffer;
        
        // Process if image
        if (file.mimetype.startsWith('image/')) {
            buffer = await processImage(file.buffer, 'medium');
        }
        
        const filename = generateFilename(file.originalname, `msg_${threadId}_`);
        
        const result = await storageProvider.upload(
            { ...file, buffer },
            'messages',
            filename
        );
        
        return {
            url: result.url,
            key: result.key,
            filename: file.originalname,
            mimeType: file.mimetype,
            size: file.size
        };
    }
    
    // Upload review photo
    static async uploadReviewPhoto(file, reviewId) {
        const processedBuffer = await processImage(file.buffer, 'medium');
        const filename = generateFilename(file.originalname, `review_${reviewId}_`);
        
        const result = await storageProvider.upload(
            { ...file, buffer: processedBuffer },
            'reviews',
            filename
        );
        
        return {
            url: result.url,
            key: result.key
        };
    }
    
    // Upload multiple files
    static async uploadMultiple(files, folder, prefix = '') {
        const results = await Promise.all(
            files.map(async (file) => {
                let buffer = file.buffer;
                if (file.mimetype.startsWith('image/')) {
                    buffer = await processImage(file.buffer, 'medium');
                }
                
                const filename = generateFilename(file.originalname, prefix);
                return await storageProvider.upload({ ...file, buffer }, folder, filename);
            })
        );
        
        return results;
    }
    
    // Delete file
    static async deleteFile(key) {
        await storageProvider.delete(key);
    }
    
    // Delete multiple files
    static async deleteMultiple(keys) {
        await Promise.all(keys.map(key => storageProvider.delete(key)));
    }
    
    // Get signed URL (for private files)
    static async getSignedUrl(key, expiresIn = 3600) {
        if (config.provider === 's3') {
            const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
            const { GetObjectCommand } = require('@aws-sdk/client-s3');
            
            const command = new GetObjectCommand({
                Bucket: config.s3.bucket,
                Key: key
            });
            
            return await getSignedUrl(storageProvider.client, command, { expiresIn });
        }
        
        // For other providers, return direct URL
        return `${config.local.baseUrl}/${key}`;
    }
}

// ==================== MIDDLEWARE ====================

// Middleware to handle upload errors
const handleUploadError = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                statusCode: 400,
                message: `Fichier trop volumineux. Taille max: ${config.maxFileSize / (1024 * 1024)}MB`
            });
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
                statusCode: 400,
                message: `Trop de fichiers. Maximum: ${config.maxFiles}`
            });
        }
    }
    
    if (err.message === 'Type de fichier non autorisé') {
        return res.status(400).json({
            statusCode: 400,
            message: 'Type de fichier non autorisé'
        });
    }
    
    next(err);
};

module.exports = {
    // Configuration
    config,
    
    // Uploaders
    uploaders,
    createUploader,
    
    // Service
    UploadService,
    
    // Middleware
    handleUploadError,
    
    // Utilities
    generateFilename,
    validateFileType,
    processImage,
    
    // Storage provider (for direct access)
    storageProvider
};
