const axios = require('axios');
const crypto = require('crypto');

// ==================== CONFIGURATION ====================
const config = {
    // OAuth Providers
    google: {
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/auth/google/callback'
    },
    facebook: {
        appId: process.env.FACEBOOK_APP_ID,
        appSecret: process.env.FACEBOOK_APP_SECRET,
        redirectUri: process.env.FACEBOOK_REDIRECT_URI || 'http://localhost:3001/auth/facebook/callback'
    },
    apple: {
        clientId: process.env.APPLE_CLIENT_ID,
        teamId: process.env.APPLE_TEAM_ID,
        keyId: process.env.APPLE_KEY_ID,
        privateKey: process.env.APPLE_PRIVATE_KEY
    },
    
    // Payment Providers
    stripe: {
        secretKey: process.env.STRIPE_SECRET_KEY,
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY
    },
    paypal: {
        clientId: process.env.PAYPAL_CLIENT_ID,
        clientSecret: process.env.PAYPAL_CLIENT_SECRET,
        mode: process.env.PAYPAL_MODE || 'sandbox'
    },
    
    // SMS Provider
    twilio: {
        accountSid: process.env.TWILIO_ACCOUNT_SID,
        authToken: process.env.TWILIO_AUTH_TOKEN,
        phoneNumber: process.env.TWILIO_PHONE_NUMBER
    },
    
    // Push Notifications
    firebase: {
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL
    },
    
    // Maps
    googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_API_KEY
    }
};

// ==================== OAUTH PROVIDERS ====================

class GoogleOAuth {
    static getAuthUrl(state) {
        const params = new URLSearchParams({
            client_id: config.google.clientId,
            redirect_uri: config.google.redirectUri,
            response_type: 'code',
            scope: 'email profile',
            state,
            access_type: 'offline',
            prompt: 'consent'
        });
        return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
    }
    
    static async getTokens(code) {
        const response = await axios.post('https://oauth2.googleapis.com/token', {
            client_id: config.google.clientId,
            client_secret: config.google.clientSecret,
            code,
            grant_type: 'authorization_code',
            redirect_uri: config.google.redirectUri
        });
        return response.data;
    }
    
    static async getUserInfo(accessToken) {
        const response = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        return {
            id: response.data.id,
            email: response.data.email,
            name: response.data.name,
            firstName: response.data.given_name,
            lastName: response.data.family_name,
            avatar: response.data.picture,
            provider: 'google'
        };
    }
}

class FacebookOAuth {
    static getAuthUrl(state) {
        const params = new URLSearchParams({
            client_id: config.facebook.appId,
            redirect_uri: config.facebook.redirectUri,
            state,
            scope: 'email,public_profile'
        });
        return `https://www.facebook.com/v18.0/dialog/oauth?${params}`;
    }
    
    static async getTokens(code) {
        const response = await axios.get('https://graph.facebook.com/v18.0/oauth/access_token', {
            params: {
                client_id: config.facebook.appId,
                client_secret: config.facebook.appSecret,
                redirect_uri: config.facebook.redirectUri,
                code
            }
        });
        return response.data;
    }
    
    static async getUserInfo(accessToken) {
        const response = await axios.get('https://graph.facebook.com/me', {
            params: {
                fields: 'id,email,name,first_name,last_name,picture.type(large)',
                access_token: accessToken
            }
        });
        return {
            id: response.data.id,
            email: response.data.email,
            name: response.data.name,
            firstName: response.data.first_name,
            lastName: response.data.last_name,
            avatar: response.data.picture?.data?.url,
            provider: 'facebook'
        };
    }
}

// ==================== PAYMENT PROVIDERS ====================

class StripePayment {
    constructor() {
        if (config.stripe.secretKey) {
            this.stripe = require('stripe')(config.stripe.secretKey);
        }
    }
    
    async createCustomer(email, name, metadata = {}) {
        return await this.stripe.customers.create({
            email,
            name,
            metadata
        });
    }
    
    async createPaymentIntent(amount, currency = 'eur', customerId, metadata = {}) {
        return await this.stripe.paymentIntents.create({
            amount: Math.round(amount * 100), // Convert to cents
            currency,
            customer: customerId,
            metadata,
            automatic_payment_methods: { enabled: true }
        });
    }
    
    async createSetupIntent(customerId) {
        return await this.stripe.setupIntents.create({
            customer: customerId,
            payment_method_types: ['card']
        });
    }
    
    async chargeCustomer(customerId, amount, paymentMethodId, description) {
        return await this.stripe.paymentIntents.create({
            amount: Math.round(amount * 100),
            currency: 'eur',
            customer: customerId,
            payment_method: paymentMethodId,
            off_session: true,
            confirm: true,
            description
        });
    }
    
    async refund(paymentIntentId, amount = null) {
        const params = { payment_intent: paymentIntentId };
        if (amount) params.amount = Math.round(amount * 100);
        return await this.stripe.refunds.create(params);
    }
    
    async getPaymentMethods(customerId) {
        return await this.stripe.paymentMethods.list({
            customer: customerId,
            type: 'card'
        });
    }
    
    async deletePaymentMethod(paymentMethodId) {
        return await this.stripe.paymentMethods.detach(paymentMethodId);
    }
    
    verifyWebhookSignature(payload, signature) {
        return this.stripe.webhooks.constructEvent(
            payload,
            signature,
            config.stripe.webhookSecret
        );
    }
}

