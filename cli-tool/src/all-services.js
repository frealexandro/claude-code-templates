const chalk = require('chalk');
const { spawn } = require('child_process');
const boxen = require('boxen');
const open = require('open');

/**
 * Launch all Claude Code services simultaneously
 * - Command Center (Governance) on port 3000
 * - Analytics Dashboard on port 3333
 * - Mobile Chats on port 9876
 * - Plugin Dashboard on port 3336
 */

class AllServices {
  constructor(options = {}) {
    this.options = options;
    this.verbose = options.verbose || false;
    this.processes = [];
    this.services = [
      {
        name: 'Command Center',
        port: 3000,
        script: './src/governance-dashboard.js',
        icon: '🎮',
        url: 'http://localhost:3000'
      },
      {
        name: 'Analytics',
        port: 3333,
        script: './src/analytics.js',
        icon: '📊',
        url: 'http://localhost:3333'
      },
      {
        name: 'Mobile Chats',
        port: 9876,
        script: './src/chats-mobile.js',
        icon: '💬',
        url: 'http://localhost:9876'
      },
      {
        name: 'Plugins',
        port: 3336,
        script: './src/plugin-dashboard.js',
        icon: '🔌',
        url: 'http://localhost:3336'
      }
    ];
  }

  async start() {
    console.clear();
    console.log(chalk.blue('🚀 Starting All Claude Code Services...'));
    console.log('');

    // Start each service
    for (const service of this.services) {
      this.startService(service);
      // Small delay between starts
      await this.sleep(500);
    }

    // Wait a bit for all to initialize
    await this.sleep(3000);

    // Display status
    this.displayStatus();

    // Open Command Center in browser
    if (!this.options.noBrowser) {
      await this.sleep(1000);
      open('http://localhost:3000').catch(() => {
        console.log(chalk.yellow('Could not open browser automatically'));
      });
    }

    // Handle shutdown
    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());

    // Keep process alive
    return new Promise(() => {});
  }

  startService(service) {
    console.log(chalk.gray(`  ${service.icon} Starting ${service.name} on port ${service.port}...`));

    // Determine which function to call based on service
    let functionName;
    if (service.name === 'Command Center') functionName = 'runGovernanceDashboard';
    else if (service.name === 'Analytics') functionName = 'runAnalytics';
    else if (service.name === 'Mobile Chats') functionName = 'startChatsMobile';
    else if (service.name === 'Plugins') functionName = 'runPluginDashboard';

    const child = spawn('node', [
      '-e',
      `const { ${functionName} } = require('${service.script}');
       ${functionName}({ port: ${service.port}, verbose: false, noBrowser: true });`
    ], {
      stdio: this.verbose ? 'inherit' : 'pipe',
      detached: false
    });

    child.on('error', (error) => {
      console.error(chalk.red(`❌ ${service.name} failed to start:`), error.message);
    });

    child.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        console.log(chalk.yellow(`⚠️  ${service.name} exited with code ${code}`));
      }
    });

    this.processes.push({ service, child });
  }

  displayStatus() {
    console.log('');
    console.log(boxen(
      chalk.bold.green('✅ All Services Running\n\n') +
      this.services.map(s =>
        `${s.icon} ${chalk.cyan(s.name.padEnd(15))} ${chalk.green(s.url)}`
      ).join('\n') +
      '\n\n' +
      chalk.gray('Press Ctrl+C to stop all services'),
      {
        padding: 1,
        margin: 1,
        borderStyle: 'round',
        borderColor: 'green'
      }
    ));

    console.log(chalk.cyan('\n🌟 Quick Access:'));
    console.log(chalk.gray('  • Command Center (Main Hub): ') + chalk.underline('http://localhost:3000'));
    console.log(chalk.gray('  • Governance Dashboard:      ') + chalk.underline('http://localhost:3000/governance'));
    console.log('');
  }

  async shutdown() {
    console.log('');
    console.log(chalk.yellow('\n🛑 Shutting down all services...'));

    for (const { service, child } of this.processes) {
      try {
        console.log(chalk.gray(`  Stopping ${service.name}...`));
        child.kill('SIGTERM');
      } catch (error) {
        console.error(chalk.red(`  Error stopping ${service.name}:`), error.message);
      }
    }

    // Wait for processes to clean up
    await this.sleep(1000);

    console.log(chalk.green('✅ All services stopped'));
    process.exit(0);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Run all services
 */
async function runAllServices(options = {}) {
  try {
    const allServices = new AllServices(options);
    await allServices.start();
  } catch (error) {
    console.error(chalk.red('❌ Failed to start services:'), error);
    process.exit(1);
  }
}

module.exports = {
  AllServices,
  runAllServices
};
