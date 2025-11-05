const fs = require('fs-extra');
const path = require('path');
const express = require('express');
const chalk = require('chalk');
const yaml = require('js-yaml');
const chokidar = require('chokidar');

/**
 * OrchestrationMonitor
 * Monitors and manages task orchestrations across multiple projects
 */
class OrchestrationMonitor {
  constructor(options = {}) {
    this.options = options;
    this.verbose = options.verbose || false;
    this.router = express.Router();
    this.orchestrations = new Map();
    this.watchers = [];
    this.projectRoots = options.projectRoots || [process.cwd()];

    this.setupRoutes();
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
   * Initialize the orchestration monitor
   */
  async initialize() {
    this.log('info', chalk.blue('🔧 Initializing Orchestration Monitor...'));

    try {
      // Scan for existing orchestrations
      await this.scanOrchestrations();

      // Setup file watchers
      this.setupFileWatchers();

      this.log('info', chalk.green('✅ Orchestration Monitor initialized'));
      this.log('info', chalk.gray(`Found ${this.orchestrations.size} orchestration(s)`));
    } catch (error) {
      console.error(chalk.red('❌ Failed to initialize Orchestration Monitor:'), error);
      throw error;
    }
  }

  /**
   * Setup Express routes
   */
  setupRoutes() {
    // Get all orchestrations
    this.router.get('/orchestrations', async (req, res) => {
      try {
        const orchestrations = await this.getOrchestrations();
        res.json(orchestrations);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get orchestration summary
    this.router.get('/orchestrations/summary', async (req, res) => {
      try {
        const summary = await this.getOrchestrationsSummary();
        res.json(summary);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get tasks by status
    this.router.get('/tasks/:status', async (req, res) => {
      try {
        const tasks = await this.getTasksByStatus(req.params.status);
        res.json(tasks);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get specific task
    this.router.get('/task/:taskId', async (req, res) => {
      try {
        const task = await this.getTask(req.params.taskId);
        if (task) {
          res.json(task);
        } else {
          res.status(404).json({ error: 'Task not found' });
        }
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Move task to different status
    this.router.post('/task/:taskId/move', async (req, res) => {
      try {
        const { newStatus } = req.body;
        const result = await this.moveTask(req.params.taskId, newStatus);
        res.json(result);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Assign task to agent
    this.router.post('/task/:taskId/assign', async (req, res) => {
      try {
        const { agent } = req.body;
        const result = await this.assignTask(req.params.taskId, agent);
        res.json(result);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get active agents
    this.router.get('/agents/active', async (req, res) => {
      try {
        const agents = await this.getActiveAgents();
        res.json(agents);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });
  }

  /**
   * Scan all project roots for orchestrations
   */
  async scanOrchestrations() {
    this.orchestrations.clear();

    for (const projectRoot of this.projectRoots) {
      const orchestrationDir = path.join(projectRoot, 'task-orchestration');

      if (!(await fs.pathExists(orchestrationDir))) {
        this.log('info', chalk.gray(`No orchestrations found in ${projectRoot}`));
        continue;
      }

      await this.scanOrchestrationDirectory(orchestrationDir, projectRoot);
    }
  }

  /**
   * Scan a specific orchestration directory
   */
  async scanOrchestrationDirectory(orchestrationDir, projectRoot) {
    try {
      const dateDirs = await fs.readdir(orchestrationDir);

      for (const dateDir of dateDirs) {
        const datePath = path.join(orchestrationDir, dateDir);
        const stats = await fs.stat(datePath);

        if (!stats.isDirectory()) continue;

        // Each date directory can have multiple projects
        const projectDirs = await fs.readdir(datePath);

        for (const projectDir of projectDirs) {
          const projectPath = path.join(datePath, projectDir);
          const projectStats = await fs.stat(projectPath);

          if (!projectStats.isDirectory()) continue;

          // Load this orchestration
          await this.loadOrchestration(projectPath, dateDir, projectDir, projectRoot);
        }
      }
    } catch (error) {
      this.log('error', chalk.red('Error scanning orchestration directory:'), error.message);
    }
  }

  /**
   * Load a single orchestration
   */
  async loadOrchestration(orchestrationPath, date, projectName, projectRoot) {
    try {
      const trackerFile = path.join(orchestrationPath, 'TASK-STATUS-TRACKER.yaml');
      const masterFile = path.join(orchestrationPath, 'MASTER-COORDINATION.md');

      if (!(await fs.pathExists(trackerFile))) {
        this.log('warn', chalk.yellow(`No tracker file found in ${orchestrationPath}`));
        return;
      }

      // Read tracker file
      const trackerContent = await fs.readFile(trackerFile, 'utf8');
      const tracker = yaml.load(trackerContent);

      // Read master coordination if exists
      let masterCoordination = null;
      if (await fs.pathExists(masterFile)) {
        masterCoordination = await fs.readFile(masterFile, 'utf8');
      }

      // Load all tasks
      const tasks = await this.loadTasks(orchestrationPath);

      const orchestrationId = `${date}_${projectName}`;

      const orchestration = {
        id: orchestrationId,
        date,
        projectName,
        projectRoot,
        path: orchestrationPath,
        tracker,
        masterCoordination,
        tasks,
        createdAt: tracker.created_at || null,
        updatedAt: tracker.last_updated || new Date().toISOString()
      };

      this.orchestrations.set(orchestrationId, orchestration);
      this.log('info', chalk.green(`Loaded orchestration: ${orchestrationId}`));

    } catch (error) {
      this.log('error', chalk.red(`Error loading orchestration from ${orchestrationPath}:`), error.message);
    }
  }

  /**
   * Load all tasks from an orchestration
   */
  async loadTasks(orchestrationPath) {
    const tasks = [];
    const tasksDir = path.join(orchestrationPath, 'tasks');

    if (!(await fs.pathExists(tasksDir))) {
      return tasks;
    }

    const statuses = ['todos', 'in_progress', 'on_hold', 'qa', 'completed'];

    for (const status of statuses) {
      const statusDir = path.join(tasksDir, status);

      if (!(await fs.pathExists(statusDir))) {
        continue;
      }

      const taskFiles = await fs.readdir(statusDir);

      for (const taskFile of taskFiles) {
        if (!taskFile.startsWith('TASK-')) continue;

        const taskPath = path.join(statusDir, taskFile);
        const taskContent = await fs.readFile(taskPath, 'utf8');

        // Parse task metadata from markdown
        const taskData = this.parseTaskFile(taskContent, taskPath, status);
        tasks.push(taskData);
      }
    }

    return tasks;
  }

  /**
   * Parse a task file
   */
  parseTaskFile(content, filePath, status) {
    const lines = content.split('\n');
    const task = {
      id: null,
      title: '',
      description: '',
      status,
      assignedAgent: null,
      dependencies: [],
      blocks: [],
      priority: 'medium',
      type: 'feature',
      estimatedHours: null,
      actualHours: null,
      startedAt: null,
      completedAt: null,
      path: filePath,
      content
    };

    // Extract task ID from filename
    const filename = path.basename(filePath);
    const idMatch = filename.match(/TASK-(\d+)/);
    if (idMatch) {
      task.id = `TASK-${idMatch[1]}`;
    }

    // Parse task content (simple markdown parsing)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Title (first heading)
      if (line.startsWith('# ') && !task.title) {
        task.title = line.substring(2).trim();
        // Remove task ID from title if present
        task.title = task.title.replace(/TASK-\d+:\s*/, '');
      }

      // Metadata
      if (line.startsWith('**Agent:**')) {
        task.assignedAgent = line.replace('**Agent:**', '').trim();
      }
      if (line.startsWith('**Priority:**')) {
        task.priority = line.replace('**Priority:**', '').trim().toLowerCase();
      }
      if (line.startsWith('**Type:**')) {
        task.type = line.replace('**Type:**', '').trim().toLowerCase();
      }
      if (line.startsWith('**Estimated:**')) {
        const hours = line.match(/(\d+\.?\d*)\s*hours?/i);
        if (hours) task.estimatedHours = parseFloat(hours[1]);
      }
      if (line.startsWith('**Dependencies:**')) {
        const deps = line.replace('**Dependencies:**', '').trim();
        if (deps && deps !== 'None') {
          task.dependencies = deps.split(',').map(d => d.trim());
        }
      }
    }

    // Extract description (content between title and metadata)
    const descriptionStart = content.indexOf('\n') + 1;
    const metadataStart = content.indexOf('**Agent:**');
    if (metadataStart > 0) {
      task.description = content.substring(descriptionStart, metadataStart).trim();
    } else {
      task.description = content.substring(descriptionStart).trim();
    }

    return task;
  }

  /**
   * Setup file watchers for real-time updates
   */
  setupFileWatchers() {
    for (const projectRoot of this.projectRoots) {
      const orchestrationDir = path.join(projectRoot, 'task-orchestration');

      const watcher = chokidar.watch(orchestrationDir, {
        ignored: /(^|[\/\\])\../,
        persistent: true,
        ignoreInitial: true
      });

      watcher
        .on('add', (filePath) => this.handleFileChange('add', filePath))
        .on('change', (filePath) => this.handleFileChange('change', filePath))
        .on('unlink', (filePath) => this.handleFileChange('unlink', filePath));

      this.watchers.push(watcher);
      this.log('info', chalk.gray(`Watching: ${orchestrationDir}`));
    }
  }

  /**
   * Handle file system changes
   */
  async handleFileChange(event, filePath) {
    this.log('info', chalk.gray(`File ${event}: ${filePath}`));

    // Re-scan orchestrations on any change
    await this.scanOrchestrations();
  }

  /**
   * Get all orchestrations
   */
  async getOrchestrations() {
    return Array.from(this.orchestrations.values()).map(orch => ({
      id: orch.id,
      date: orch.date,
      projectName: orch.projectName,
      projectRoot: orch.projectRoot,
      taskCount: orch.tasks.length,
      statusDistribution: this.getStatusDistribution(orch.tasks),
      activeAgents: this.getActiveAgentsForOrchestration(orch),
      createdAt: orch.createdAt,
      updatedAt: orch.updatedAt
    }));
  }

  /**
   * Get orchestrations summary
   */
  async getOrchestrationsSummary() {
    const orchestrations = Array.from(this.orchestrations.values());
    const allTasks = orchestrations.flatMap(o => o.tasks);

    return {
      totalOrchestrations: orchestrations.length,
      totalTasks: allTasks.length,
      statusDistribution: this.getStatusDistribution(allTasks),
      activeAgents: await this.getActiveAgents(),
      recentActivity: this.getRecentActivity(orchestrations)
    };
  }

  /**
   * Get status distribution
   */
  getStatusDistribution(tasks) {
    const distribution = {
      todos: 0,
      in_progress: 0,
      on_hold: 0,
      qa: 0,
      completed: 0
    };

    tasks.forEach(task => {
      if (distribution.hasOwnProperty(task.status)) {
        distribution[task.status]++;
      }
    });

    return distribution;
  }

  /**
   * Get active agents for a specific orchestration
   */
  getActiveAgentsForOrchestration(orchestration) {
    const activeAgents = [];
    const inProgressTasks = orchestration.tasks.filter(t => t.status === 'in_progress');

    inProgressTasks.forEach(task => {
      if (task.assignedAgent) {
        activeAgents.push({
          taskId: task.id,
          agent: task.assignedAgent,
          taskTitle: task.title,
          orchestrationId: orchestration.id
        });
      }
    });

    return activeAgents;
  }

  /**
   * Get all active agents across all orchestrations
   */
  async getActiveAgents() {
    const agents = [];

    for (const orchestration of this.orchestrations.values()) {
      const orchAgents = this.getActiveAgentsForOrchestration(orchestration);
      agents.push(...orchAgents);
    }

    return agents;
  }

  /**
   * Get recent activity
   */
  getRecentActivity(orchestrations) {
    return orchestrations
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 5)
      .map(o => ({
        orchestrationId: o.id,
        projectName: o.projectName,
        updatedAt: o.updatedAt
      }));
  }

  /**
   * Get tasks by status
   */
  async getTasksByStatus(status) {
    const allTasks = [];

    for (const orchestration of this.orchestrations.values()) {
      const tasks = orchestration.tasks.filter(t => t.status === status);
      tasks.forEach(task => {
        task.orchestrationId = orchestration.id;
        task.projectName = orchestration.projectName;
      });
      allTasks.push(...tasks);
    }

    return allTasks;
  }

  /**
   * Get a specific task by ID
   */
  async getTask(taskId) {
    for (const orchestration of this.orchestrations.values()) {
      const task = orchestration.tasks.find(t => t.id === taskId);
      if (task) {
        return {
          ...task,
          orchestrationId: orchestration.id,
          projectName: orchestration.projectName
        };
      }
    }
    return null;
  }

  /**
   * Move a task to a different status
   */
  async moveTask(taskId, newStatus) {
    const task = await this.getTask(taskId);

    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    const validStatuses = ['todos', 'in_progress', 'on_hold', 'qa', 'completed'];
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Invalid status: ${newStatus}`);
    }

    // Get orchestration
    const orchestration = this.orchestrations.get(task.orchestrationId);
    if (!orchestration) {
      throw new Error(`Orchestration ${task.orchestrationId} not found`);
    }

    // Move file physically
    const oldPath = task.path;
    const tasksDir = path.dirname(path.dirname(oldPath));
    const newPath = path.join(tasksDir, newStatus, path.basename(oldPath));

    await fs.move(oldPath, newPath, { overwrite: true });

    // Update tracker
    await this.updateTracker(orchestration, taskId, newStatus);

    this.log('info', chalk.green(`Moved ${taskId} to ${newStatus}`));

    // Re-scan to update cache
    await this.scanOrchestrations();

    return {
      success: true,
      taskId,
      oldStatus: task.status,
      newStatus,
      newPath
    };
  }

  /**
   * Assign a task to an agent
   */
  async assignTask(taskId, agent) {
    const task = await this.getTask(taskId);

    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    // Update task file
    const updatedContent = task.content.replace(
      /\*\*Agent:\*\*.*/,
      `**Agent:** ${agent}`
    );

    if (updatedContent === task.content) {
      // No Agent field found, add it
      const lines = task.content.split('\n');
      lines.splice(2, 0, `\n**Agent:** ${agent}`);
      await fs.writeFile(task.path, lines.join('\n'), 'utf8');
    } else {
      await fs.writeFile(task.path, updatedContent, 'utf8');
    }

    this.log('info', chalk.green(`Assigned ${taskId} to ${agent}`));

    // Re-scan to update cache
    await this.scanOrchestrations();

    return {
      success: true,
      taskId,
      agent
    };
  }

  /**
   * Update the TASK-STATUS-TRACKER.yaml
   */
  async updateTracker(orchestration, taskId, newStatus) {
    const trackerFile = path.join(orchestration.path, 'TASK-STATUS-TRACKER.yaml');

    if (!(await fs.pathExists(trackerFile))) {
      this.log('warn', chalk.yellow(`Tracker file not found: ${trackerFile}`));
      return;
    }

    const trackerContent = await fs.readFile(trackerFile, 'utf8');
    const tracker = yaml.load(trackerContent);

    // Update task status in tracker
    if (tracker.tasks && Array.isArray(tracker.tasks)) {
      const taskEntry = tracker.tasks.find(t => t.id === taskId);
      if (taskEntry) {
        taskEntry.status = newStatus;
        taskEntry.updated_at = new Date().toISOString();
      }
    }

    // Update last_updated timestamp
    tracker.last_updated = new Date().toISOString();

    // Write back to file
    const updatedContent = yaml.dump(tracker);
    await fs.writeFile(trackerFile, updatedContent, 'utf8');
  }

  /**
   * Cleanup watchers
   */
  async cleanup() {
    for (const watcher of this.watchers) {
      await watcher.close();
    }
    this.watchers = [];
  }
}

module.exports = OrchestrationMonitor;
