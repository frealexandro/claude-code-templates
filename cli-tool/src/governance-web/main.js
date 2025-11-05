// Claude Command Center - Main Dashboard Script

let refreshInterval;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
  console.log('Claude Command Center initialized');
  loadDashboardData();
  startAutoRefresh();
});

// Load dashboard data
async function loadDashboardData() {
  try {
    // Get orchestrations summary
    const summaryResponse = await fetch('/governance/api/orchestrations/summary');
    const summary = await summaryResponse.json();

    updateStats(summary);
    updateRecentActivity(summary.recentActivity || []);

  } catch (error) {
    console.error('Error loading dashboard data:', error);
    showError('Failed to load dashboard data');
  }
}

// Update statistics
function updateStats(summary) {
  // Total orchestrations
  const totalOrchestrations = summary.totalOrchestrations || 0;
  document.getElementById('total-orchestrations').textContent = totalOrchestrations;

  // Total tasks
  const totalTasks = summary.totalTasks || 0;
  document.getElementById('total-tasks').textContent = totalTasks;

  // Active agents
  const activeAgents = summary.activeAgents?.length || 0;
  document.getElementById('active-agents').textContent = activeAgents;

  // Completed tasks
  const completedTasks = summary.statusDistribution?.completed || 0;
  document.getElementById('completed-tasks').textContent = completedTasks;
}

// Update recent activity
function updateRecentActivity(activities) {
  const activityList = document.getElementById('recent-activity');

  if (!activities || activities.length === 0) {
    activityList.innerHTML = '<p class="empty-state">No recent activity</p>';
    return;
  }

  activityList.innerHTML = activities.map(activity => `
    <div class="activity-item">
      <strong>${activity.projectName}</strong>
      <span class="activity-time">${formatDate(activity.updatedAt)}</span>
    </div>
  `).join('');
}

// Check if a service is running
async function checkService(port, serviceName) {
  try {
    const response = await fetch(`http://localhost:${port}`, {
      method: 'GET',
      mode: 'no-cors'
    });

    // With no-cors, we can't read the response, but if no error thrown, service is up
    alert(`✅ ${serviceName} is running on port ${port}\n\nClick "Open" to access it.`);
  } catch (error) {
    alert(`❌ ${serviceName} is not running on port ${port}\n\nStart all services with: npx claude-code-templates@latest --all`);
  }
}

// Format date
function formatDate(dateString) {
  if (!dateString) return '--';
  const date = new Date(dateString);
  const now = new Date();
  const diff = now - date;

  // Less than 1 minute
  if (diff < 60000) {
    return 'Just now';
  }

  // Less than 1 hour
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  }

  // Less than 24 hours
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  }

  // More than 24 hours
  const days = Math.floor(diff / 86400000);
  return `${days} day${days !== 1 ? 's' : ''} ago`;
}

// Show error message
function showError(message) {
  console.error(message);
  // You can implement a toast notification here
}

// Auto-refresh
function startAutoRefresh() {
  // Refresh every 30 seconds
  refreshInterval = setInterval(() => {
    loadDashboardData();
  }, 30000);
}

// Cleanup
window.addEventListener('beforeunload', () => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
});
