const fs = require('fs');
const https = require('https');
const express = require('express');
const path = require('path');
const session = require('express-session');
const flash = require('connect-flash');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { initialize } = require('./db');
const scheduler = require('./services/scheduler');

// Initialize database
initialize();

const app = express();

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(session({
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: process.env.NODE_ENV === 'production', httpOnly: true, maxAge: 24 * 60 * 60 * 1000 },
}));
app.use(flash());
app.use(express.static(path.join(__dirname, 'public')));

// Make flash available to all views via a render wrapper
const origRender = app.response.render;
app.use((req, res, next) => {
  const originalRender = res.render.bind(res);
  res.render = function (view, options = {}) {
    // For views that aren't the layout itself, wrap in layout
    if (view !== 'layout') {
      const viewOptions = { ...options, flash: req.flash() };
      // Render the view content first, then inject into layout
      app.render(view, viewOptions, (err, content) => {
        if (err) return next(err);
        originalRender('layout', {
          title: options.title || 'iBack',
          content,
          flash: viewOptions.flash,
        });
      });
    } else {
      originalRender(view, options);
    }
  };
  next();
});

// Routes
app.use('/', require('./routes/dashboard'));
app.use('/accounts', require('./routes/accounts'));
app.use('/storage', require('./routes/storage'));
app.use('/schedules', require('./routes/schedules'));
app.use('/backups', require('./routes/backups'));
app.use('/restores', require('./routes/restores'));
app.use('/alerts', require('./routes/alerts'));

// 404
app.use((req, res) => {
  res.status(404).render('layout', {
    title: 'Not Found',
    content: '<div class="text-center py-12"><h1 class="text-4xl font-bold text-gray-400">404</h1><p class="mt-2 text-gray-500">Page not found</p><a href="/" class="mt-4 inline-block text-indigo-600 hover:text-indigo-500">Go Home</a></div>',
    flash: {},
  });
});

// Error handler
app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).render('layout', {
    title: 'Error',
    content: '<div class="text-center py-12"><h1 class="text-4xl font-bold text-red-400">500</h1><p class="mt-2 text-gray-500">Something went wrong</p><a href="/" class="mt-4 inline-block text-indigo-600 hover:text-indigo-500">Go Home</a></div>',
    flash: {},
  });
});

// Start server
const keyPath = path.join(__dirname, '..', 'server.key');
const certPath = path.join(__dirname, '..', 'server.crt');

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  const sslOptions = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
  https.createServer(sslOptions, app).listen(config.port, () => {
    console.log(`iBack running at https://localhost:${config.port}`);
    scheduler.start();
  });
} else {
  app.listen(config.port, () => {
    console.log(`iBack running at http://localhost:${config.port}`);
    scheduler.start();
  });
}

// Graceful shutdown
process.on('SIGTERM', () => {
  scheduler.stop();
  process.exit(0);
});

process.on('SIGINT', () => {
  scheduler.stop();
  process.exit(0);
});
