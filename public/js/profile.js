async function loadProfile(userId) {
  try {
    const response = await fetch(`${API_BASE_URL}/users/${userId}`, {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      profileUser = data.data;
      displayProfile(profileUser);
    } else {
      showNotification('Failed to load profile', 'error');
      setTimeout(() => window.location.href = '/feed.html', 2000);
    }
  } catch (error) {
    console.error('Load profile error:', error);
    showNotification('Error loading profile', 'error');
    setTimeout(() => window.location.href = '/feed.html', 2000);
  }
}

function displayProfile(user) {
  document.getElementById('profile-name').textContent = user.full_name || 'User';
  document.getElementById('profile-username').textContent = `@${user.username}`;
  document.getElementById('profile-bio').textContent = user.bio || 'No bio yet';
  document.getElementById('profile-avatar').src = `/uploads/profiles/${user.profile_image}`;
  document.getElementById('profile-avatar').onerror = function() {
    this.src = '/uploads/profiles/default-profile.png';
  };
  
  document.getElementById('posts-count').textContent = user.posts_count || 0;
  document.getElementById('followers-count').textContent = user.followers_count || 0;
  document.getElementById('following-count').textContent = user.following_count || 0;
  
  const actionsContainer = document.getElementById('profile-actions');
  
  if (currentUser && user.user_id === currentUser.user_id) {
    actionsContainer.innerHTML = `
      <button class="btn btn-primary" onclick="openEditModal()">Edit Profile</button>
    `;
  } else {
    const followBtnClass = user.is_following ? 'btn-secondary' : 'btn-primary';
    const followBtnText = user.is_following ? 'Unfollow' : 'Follow';
    
    actionsContainer.innerHTML = `
      <button class="btn ${followBtnClass}" id="follow-btn" onclick="toggleFollow(${user.user_id}, this)">
        ${followBtnText}
      </button>
    `;
  }
  
  document.title = `${user.full_name} (@${user.username}) - Rizz`;
}

async function toggleFollow(userId, button) {
  const isFollowing = button.textContent.trim() === 'Unfollow';
  
  button.disabled = true;
  button.textContent = isFollowing ? 'Unfollowing...' : 'Following...';
  
  try {
    const response = await fetch(`${API_BASE_URL}/users/${userId}/follow`, {
      method: isFollowing ? 'DELETE' : 'POST',
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      if (isFollowing) {
        button.textContent = 'Follow';
        button.className = 'btn btn-primary';
        const count = parseInt(document.getElementById('followers-count').textContent) || 0;
        document.getElementById('followers-count').textContent = Math.max(0, count - 1);
        showNotification('Unfollowed successfully', 'success');
      } else {
        button.textContent = 'Unfollow';
        button.className = 'btn btn-secondary';
        const count = parseInt(document.getElementById('followers-count').textContent) || 0;
        document.getElementById('followers-count').textContent = count + 1;
        showNotification('Followed successfully', 'success');
      }
    } else {
      showNotification(data.message || 'Failed to update follow status', 'error');
    }
  } catch (error) {
    console.error('Toggle follow error:', error);
    showNotification('Failed to update follow status', 'error');
  } finally {
    button.disabled = false;
  }
}

async function updateProfile(profileData) {
  try {
    const response = await fetch(`${API_BASE_URL}/users/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(profileData)
    });
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Update profile error:', error);
    return { success: false, message: 'Failed to update profile' };
  }
}

async function uploadProfileImage(imageFile) {
  const formData = new FormData();
  formData.append('image', imageFile);
  
  try {
    const response = await fetch(`${API_BASE_URL}/users/profile/image`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      body: formData
    });
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Upload profile image error:', error);
    return { success: false, message: 'Failed to upload image' };
  }
}
