const chalk = require('chalk');
const fs = require('fs-extra');
const path = require('path');
const express = require('express');
const open = require('open');
const os = require('os');
const boxen = require('boxen');

// Import existing modules
const { runAnalytics } = require('./analytics');
const { startChatsMobile } = require('./chats-mobile');
const { runPluginDashboard } = require('./plugin-dashboard');
const { runHealthCheck } = require('./health-check');

// Import new orchestration monitor
const OrchestrationMonitor = require('./orchestration/OrchestrationMonitor');

/**
 * Unified Governance Dashboard
 * Central command center for all Claude Code monitoring and orchestration
 */
class GovernanceDashboard {
  constructor(options = {}) {
    this.options = options;
    this.verbose = options.verbose || false;
    this.port = options.port || 3000;
    this.app = express();
    this.httpServer = null;

    // Initialize orchestration monitor
    this.orchestrationMonitor = new OrchestrationMonitor({
      verbose: this.verbose
    });

    // Track sub-services
    this.services = {
      analytics: null,
      chatsMobile: null,
      pluginDashboard: null,
      orchestration: this.orchestrationMonitor
    };
  }

  /**
   * Log messages only if verbose mode is enabled
   */
  log(level, message, ...args) {
    if (!this.verbose) return;

    switch (level) {
      case 'error':
        console.error(message, ...args);
        break;
      case 'warn':
        console.warn(message, ...args);
        break;
      case 'info':
      default:
        console.log(message, ...args);
        break;
    }
  }

  /**
   * Initialize the unified dashboard
   */
  async initialize() {
    console.log(chalk.blue('🚀 Initializing Claude Command Center...'));
    console.log('');

    try {
      // Setup Express middleware
      this.setupMiddleware();

      // Setup routes
      await this.setupRoutes();

      // Initialize orchestration monitor
      await this.orchestrationMonitor.initialize();

      this.log('info', chalk.green('✅ Command Center initialized successfully'));
    } catch (error) {
      console.error(chalk.red('❌ Failed to initialize Command Center:'), error);
      throw error;
    }
  }

