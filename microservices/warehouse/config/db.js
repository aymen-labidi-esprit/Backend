const mongoose = require('mongoose');

module.exports = async () => {
    try {
        const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/warehouse_db';

        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });

        console.log('✓ MongoDB connected successfully');
        console.log('  Database:', mongoUri.split('/').pop());
    } catch (error) {
        console.error('✗ MongoDB connection error:', error.message);
        console.error('  Make sure MongoDB is running: brew services start mongodb-community');
        console.error('  Or install MongoDB: brew install mongodb-community');
        console.error('  Service will continue without database (some features may not work)');
        // Don't exit - let service run without DB
    }
};