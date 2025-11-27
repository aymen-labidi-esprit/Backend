
export interface User {
  id: string;
  name: string;
  email: string;
  status: 'Actif' | 'Suspendu' | 'En attente';
  role: 'Utilisateur' | 'Admin';
  currentRideId?: string | null;
  walletBalance: number;
  joinDate: string;
  riskScore?: 'Faible' | 'Moyen' | 'Élevé';
  // New fields for Location & Dashboard
  lastLocation?: {
    lat: number;
    lng: number;
    address: string;
    lastUpdate: string;
  };
  telemetry?: {
    batteryLevel: number; // %
    speed: number; // km/h
    distanceTraveled: number; // km total
    co2Saved: number; // kg
  };
}

export interface Ride {
  id: string;
  userId: string;
  trottinetteId: string;
  startTime: string;
  endTime?: string;
  duration: number; // minutes
  cost: number;
  startLocation: string;
  endLocation?: string;
  status: 'En cours' | 'Pausé' | 'Terminé' | 'Annulé';
  distance: number; // km
  pausedAt?: string;
  resumedAt?: string;
}

export interface Message {
  id: string;
  senderId: string; // 'admin' or userId
  text: string;
  timestamp: string;
  isAiGenerated?: boolean;
}

export interface ChatSession {
  id?: string; // Thread ID
  userId: string;
  userName: string;
  unreadCount: number;
  messages: Message[];
  lastMessage: string;
  lastMessageTime: string;
}

export interface Review {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  date: string;
  rideId: string;
  sentiment?: 'Positif' | 'Neutre' | 'Négatif';
}

export interface ConnectedApp {
  id: string;
  name: string;
  description: string;
  clientId: string;
  status: 'Actif' | 'Révoqué';
  scopes: ApiScope[];
  createdDate: string;
  type: 'Interne' | 'Partenaire' | 'Public';
  icon?: string; // URL or placeholder
}

export type ApiScope =
  | 'read:users'
  | 'write:users'
  | 'read:rides'
  | 'write:rides'
  | 'read:billing'
  | 'read:messages'
  | 'write:messages'
  | 'read:reviews'
  | 'write:reviews';

export enum ViewState {
  DASHBOARD = 'DASHBOARD',
  USERS = 'USERS',
  MESSAGING = 'MESSAGING',
  REVIEWS = 'REVIEWS',
  API = 'API',
}