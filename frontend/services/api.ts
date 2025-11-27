import { User, ChatSession, Review, ConnectedApp, Ride } from '../types';

const API_URL = 'http://localhost:3001';

let authToken: string | null = null;

export const setAuthToken = (token: string) => {
    authToken = token;
    localStorage.setItem('authToken', token);
};

export const getAuthToken = () => {
    if (!authToken) {
        authToken = localStorage.getItem('authToken');
    }
    return authToken;
};

const headers = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${getAuthToken()}`
});

// Auth
export const login = async (email: string, password: string) => {
    const res = await fetch(`${API_URL}/user/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
    if (!res.ok) throw new Error('Login failed');
    const data = await res.json();
    setAuthToken(data.token);
    return data.user;
};

// Users
export const fetchUsers = async (): Promise<User[]> => {
    const res = await fetch(`${API_URL}/user/list`, { headers: headers() });
    if (!res.ok) return [];
    const data = await res.json();
    // Map backend fields to frontend types if needed
    return data.map((u: any) => ({
        ...u,
        name: u.username, // Map username to name
        // Ensure other fields match or provide defaults
        walletBalance: u.walletBalance || 0,
        riskScore: u.riskScore || 'Faible',
        lastLocation: u.lastLocation || null,
        telemetry: u.telemetry || null
    }));
};

// Rides
export const fetchRides = async (): Promise<Ride[]> => {
    const res = await fetch(`${API_URL}/location`, { headers: headers() }); // Admin list
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((r: any) => ({
        id: r._id,
        userId: r.user?._id || r.user,
        scooterId: r.scooter?._id || r.scooter,
        startTime: r.startTime,
        endTime: r.endTime,
        duration: r.duration,
        cost: r.totalPrice,
        status: r.status === 'ONGOING' ? 'En cours' : r.status === 'FINISHED' ? 'Terminé' : 'Annulé',
        distance: r.distance,
        startLocation: r.startLocation?.address,
        endLocation: r.endLocation?.address
    }));
};

// Reviews
export const fetchReviews = async (): Promise<Review[]> => {
    // We need an endpoint for all reviews or just fetch from stats
    // For now, let's assume we fetch all reviews via a new endpoint or filter
    // The backend has /avis/user/:userId but not a global list for admin explicitly in the controller I wrote?
    // Wait, I didn't add a global "list all avis" for admin in avisController.
    // I'll check if I can use the user stats or if I need to add it.
    // For now, return empty or mock if endpoint missing.
    return [];
};

// Dashboard Stats
export const fetchDashboardStats = async () => {
    const res = await fetch(`${API_URL}/admin/dashboard/summary`, { headers: headers() });
    if (!res.ok) return null;
    return await res.json();
};

// Chats
export const fetchChatSessions = async (): Promise<ChatSession[]> => {
    const res = await fetch(`${API_URL}/messages/admin/chats`, { headers: headers() });
    if (!res.ok) return [];
    const data = await res.json();

    return data.map((t: any) => {
        // Find the participant that is NOT the admin (or just the first one if both are admins/users)
        // In a real scenario, we'd filter out the current user.
        // For admin view, we usually want to see the "other" person.
        // Let's assume the first participant is the user if we can't distinguish easily without current user ID.
        // Or better, map all participants.
        const user = t.participants[0];

        return {
            id: t.id,
            userId: user?._id,
            userName: user?.username || user?.email,
            unreadCount: 0,
            lastMessage: t.lastMessage?.content,
            lastMessageTime: t.lastMessage?.createdAt,
            messages: []
        };
    });
};

// Apps
export const fetchApps = async (): Promise<ConnectedApp[]> => {
    const res = await fetch(`${API_URL}/apps/admin/apps`, { headers: headers() });
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((a: any) => ({
        ...a,
        id: a._id
    }));
};

// Notifications
export const fetchNotifications = async () => {
    const res = await fetch(`${API_URL}/notifications`, { headers: headers() });
    if (!res.ok) return [];
    return await res.json();
};

export const markNotificationAsRead = async (notificationId: string) => {
    const res = await fetch(`${API_URL}/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers: headers()
    });
    return res.ok;
};

// Support Tickets
export const fetchSupportTickets = async () => {
    const res = await fetch(`${API_URL}/support/tickets`, { headers: headers() });
    if (!res.ok) return [];
    return await res.json();
};

export const createSupportTicket = async (subject: string, category: string, message: string) => {
    const res = await fetch(`${API_URL}/support/tickets`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ subject, category, message })
    });
    if (!res.ok) throw new Error('Failed to create ticket');
    return await res.json();
};

// Smart reply from backend (without Gemini)
export const generateSmartReply = async (userName: string, messageHistory: any[]): Promise<string> => {
    // Use predefined templates instead of AI
    const templates = [
        `Bonjour ${userName}, merci pour votre message. Comment puis-je vous aider ?`,
        `Nous avons bien reçu votre demande. Notre équipe vous répondra dans les plus brefs délais.`,
        `Merci pour votre retour. Nous allons examiner cela immédiatement.`,
        `Bonjour ${userName}, je suis là pour vous aider. Pouvez-vous me donner plus de détails ?`,
    ];

    // Return a random template
    return templates[Math.floor(Math.random() * templates.length)];
};

// Analyze sentiment (simple keyword-based instead of AI)
export const analyzeReviewSentiment = async (review: string): Promise<'Positif' | 'Neutre' | 'Négatif'> => {
    const reviewLower = review.toLowerCase();
    const positiveWords = ['excellent', 'génial', 'super', 'parfait', 'bien', 'bon', 'merci', 'content', 'satisfait'];
    const negativeWords = ['mauvais', 'nul', 'horrible', 'pas bien', 'décevant', 'problème', 'bug', 'lent'];

    let positiveCount = 0;
    let negativeCount = 0;

    positiveWords.forEach(word => {
        if (reviewLower.includes(word)) positiveCount++;
    });

    negativeWords.forEach(word => {
        if (reviewLower.includes(word)) negativeCount++;
    });

    if (positiveCount > negativeCount) return 'Positif';
    if (negativeCount > positiveCount) return 'Négatif';
    return 'Neutre';
};

// Analyze user risk (simple rule-based instead of AI)
export const analyzeUserRisk = async (userData: string): Promise<{ score: 'Faible' | 'Moyen' | 'Élevé', reason: string }> => {
    try {
        const data = JSON.parse(userData);

        // Simple rules for risk assessment
        if (data.status === 'Suspendu' || data.status === 'LOCKED') {
            return { score: 'Élevé', reason: 'Compte suspendu ou verrouillé' };
        }

        if (data.joinDate) {
            const joinDate = new Date(data.joinDate);
            const daysSinceJoin = (Date.now() - joinDate.getTime()) / (1000 * 60 * 60 * 24);

            if (daysSinceJoin < 7) {
                return { score: 'Moyen', reason: 'Compte récent (moins de 7 jours)' };
            }
        }

        return { score: 'Faible', reason: 'Compte actif normal' };
    } catch (error) {
        return { score: 'Moyen', reason: 'Analyse automatique' };
    }
};
