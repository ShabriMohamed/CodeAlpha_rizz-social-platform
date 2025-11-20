let socket = null;
let currentUser = null;

function initializeSocket() {
  if (socket && socket.connected) return;
  
  socket = io('http://localhost:3000', {
    transports: ['websocket', 'polling'],
    upgrade: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 3,
    timeout: 10000
  });
  
  socket.on('connect', function() {
    console.log('[SOCKET] Connected');
    if (currentUser && currentUser.user_id) {
      socket.emit('authenticate', currentUser.user_id);
      updateNotificationBadge();
    } else {
      getCurrentUser().then(function(user) {
        if (user) {
          currentUser = user;
          socket.emit('authenticate', user.user_id);
          updateNotificationBadge();
        }
      }).catch(function(err) {
        console.error('[SOCKET] Auth error:', err);
      });
    }
  });
  
  socket.on('notification', function(data) {
    if (data && data.message) {
      showNotification(data.message, data.type || 'info');
      updateNotificationBadge();
    }
  });
  
  socket.on('newPost', function(post) {
    if (window.location.pathname.includes('feed.html') && typeof loadFeed === 'function') {
      loadFeed();
    }
  });
  
  socket.on('disconnect', function(reason) {
    console.log('[SOCKET] Disconnected:', reason);
  });
  
  socket.on('connect_error', function(error) {
    console.error('[SOCKET] Connection error:', error);
  });
  
  socket.on('error', function(error) {
    console.error('[SOCKET] Error:', error);
  });
}

function showNotification(message, type) {
  if (!message) return;
  type = type || 'info';
  
  const container = document.getElementById('notification-container') || createNotificationContainer();
  const notification = document.createElement('div');
  notification.className = 'alert alert-' + type;
  notification.textContent = message;
  
  container.appendChild(notification);
  
  setTimeout(function() {
    notification.style.transition = 'all 0.3s';
    notification.style.opacity = '0';
    notification.style.transform = 'translateX(100%)';
    setTimeout(function() {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 300);
  }, 4000);
}

function createNotificationContainer() {
  const container = document.createElement('div');
  container.id = 'notification-container';
  document.body.appendChild(container);
  return container;
}

function updateNotificationBadge() {
  const badge = document.getElementById('notification-badge');
  if (!badge) return;
  
  fetch(API_BASE_URL + '/notifications/unread-count', {
    headers: getAuthHeaders()
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (data.success && data.data && data.data.count > 0) {
      badge.textContent = data.data.count > 99 ? '99+' : data.data.count;
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }
  })
  .catch(function(err) {
    console.error('[BADGE] Error:', err);
  });
}

function formatTimestamp(timestamp) {
  if (!timestamp) return '';
  
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;
    
    if (diff < minute) {
      return 'Just now';
    } else if (diff < hour) {
      return Math.floor(diff / minute) + 'm ago';
    } else if (diff < day) {
      return Math.floor(diff / hour) + 'h ago';
    } else if (diff < 7 * day) {
      return Math.floor(diff / day) + 'd ago';
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  } catch (e) {
    return '';
  }
}

function showLoading(element) {
  if (!element) return;
  element.innerHTML = '<div class="loading-spinner"></div>';
}

function hideLoading(element) {
  if (!element) return;
  const spinner = element.querySelector('.loading-spinner');
  if (spinner) spinner.remove();
}

function showError(message, containerId) {
  containerId = containerId || 'error-container';
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '<div class="alert alert-error">' + escapeHtml(message) + '</div>';
  setTimeout(function() { container.innerHTML = ''; }, 5000);
}

function showSuccess(message, containerId) {
  containerId = containerId || 'success-container';
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '<div class="alert alert-success">' + escapeHtml(message) + '</div>';
  setTimeout(function() { container.innerHTML = ''; }, 3000);
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function openLightbox(src) {
  if (!src) return;
  
  const overlay = document.createElement('div');
  overlay.className = 'lightbox-overlay';
  overlay.innerHTML = '<img src="' + src + '" class="lightbox-img" alt="Full size">';
  
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
      setTimeout(function() {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 300);
    }
  });
  
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  setTimeout(function() { overlay.classList.add('active'); }, 10);
}

document.addEventListener('DOMContentLoaded', function() {
  if (typeof isAuthenticated === 'function' && isAuthenticated()) {
    if (typeof getCurrentUser === 'function') {
      getCurrentUser().then(function(user) {
        if (user) {
          currentUser = user;
          initializeSocket();
        }
      }).catch(function(err) {
        console.error('[MAIN] Error:', err);
      });
    }
  }
});

window.addEventListener('beforeunload', function() {
  if (socket && socket.connected) {
    socket.disconnect();
  }
});
