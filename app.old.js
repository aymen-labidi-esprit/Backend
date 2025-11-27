const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./config/swagger.json');
const dbConfig = require('./config/db.json');

const { verifierToken } = require('./utils/securite');
const Message = require('./models/message');
const Thread = require('./models/thread');

// Routes
const userRoutes = require('./routes/userRoutes');
const trottinetteRoutes = require('./routes/trottinette');
const locationRoutes = require('./routes/location');
const messageRoutes = require('./routes/messageRoutes');
const avisRoutes = require('./routes/avisRoutes');
const appsRoutes = require('./routes/appsRoutes');
const adminDashboardRoutes = require('./routes/adminDashboardRoutes');
const testRoutes = require('./routes/test');
const notificationRoutes = require('./routes/notificationRoutes');
const supportRoutes = require('./routes/supportRoutes');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Make io globally accessible for notifications
app.set('io', io);
global.io = io;

// Middleware
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3001'],
  credentials: true
}));
app.use(express.json());

// Database Connection
mongoose.connect(dbConfig.url)
  .then(() => console.log('Connecté à MongoDB'))
  .catch(err => console.error('Erreur de connexion MongoDB:', err));

// Swagger
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Routes
app.use('/user', userRoutes);
app.use('/trottinette', trottinetteRoutes);
app.use('/location', locationRoutes);
app.use('/messages', messageRoutes);
app.use('/avis', avisRoutes);
app.use('/apps', appsRoutes);
app.use('/admin/dashboard', adminDashboardRoutes);
app.use('/test', testRoutes);
app.use('/notifications', notificationRoutes);
app.use('/support', supportRoutes);

// Socket.io Logic
io.on('connection', (socket) => {
  console.log('Nouveau client connecté:', socket.id);

  socket.on('auth', (token) => {
    const user = verifierToken(token);
    if (user) {
      socket.user = user;
      socket.join(user.id);
      console.log(`Utilisateur authentifié: ${user.username} (${user.id})`);
    } else {
      socket.disconnect();
    }
  });

  socket.on('send_message', async (data) => {
    if (!socket.user) return;

    try {
      const { receiverId, content } = data;

      if (!content || !content.trim()) return;

      // Find or create thread
      let thread = await Thread.findOne({
        participants: { $all: [socket.user.id, receiverId] }
      });

      if (!thread) {
        thread = new Thread({
          participants: [socket.user.id, receiverId]
        });
        await thread.save();
      }

      const newMessage = new Message({
        sender: socket.user.id,
        receiver: receiverId,
        content: content.trim(),
        thread: thread._id
      });

      await newMessage.save();

      // Update thread last message
      thread.lastMessage = newMessage._id;
      thread.updatedAt = Date.now();
      await thread.save();

      const messagePayload = {
        ...newMessage.toObject(),
        sender: { _id: socket.user.id, username: socket.user.username }
      };

      // Emit to receiver's room (using their user ID)
      io.to(receiverId).emit('receive_message', messagePayload);
      // Emit back to sender (in case they have multiple tabs/devices)
      socket.emit('receive_message', messagePayload);

    } catch (error) {
      console.error('Erreur send_message:', error);
    }
  });

  socket.on('typing', (data) => {
    if (!socket.user) return;
    const { to, isTyping } = data;
    io.to(to).emit('typing', { from: socket.user.id, isTyping });
  });

  socket.on('disconnect', () => {
    console.log('Client déconnecté:', socket.id);
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    statusCode: 500,
    message: 'Erreur interne du serveur',
    details: process.env.NODE_ENV === 'development' ? [err.message] : []
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
  console.log(`Documentation Swagger: http://localhost:${PORT}/docs`);
});

module.exports = app;
