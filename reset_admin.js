const mongoose = require('mongoose');
const User = require('./models/user');
const bcrypt = require('bcrypt');
const config = require('./config/db.json');

mongoose.connect(config.url)
    .then(() => console.log('MongoDB Connected'))
    .catch(err => console.log(err));

const resetAdmin = async () => {
    try {
        const email = 'admin@scootlibre.fr';
        const password = 'Password123!';
        const hashedPassword = await bcrypt.hash(password, 10);

        let admin = await User.findOne({ email });

        if (admin) {
            admin.passwordHash = hashedPassword;
            admin.role = 'admin';
            admin.status = 'ACTIVE';
            admin.isEmailVerified = true;
            await admin.save();
            console.log('Admin updated');
        } else {
            admin = new User({
                username: 'admin',
                email,
                passwordHash: hashedPassword,
                role: 'admin',
                status: 'ACTIVE',
                isEmailVerified: true,
                language: 'fr'
            });
            await admin.save();
            console.log('Admin created');
        }
        process.exit(0);
    } catch (error) {
        console.error(error);
        process.exit(1);
    }
};

resetAdmin();
