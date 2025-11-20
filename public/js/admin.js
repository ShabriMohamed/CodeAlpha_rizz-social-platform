async function loadDashboard() {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/dashboard`, {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      displayDashboardStats(data.data);
    } else {
      showNotification('Failed to load dashboard', 'error');
    }
  } catch (error) {
    console.error('Load dashboard error:', error);
    showNotification('Error loading dashboard', 'error');
  }
  
  loadAllUsers();
  loadAllPosts();
}

function displayDashboardStats(data) {
  document.getElementById('total-users').textContent = data.stats.total_users || 0;
  document.getElementById('total-posts').textContent = data.stats.total_posts || 0;
  document.getElementById('total-comments').textContent = data.stats.total_comments || 0;
  document.getElementById('total-likes').textContent = data.stats.total_likes || 0;
  
  const recentUsersContainer = document.getElementById('recent-users');
  if (data.recentUsers && data.recentUsers.length > 0) {
    recentUsersContainer.innerHTML = data.recentUsers.map(user => `
      <div style="padding: 12px; border-bottom: 1px solid var(--mc-gray-200); transition: background 0.15s;" onmouseover="this.style.backgroundColor='var(--mc-gray-50)'" onmouseout="this.style.backgroundColor='transparent'">
        <div style="font-weight: 600; font-size: 15px;">${escapeHtml(user.full_name)}</div>
        <div style="font-size: 13px; color: var(--mc-gray-500);">@${escapeHtml(user.username)}</div>
        <div style="font-size: 12px; color: var(--mc-gray-400); margin-top: 4px;">${formatTimestamp(user.created_at)}</div>
      </div>
    `).join('');
  } else {
    recentUsersContainer.innerHTML = '<p style="color: var(--mc-gray-500); padding: 1rem; text-align: center;">No recent users</p>';
  }
  
  const recentPostsContainer = document.getElementById('recent-posts');
  if (data.recentPosts && data.recentPosts.length > 0) {
    recentPostsContainer.innerHTML = data.recentPosts.map(post => `
      <div style="padding: 12px; border-bottom: 1px solid var(--mc-gray-200); transition: background 0.15s;" onmouseover="this.style.backgroundColor='var(--mc-gray-50)'" onmouseout="this.style.backgroundColor='transparent'">
        <div style="font-weight: 600; font-size: 14px;">@${escapeHtml(post.username)}</div>
        <div style="font-size: 13px; color: var(--mc-gray-700); margin-top: 4px;">${escapeHtml(post.content.substring(0, 100))}${post.content.length > 100 ? '...' : ''}</div>
        <div style="font-size: 12px; color: var(--mc-gray-400); margin-top: 4px;">${formatTimestamp(post.created_at)}</div>
      </div>
    `).join('');
  } else {
    recentPostsContainer.innerHTML = '<p style="color: var(--mc-gray-500); padding: 1rem; text-align: center;">No recent posts</p>';
  }
}

async function loadAllUsers() {
  const container = document.getElementById('all-users');
  showLoading(container);
  
  try {
    const response = await fetch(`${API_BASE_URL}/admin/users?limit=50`, {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      displayAllUsers(data.data.users, container);
    } else {
      container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 2rem;">Failed to load users</p>';
    }
  } catch (error) {
    console.error('Load all users error:', error);
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 2rem;">Error loading users</p>';
  }
}

function displayAllUsers(users, container) {
  if (users.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 2rem;">No users found</p>';
    return;
  }
  
  container.innerHTML = `
    <div style="overflow-x: auto;">
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="border-bottom: 2px solid var(--mc-black); background: var(--mc-gray-50);">
            <th style="padding: 12px; text-align: left; font-weight: 600;">Username</th>
            <th style="padding: 12px; text-align: left; font-weight: 600;">Full Name</th>
            <th style="padding: 12px; text-align: left; font-weight: 600;">Email</th>
            <th style="padding: 12px; text-align: center; font-weight: 600;">Status</th>
            <th style="padding: 12px; text-align: center; font-weight: 600;">Admin</th>
            <th style="padding: 12px; text-align: center; font-weight: 600;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${users.map(user => `
            <tr style="border-bottom: 1px solid var(--mc-gray-200); transition: background 0.15s;" onmouseover="this.style.backgroundColor='var(--mc-gray-50)'" onmouseout="this.style.backgroundColor='transparent'">
              <td style="padding: 12px;">@${escapeHtml(user.username)}</td>
              <td style="padding: 12px;">${escapeHtml(user.full_name)}</td>
              <td style="padding: 12px;">${escapeHtml(user.email)}</td>
              <td style="padding: 12px; text-align: center;">
                <span style="padding: 4px 12px; border-radius: 4px; font-size: 12px; font-weight: 600; background: ${user.is_active ? 'var(--mc-black)' : 'var(--mc-gray-400)'}; color: var(--mc-white);">
                  ${user.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td style="padding: 12px; text-align: center;">${user.is_admin ? 'Yes' : 'No'}</td>
              <td style="padding: 12px; text-align: center;">
                <button class="btn btn-outline" style="padding: 6px 16px; font-size: 13px;" onclick="toggleUserStatus(${user.user_id})">
                  ${user.is_active ? 'Deactivate' : 'Activate'}
                </button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function loadAllPosts() {
  const container = document.getElementById('all-posts');
  showLoading(container);
  
  try {
    const response = await fetch(`${API_BASE_URL}/admin/posts?limit=50`, {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      displayAllPosts(data.data.posts, container);
    } else {
      container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 2rem;">Failed to load posts</p>';
    }
  } catch (error) {
    console.error('Load all posts error:', error);
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 2rem;">Error loading posts</p>';
  }
}

function displayAllPosts(posts, container) {
  if (posts.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 2rem;">No posts found</p>';
    return;
  }
  
  container.innerHTML = `
    <div style="overflow-x: auto;">
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="border-bottom: 2px solid var(--mc-black); background: var(--mc-gray-50);">
            <th style="padding: 12px; text-align: left; font-weight: 600;">Author</th>
            <th style="padding: 12px; text-align: left; font-weight: 600;">Content</th>
            <th style="padding: 12px; text-align: center; font-weight: 600;">Likes</th>
            <th style="padding: 12px; text-align: center; font-weight: 600;">Comments</th>
            <th style="padding: 12px; text-align: center; font-weight: 600;">Status</th>
            <th style="padding: 12px; text-align: center; font-weight: 600;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${posts.map(post => `
            <tr style="border-bottom: 1px solid var(--mc-gray-200); transition: background 0.15s;" onmouseover="this.style.backgroundColor='var(--mc-gray-50)'" onmouseout="this.style.backgroundColor='transparent'">
              <td style="padding: 12px;">@${escapeHtml(post.username)}</td>
              <td style="padding: 12px; max-width: 300px;">
                <div style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                  ${escapeHtml(post.content.substring(0, 100))}${post.content.length > 100 ? '...' : ''}
                </div>
              </td>
              <td style="padding: 12px; text-align: center;">${post.likes_count || 0}</td>
              <td style="padding: 12px; text-align: center;">${post.comments_count || 0}</td>
              <td style="padding: 12px; text-align: center;">
                <span style="padding: 4px 12px; border-radius: 4px; font-size: 12px; font-weight: 600; background: ${post.is_active ? 'var(--mc-black)' : 'var(--mc-gray-400)'}; color: var(--mc-white);">
                  ${post.is_active ? 'Active' : 'Deleted'}
                </span>
              </td>
              <td style="padding: 12px; text-align: center;">
                ${post.is_active ? `
                  <button class="btn btn-outline" style="padding: 6px 16px; font-size: 13px;" onclick="adminDeletePost(${post.post_id})">
                    Delete
                  </button>
                ` : '-'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function toggleUserStatus(userId) {
  if (!confirm('Are you sure you want to change this user\'s status?')) {
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}/admin/users/${userId}/toggle`, {
      method: 'PUT',
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      showNotification('User status updated successfully', 'success');
      loadAllUsers();
      loadDashboard();
    } else {
      showNotification(data.message || 'Failed to update user status', 'error');
    }
  } catch (error) {
    console.error('Toggle user status error:', error);
    showNotification('Failed to update user status', 'error');
  }
}

async function adminDeletePost(postId) {
  if (!confirm('Are you sure you want to delete this post? This action cannot be undone.')) {
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}/admin/posts/${postId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      showNotification('Post deleted successfully', 'success');
      loadAllPosts();
      loadDashboard();
    } else {
      showNotification(data.message || 'Failed to delete post', 'error');
    }
  } catch (error) {
    console.error('Admin delete post error:', error);
    showNotification('Failed to delete post', 'error');
  }
}
