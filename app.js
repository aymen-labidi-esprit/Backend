const http = require('http')
const express = require('express')
const mongo = require('mongoose')
const swaggerDocument = require('./config/swagger.json')

const SWAGGER_UI_CSS = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui.css'
const SWAGGER_UI_BUNDLE = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui-bundle.js'
const SWAGGER_UI_PRESET = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui-standalone-preset.js'

const dbconnection = require('./config/db.json')

mongo.connect(dbconnection.url)
  .then(() => console.log('database conectée'))
  .catch(err => {
    console.error(err);
  });


const testRouter = require('./routes/test')
const userRouter = require('./routes/userRoutes')



const app = express()
const cors = require('cors')
app.use(cors())
app.use(express.json())
app.use('/test', testRouter)
app.use('/user', userRouter)
app.use('/scooter', require('./routes/scooter'))
app.use('/rental', require('./routes/rental'))

app.get('/swagger.json', (req, res) => {
  res.json(swaggerDocument)
})

app.get('/docs', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8"/>
    <title>Documentation Swagger</title>
    <link rel="stylesheet" type="text/css" href="${SWAGGER_UI_CSS}"/>
    <style>
      body {
        margin: 0;
        padding: 0;
      }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="${SWAGGER_UI_BUNDLE}"></script>
    <script src="${SWAGGER_UI_PRESET}"></script>
    <script>
      window.onload = () => {
        const ui = SwaggerUIBundle({
          url: '/swagger.json',
          dom_id: '#swagger-ui',
          presets: [
            SwaggerUIBundle.presets.apis,
            SwaggerUIStandalonePreset
          ],
          layout: 'BaseLayout',
          docExpansion: 'list'
        })
        window.ui = ui
      }
    </script>
  </body>
</html>`)
})

const server = http.createServer(app)
const { Server } = require("socket.io");
const io = new Server(server, {
  cors: {
    origin: "*", // Allow all origins for simplicity in this project
    methods: ["GET", "POST"]
  }
});

const Message = require('./models/message');

io.on('connection', (socket) => {
  console.log('a user connected: ' + socket.id);

  socket.on('join', (userId) => {
    socket.join(userId);
    console.log(`User ${userId} joined room ${userId}`);
  });

  socket.on('sendMessage', async (data) => {
    try {
      const { sender, receiver, content } = data;
      const newMessage = new Message({ sender, receiver, content });
      await newMessage.save();

      // Emit to receiver
      io.to(receiver).emit('receiveMessage', newMessage);
      // Emit back to sender for confirmation/update
      io.to(sender).emit('receiveMessage', newMessage);
    } catch (error) {
      console.error('Error sending message:', error);
    }
  });

  socket.on('disconnect', () => {
    console.log('user disconnected');
  });
});

server.listen(3000, () => {
  console.log("server run on port 3000");
});
