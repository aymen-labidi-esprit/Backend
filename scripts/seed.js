const mongoose = require('mongoose');
const User = require('../models/user');
const Scooter = require('../models/scooter');
const Rental = require('../models/rental');
const Avis = require('../models/avis');
const Message = require('../models/message');
const ConnectedApp = require('../models/connectedApp');
const { hacherMotDePasse } = require('../utils/securite');
const dbConfig = require('../config/db.json');

const seed = async () => {
    try {
        await mongoose.connect(dbConfig.url);
        console.log('Connecté à MongoDB pour le seeding');

        // Clear existing data
        await User.deleteMany({});
        await Scooter.deleteMany({});
        await Rental.deleteMany({});
        await Avis.deleteMany({});
        await Message.deleteMany({});
        await ConnectedApp.deleteMany({});

        console.log('Données existantes supprimées');

        // Create Users
        const passwordHash = await hacherMotDePasse('password123');
        const adminPasswordHash = await hacherMotDePasse('admin123');

        const admin = await User.create({
            email: 'admin@scootlibre.fr',
            username: 'admin',
            passwordHash: adminPasswordHash,
            firstName: 'Admin',
            lastName: 'System',
            role: 'admin',
            status: 'ACTIVE'
        });

        const users = await User.create([
            {
                email: 'sophie.m@example.com',
                username: 'sophie_m',
                passwordHash,
                firstName: 'Sophie',
                lastName: 'Martin',
                walletBalance: 15.50,
                riskScore: 'Faible',
                telemetry: { batteryLevel: 82, speed: 12, distanceTraveled: 145.5, co2Saved: 22.4 }
            },
            {
                email: 'thomas.b@example.com',
                username: 'thomas_b',
                passwordHash,
                firstName: 'Thomas',
                lastName: 'Bernard',
                walletBalance: 2.00,
                riskScore: 'Moyen',
                telemetry: { batteryLevel: 0, speed: 0, distanceTraveled: 42.0, co2Saved: 5.1 }
            },
            {
                email: 'lucas.p@example.com',
                username: 'lucas_p',
                passwordHash,
                firstName: 'Lucas',
                lastName: 'Petit',
                status: 'SUSPENDED',
                walletBalance: -5.00,
                riskScore: 'Élevé',
                telemetry: { batteryLevel: 0, speed: 0, distanceTraveled: 12.5, co2Saved: 1.2 }
            }
        ]);

        console.log(`${users.length + 1} utilisateurs créés`);

        // Create Scooters
        const scooters = await Scooter.create([
            { model: 'Xiaomi Pro 2', location: { lat: 48.8566, lng: 2.3522 }, status: 'AVAILABLE', pricePerHour: 15 },
            { model: 'Ninebot Max', location: { lat: 48.8606, lng: 2.3376 }, status: 'RENTED', pricePerHour: 18 },
            { model: 'Lime Gen 4', location: { lat: 48.8841, lng: 2.3323 }, status: 'MAINTENANCE', pricePerHour: 20 }
        ]);

        console.log(`${scooters.length} scooters créés`);

        // Create Rentals
        const rentals = await Rental.create([
            {
                user: users[0]._id,
                scooter: scooters[0]._id,
                startTime: new Date(Date.now() - 86400000), // Yesterday
                endTime: new Date(Date.now() - 82800000),
                status: 'FINISHED',
                totalPrice: 15.00,
                duration: 60,
                distance: 5.2,
                startLocation: { address: 'Bastille' },
                endLocation: { address: 'République' }
            },
            {
                user: users[1]._id,
                scooter: scooters[1]._id,
                startTime: new Date(),
                status: 'ONGOING',
                startLocation: { address: 'Opéra' }
            }
        ]);

        // Update user current ride
        await User.findByIdAndUpdate(users[1]._id, { currentRideId: rentals[1]._id });

        console.log(`${rentals.length} locations créées`);

        // Create Reviews
        await Avis.create([
            {
                auteur: users[0]._id,
                cible: admin._id, // Reviewing the service/admin
                note: 5,
                commentaire: 'Super service !',
                sentiment: 'Positif',
                rideId: rentals[0]._id
            },
            {
                auteur: users[2]._id,
                cible: admin._id,
                note: 1,
                commentaire: 'Trop cher et buggé.',
                sentiment: 'Négatif'
            }
        ]);

        console.log('Avis créés');

        // Create Threads and Messages
        const Thread = require('../models/thread');

        // Thread 1: User 1 and Admin
        const thread1 = await Thread.create({
            participants: [users[1]._id, admin._id],
            updatedAt: new Date()
        });

        const messages = await Message.create([
            {
                sender: users[1]._id,
                receiver: admin._id,
                content: 'Bonjour, où puis-je me garer ?',
                thread: thread1._id
            },
            {
                sender: admin._id,
                receiver: users[1]._id,
                content: 'Dans les zones bleues indiquées sur la carte.',
                thread: thread1._id
            }
        ]);

        // Update thread with last message
        thread1.lastMessage = messages[1]._id;
        await thread1.save();

        console.log('Messages et Threads créés');

        // Create Apps
        await ConnectedApp.create([
            {
                name: 'CityMapper Connect',
                clientId: 'cli_citymapper',
                clientSecret: 'secret',
                type: 'Partenaire',
                scopes: ['read:users', 'read:rides']
            }
        ]);

        console.log('Apps créées');

        console.log('Seeding terminé avec succès');
        process.exit(0);
    } catch (error) {
        console.error('Erreur lors du seeding:', error);
        process.exit(1);
    }
};

seed();
