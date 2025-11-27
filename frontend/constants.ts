
import { User, ChatSession, Review, ConnectedApp, Ride } from './types';

export const MOCK_USERS: User[] = [
  {
    id: 'u1',
    name: 'Sophie Martin',
    email: 'sophie.m@example.com',
    status: 'Actif',
    role: 'Utilisateur',
    walletBalance: 15.50,
    joinDate: '2023-01-15',
    currentRideId: 'ride_101',
    riskScore: 'Faible',
    lastLocation: { lat: 48.8566, lng: 2.3522, address: 'Rue de Rivoli, Paris', lastUpdate: 'À l\'instant' },
    telemetry: { batteryLevel: 82, speed: 12, distanceTraveled: 145.5, co2Saved: 22.4 }
  },
  {
    id: 'u2',
    name: 'Thomas Bernard',
    email: 'thomas.b@example.com',
    status: 'Actif',
    role: 'Utilisateur',
    walletBalance: 2.00,
    joinDate: '2023-03-10',
    currentRideId: null,
    riskScore: 'Moyen',
    lastLocation: { lat: 48.8606, lng: 2.3376, address: 'Louvre, Paris', lastUpdate: 'Il y a 2h' },
    telemetry: { batteryLevel: 0, speed: 0, distanceTraveled: 42.0, co2Saved: 5.1 }
  },
  {
    id: 'u3',
    name: 'Lucas Petit',
    email: 'lucas.p@example.com',
    status: 'Suspendu',
    role: 'Utilisateur',
    walletBalance: -5.00,
    joinDate: '2023-06-22',
    currentRideId: null,
    riskScore: 'Élevé',
    lastLocation: { lat: 48.8841, lng: 2.3323, address: 'Montmartre, Paris', lastUpdate: 'Hier' },
    telemetry: { batteryLevel: 0, speed: 0, distanceTraveled: 12.5, co2Saved: 1.2 }
  },
  {
    id: 'u4',
    name: 'Emma Dubois',
    email: 'emma.d@example.com',
    status: 'Actif',
    role: 'Utilisateur',
    walletBalance: 45.00,
    joinDate: '2023-09-05',
    currentRideId: 'ride_299',
    riskScore: 'Faible',
    lastLocation: { lat: 48.8584, lng: 2.2945, address: 'Tour Eiffel, Paris', lastUpdate: 'À l\'instant' },
    telemetry: { batteryLevel: 45, speed: 18, distanceTraveled: 89.2, co2Saved: 14.8 }
  },
  {
    id: 'u5',
    name: 'Admin Système',
    email: 'admin@scootlibre.fr',
    status: 'Actif',
    role: 'Admin',
    walletBalance: 0,
    joinDate: '2022-11-01',
    currentRideId: null,
    riskScore: 'Faible'
  },
];

export const MOCK_RIDES: Ride[] = [
  { id: 'ride_101', userId: 'u1', trottinetteId: 's_882', startTime: '2023-10-27 10:30', duration: 15, cost: 4.50, startLocation: 'Bastille', endLocation: 'République', status: 'Terminé', distance: 2.4 },
  { id: 'ride_102', userId: 'u1', trottinetteId: 's_991', startTime: '2023-10-26 18:45', duration: 22, cost: 6.20, startLocation: 'Gare de Lyon', endLocation: 'Nation', status: 'Terminé', distance: 3.1 },
  { id: 'ride_299', userId: 'u4', trottinetteId: 's_102', startTime: '2023-10-27 09:15', duration: 45, cost: 12.00, startLocation: 'Tour Eiffel', status: 'En cours', distance: 5.5 },
  { id: 'ride_099', userId: 'u3', trottinetteId: 's_ERR', startTime: '2023-09-28 14:00', duration: 1, cost: 1.00, startLocation: 'Opéra', endLocation: 'Opéra', status: 'Annulé', distance: 0.0 },
  { id: 'ride_202', userId: 'u2', trottinetteId: 's_333', startTime: '2023-10-10 08:30', duration: 10, cost: 3.00, startLocation: 'Châtelet', endLocation: 'Saint-Lazare', status: 'Terminé', distance: 1.8 },
];