class PayPalPayment {
    constructor() {
        this.baseUrl = config.paypal.mode === 'live'
            ? 'https://api-m.paypal.com'
            : 'https://api-m.sandbox.paypal.com';
    }
    
    async getAccessToken() {
        const auth = Buffer.from(
            `${config.paypal.clientId}:${config.paypal.clientSecret}`
        ).toString('base64');
        
        const response = await axios.post(
            `${this.baseUrl}/v1/oauth2/token`,
            'grant_type=client_credentials',
            {
                headers: {
                    Authorization: `Basic ${auth}`,
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            }
        );
        return response.data.access_token;
    }
    
    async createOrder(amount, currency = 'EUR', description) {
        const accessToken = await this.getAccessToken();
        
        const response = await axios.post(
            `${this.baseUrl}/v2/checkout/orders`,
            {
                intent: 'CAPTURE',
                purchase_units: [{
                    amount: {
                        currency_code: currency,
                        value: amount.toFixed(2)
                    },
                    description
                }]
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        return response.data;
    }
    
    async captureOrder(orderId) {
        const accessToken = await this.getAccessToken();
        
        const response = await axios.post(
            `${this.baseUrl}/v2/checkout/orders/${orderId}/capture`,
            {},
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        return response.data;
    }
}

// ==================== SMS SERVICE ====================

class TwilioSMS {
    constructor() {
        if (config.twilio.accountSid && config.twilio.authToken) {
            this.client = require('twilio')(
                config.twilio.accountSid,
                config.twilio.authToken
            );
        }
    }
    
    async sendSMS(to, body) {
        if (!this.client) {
            console.warn('Twilio non configuré');
            return null;
        }
        
        return await this.client.messages.create({
            body,
            from: config.twilio.phoneNumber,
            to
        });
    }
    
    async sendVerificationCode(to) {
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        await this.sendSMS(to, `Votre code de vérification ScootRent est: ${code}`);
        return code;
    }
}

// ==================== PUSH NOTIFICATIONS ====================

class FirebasePush {
    constructor() {
        if (config.firebase.projectId) {
            const admin = require('firebase-admin');
            if (!admin.apps.length) {
                admin.initializeApp({
                    credential: admin.credential.cert({
                        projectId: config.firebase.projectId,
                        privateKey: config.firebase.privateKey?.replace(/\\n/g, '\n'),
                        clientEmail: config.firebase.clientEmail
                    })
                });
            }
            this.messaging = admin.messaging();
        }
    }
    
    async sendToDevice(token, notification, data = {}) {
        if (!this.messaging) return null;
        
        return await this.messaging.send({
            token,
            notification,
            data,
            android: {
                priority: 'high',
                notification: {
                    sound: 'default',
                    channelId: 'scootrent_notifications'
                }
            },
            apns: {
                payload: {
                    aps: {
                        sound: 'default',
                        badge: 1
                    }
                }
            }
        });
    }
    
    async sendToMultiple(tokens, notification, data = {}) {
        if (!this.messaging || !tokens.length) return null;
        
        return await this.messaging.sendEachForMulticast({
            tokens,
            notification,
            data
        });
    }
    
    async sendToTopic(topic, notification, data = {}) {
        if (!this.messaging) return null;
        
        return await this.messaging.send({
            topic,
            notification,
            data
        });
    }
}

// ==================== MAPS SERVICE ====================

class GoogleMapsService {
    static async geocode(address) {
        const response = await axios.get(
            'https://maps.googleapis.com/maps/api/geocode/json',
            {
                params: {
                    address,
                    key: config.googleMaps.apiKey
                }
            }
        );
        
        if (response.data.results.length > 0) {
            const result = response.data.results[0];
            return {
                lat: result.geometry.location.lat,
                lng: result.geometry.location.lng,
                formattedAddress: result.formatted_address
            };
        }
        return null;
    }
    
    static async reverseGeocode(lat, lng) {
        const response = await axios.get(
            'https://maps.googleapis.com/maps/api/geocode/json',
            {
                params: {
                    latlng: `${lat},${lng}`,
                    key: config.googleMaps.apiKey
                }
            }
        );
        
        if (response.data.results.length > 0) {
            return response.data.results[0].formatted_address;
        }
        return null;
    }
    
    static async getDistance(origin, destination) {
        const response = await axios.get(
            'https://maps.googleapis.com/maps/api/distancematrix/json',
            {
                params: {
                    origins: `${origin.lat},${origin.lng}`,
                    destinations: `${destination.lat},${destination.lng}`,
                    key: config.googleMaps.apiKey
                }
            }
        );
        
        const element = response.data.rows[0]?.elements[0];
        if (element?.status === 'OK') {
            return {
                distance: element.distance,
                duration: element.duration
            };
        }
        return null;
    }
}

// ==================== EXPORTS ====================

module.exports = {
    // OAuth
    GoogleOAuth,
    FacebookOAuth,
    
    // Payments
    StripePayment: new StripePayment(),
    PayPalPayment: new PayPalPayment(),
    
    // SMS
    TwilioSMS: new TwilioSMS(),
    
    // Push
    FirebasePush: new FirebasePush(),
    
    // Maps
    GoogleMapsService,
    
    // Config (for client-side keys)
    getPublicConfig: () => ({
        google: { clientId: config.google.clientId },
        facebook: { appId: config.facebook.appId },
        stripe: { publishableKey: config.stripe.publishableKey },
        googleMaps: { apiKey: config.googleMaps.apiKey }
    })
};