  /**
   * Setup Express middleware
   */
  setupMiddleware() {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // CORS
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      next();
    });

    // Logging middleware (only in verbose mode)
    if (this.verbose) {
      this.app.use((req, res, next) => {
        this.log('info', chalk.gray(`${req.method} ${req.path}`));
        next();
      });
    }
  }

  /**
   * Setup routes for unified dashboard
   */
  async setupRoutes() {
    // Main dashboard route
    this.app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, 'governance-web', 'index.html'));
    });

    // Static files for governance UI
    this.app.use('/governance/static', express.static(path.join(__dirname, 'governance-web')));

    // Mount orchestration routes
    this.app.use('/governance/api', this.orchestrationMonitor.router);

    // Governance UI page
    this.app.get('/governance', (req, res) => {
      res.sendFile(path.join(__dirname, 'governance-web', 'governance.html'));
    });

    // Analytics integration (proxy to analytics server if running)
    this.app.get('/analytics', (req, res) => {
      res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Analytics Dashboard</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
              padding: 40px;
              background: #0a0e27;
              color: #fff;
            }
            .message {
              background: #1a1f3a;
              padding: 20px;
              border-radius: 8px;
              border-left: 4px solid #00d9ff;
            }
            .button {
              background: #00d9ff;
              color: #0a0e27;
              padding: 10px 20px;
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-weight: bold;
              text-decoration: none;
              display: inline-block;
              margin-top: 10px;
            }
          </style>
        </head>
        <body>
          <div class="message">
            <h2>📊 Analytics Dashboard</h2>
            <p>The analytics dashboard runs on port 3333.</p>
            <p>Start it separately with: <code>cct --analytics</code></p>
            <a href="http://localhost:3333" class="button" target="_blank">Open Analytics (if running)</a>
            <a href="/" class="button">Back to Command Center</a>
          </div>
        </body>
        </html>
      `);
    });

    // Similar pages for other services
    this.app.get('/mobile', (req, res) => {
      res.send(this.createServicePage('Mobile Chats', 9876, 'chats-mobile'));
    });

    this.app.get('/plugins', (req, res) => {
      res.send(this.createServicePage('Plugin Dashboard', 3336, 'plugin-dashboard'));
    });

    // API endpoints
    this.app.get('/api/status', async (req, res) => {
      const status = await this.getSystemStatus();
      res.json(status);
    });

    this.app.get('/api/services', (req, res) => {
      res.json({
        analytics: { port: 3333, running: false },
        mobile: { port: 9876, running: false },
        plugins: { port: 3336, running: false },
        governance: { port: this.port, running: true }
      });
    });
  }

  /**
   * Create a service page template
   */
  createServicePage(serviceName, port, cliCommand) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${serviceName}</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            padding: 40px;
            background: #0a0e27;
            color: #fff;
          }
          .message {
            background: #1a1f3a;
            padding: 20px;
            border-radius: 8px;
            border-left: 4px solid #00d9ff;
          }
          .button {
            background: #00d9ff;
            color: #0a0e27;
            padding: 10px 20px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-weight: bold;
            text-decoration: none;
            display: inline-block;
            margin-top: 10px;
            margin-right: 10px;
          }
          code {
            background: #0a0e27;
            padding: 4px 8px;
            border-radius: 4px;
            font-family: 'Monaco', 'Courier New', monospace;
          }
        </style>
      </head>
      <body>
        <div class="message">
          <h2>${serviceName}</h2>
          <p>This service runs on port ${port}.</p>
          <p>Start it separately with: <code>cct --${cliCommand}</code></p>
          <a href="http://localhost:${port}" class="button" target="_blank">Open ${serviceName} (if running)</a>
          <a href="/" class="button">Back to Command Center</a>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Get system status
   */
  async getSystemStatus() {
    const status = {
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      orchestrations: await this.orchestrationMonitor.getOrchestrationsSummary(),
      services: {
        governance: true,
        analytics: false,
        mobile: false,
        plugins: false
      }
    };

    return status;
  }

  /**
   * Start the unified dashboard server
   */
  async start() {
    return new Promise((resolve, reject) => {
      try {
        this.httpServer = this.app.listen(this.port, () => {
          console.log('');
          console.log(boxen(
            chalk.bold.cyan('🎮 Claude Command Center\n\n') +
            chalk.white(`Dashboard: ${chalk.green(`http://localhost:${this.port}`)}\n`) +
            chalk.white(`Governance: ${chalk.green(`http://localhost:${this.port}/governance`)}\n\n`) +
            chalk.gray('Press Ctrl+C to stop'),
            {
              padding: 1,
              margin: 1,
              borderStyle: 'round',
              borderColor: 'cyan'
            }
          ));

          console.log(chalk.cyan('\n📡 Available Services:'));
          console.log(chalk.gray('  • Governance Dashboard (integrated)'));
          console.log(chalk.gray('  • Analytics Dashboard (port 3333, run separately)'));
          console.log(chalk.gray('  • Mobile Chats (port 9876, run separately)'));
          console.log(chalk.gray('  • Plugin Dashboard (port 3336, run separately)'));
          console.log('');

          // Auto-open browser if not disabled
          if (!this.options.noBrowser) {
            this.log('info', chalk.gray('Opening browser...'));
            open(`http://localhost:${this.port}`).catch(() => {
              this.log('warn', chalk.yellow('Could not open browser automatically'));
            });
          }

          resolve();
        });

        // Handle server errors
        this.httpServer.on('error', (error) => {
          if (error.code === 'EADDRINUSE') {
            console.error(chalk.red(`❌ Port ${this.port} is already in use`));
            console.log(chalk.yellow('💡 Try a different port: --port 3001'));
          } else {
            console.error(chalk.red('❌ Server error:'), error.message);
          }
          reject(error);
        });

        // Handle graceful shutdown
        process.on('SIGINT', () => this.shutdown());
        process.on('SIGTERM', () => this.shutdown());

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    console.log('');
    console.log(chalk.yellow('\n🛑 Shutting down Command Center...'));

    if (this.httpServer) {
      this.httpServer.close(() => {
        console.log(chalk.green('✅ Server stopped'));
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  }
}

/**
 * Run the governance dashboard
 */
async function runGovernanceDashboard(options = {}) {
  try {
    const dashboard = new GovernanceDashboard(options);
    await dashboard.initialize();
    await dashboard.start();
  } catch (error) {
    console.error(chalk.red('❌ Failed to start Governance Dashboard:'), error);
    process.exit(1);
  }
}

module.exports = {
  GovernanceDashboard,
  runGovernanceDashboard
};