export const MOCK_REVIEWS: Review[] = [
  { id: 'r1', userId: 'u1', userName: 'Sophie Martin', rating: 5, comment: "Super application ! Les trotinettes sont rapides.", date: '2023-10-01', rideId: 'ride_101', sentiment: 'Positif' },
  { id: 'r2', userId: 'u3', userName: 'Lucas Petit', rating: 1, comment: "Impossible de déverrouiller, bug total.", date: '2023-09-28', rideId: 'ride_099', sentiment: 'Négatif' },
  { id: 'r3', userId: 'u4', userName: 'Emma Dubois', rating: 4, comment: "Bon service mais un peu cher le soir.", date: '2023-10-05', rideId: 'ride_150', sentiment: 'Neutre' },
  { id: 'r4', userId: 'u2', userName: 'Thomas Bernard', rating: 5, comment: "J'adore les nouvelles zones de stationnement.", date: '2023-10-10', rideId: 'ride_202', sentiment: 'Positif' },
];

export const MOCK_CHATS: ChatSession[] = [
  {
    userId: 'u2',
    userName: 'Thomas Bernard',
    unreadCount: 1,
    lastMessage: 'Où puis-je me garer ?',
    lastMessageTime: '10:30',
    messages: [
      { id: 'm1', senderId: 'u2', text: 'Bonjour, j\'ai une question sur le stationnement.', timestamp: '10:28' },
      { id: 'm2', senderId: 'u2', text: 'Où puis-je me garer dans la Zone 4 ?', timestamp: '10:30' },
    ]
  },
  {
    userId: 'u3',
    userName: 'Lucas Petit',
    unreadCount: 0,
    lastMessage: 'Remboursement effectué.',
    lastMessageTime: 'Hier',
    messages: [
      { id: 'm3', senderId: 'u3', text: 'Mon trajet n\'a pas commencé mais j\'ai été débité.', timestamp: 'Hier' },
      { id: 'm4', senderId: 'admin', text: 'Je suis désolé pour ce problème. J\'ai effectué le remboursement.', timestamp: 'Hier' },
    ]
  },
  {
    userId: 'u1',
    userName: 'Sophie Martin',
    unreadCount: 0,
    lastMessage: 'Merci !',
    lastMessageTime: '23 Sep',
    messages: [
      { id: 'm5', senderId: 'u1', text: 'Comment changer ma carte bancaire ?', timestamp: '23 Sep 09:00' },
      { id: 'm6', senderId: 'admin', text: 'Allez dans Paramètres > Paiement.', timestamp: '23 Sep 09:15' },
    ]
  }
];

export const MOCK_APPS: ConnectedApp[] = [
  {
    id: 'app_1',
    name: 'CityMapper Connect',
    description: 'Voir les trottinettes sur la carte CityMapper.',
    clientId: 'cli_882910392',
    status: 'Actif',
    scopes: ['read:users', 'read:rides'],
    createdDate: '2023-05-12',
    type: 'Partenaire',
    icon: 'CM'
  },
  {
    id: 'app_2',
    name: 'Strava Ride Sync',
    description: 'Synchronisez vos trajets avec vos activités sportives.',
    clientId: 'cli_112344555',
    status: 'Actif',
    scopes: ['read:rides', 'read:users'],
    createdDate: '2023-01-20',
    type: 'Partenaire',
    icon: 'ST'
  },
  {
    id: 'app_3',
    name: 'Uber Integration',
    description: 'Réservez via Uber.',
    clientId: 'cli_999888777',
    status: 'Actif',
    scopes: ['read:users', 'write:rides', 'read:billing'],
    createdDate: '2023-08-15',
    type: 'Partenaire',
    icon: 'UB'
  },
  {
    id: 'app_4',
    name: 'Assistant Google',
    description: 'Demandez à Google où est votre trottinette.',
    clientId: 'cli_444555666',
    status: 'Actif',
    scopes: ['read:users', 'read:rides', 'read:messages', 'read:reviews'],
    createdDate: '2023-10-01',
    type: 'Partenaire',
    icon: 'GA'
  },
  {
    id: 'app_5',
    name: 'Support AI Bot',
    description: 'Chatbot externe pour gérer vos messages support.',
    clientId: 'cli_777888999',
    status: 'Actif',
    scopes: ['read:messages', 'write:messages', 'read:users'],
    createdDate: '2023-11-05',
    type: 'Interne',
    icon: 'AI'
  }
];