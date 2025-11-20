async function loadFeed() {
  const container = document.getElementById('feed-container');
  showLoading(container);
  
  try {
    const response = await fetch(API_BASE_URL + '/posts/feed?page=1&limit=10', {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      displayPosts(data.data, container);
    } else {
      container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 3rem;">Failed to load feed</p>';
    }
  } catch (error) {
    console.error('[FEED ERROR]', error);
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 3rem;">Error loading feed</p>';
  }
}

async function loadUserPosts(userId) {
  const container = document.getElementById('user-posts');
  showLoading(container);
  
  try {
    const response = await fetch(API_BASE_URL + '/posts/user/' + userId, {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      displayPosts(data.data, container);
    } else {
      container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 3rem;">No posts yet</p>';
    }
  } catch (error) {
    console.error('[USER POSTS ERROR]', error);
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 3rem;">Error loading posts</p>';
  }
}

function displayPosts(posts, container) {
  if (posts.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 3rem;">No posts to display yet</p>';
    return;
  }
  
  container.innerHTML = posts.map(function(post) {
    let mediaUrls = [];
    
    try {
      if (post.media_urls) {
        mediaUrls = typeof post.media_urls === 'string' ? JSON.parse(post.media_urls) : post.media_urls;
      } else if (post.image_url) {
        const imageUrl = post.image_url.startsWith('/') ? post.image_url : '/uploads/posts/' + post.image_url;
        mediaUrls = [{ type: 'image', url: imageUrl, originalName: post.image_url }];
      }
    } catch (e) {
      console.error('[PARSE ERROR]', e);
    }
    
    const isOwner = currentUser && post.user_id === currentUser.user_id;
    
    return '<div class="post-card" data-post-id="' + post.post_id + '">' +
      '<div class="post-header">' +
        '<img src="/uploads/profiles/' + post.profile_image + '" ' +
             'alt="' + escapeHtml(post.full_name) + '" ' +
             'class="post-avatar" ' +
             'onclick="window.location.href=\'/profile.html?id=' + post.user_id + '\'" ' +
             'onerror="this.src=\'/uploads/profiles/default-profile.png\'">' +
        '<div class="post-author-info">' +
          '<div class="post-author-name">' +
            '<a href="/profile.html?id=' + post.user_id + '">' + escapeHtml(post.full_name) + '</a>' +
          '</div>' +
          '<div class="post-timestamp">@' + escapeHtml(post.username) + ' · ' + formatTimestamp(post.created_at) + '</div>' +
        '</div>' +
        (isOwner ? '<button class="btn btn-outline" style="margin-left: auto;" onclick="deletePost(' + post.post_id + ')">Delete</button>' : '') +
      '</div>' +
      '<div class="post-content">' +
        '<div class="post-text">' + escapeHtml(post.content) + '</div>' +
        createMediaGallery(mediaUrls) +
      '</div>' +
      '<div class="post-actions">' +
        '<button class="action-btn ' + (post.is_liked ? 'active' : '') + '" onclick="toggleLike(' + post.post_id + ', this)">' +
          '<span>' + (post.is_liked ? 'Liked' : 'Like') + '</span>' +
          '<span>(' + (post.likes_count || 0) + ')</span>' +
        '</button>' +
        '<button class="action-btn" onclick="openCommentModal(' + post.post_id + ')">' +
          '<span>Comment</span>' +
          '<span>(' + (post.comments_count || 0) + ')</span>' +
        '</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function createMediaGallery(mediaUrls) {
  if (!mediaUrls || mediaUrls.length === 0) return '';
  
  const gridClass = mediaUrls.length === 1 ? 'single' : mediaUrls.length === 2 ? 'double' : 'grid';
  
  return '<div class="post-media-gallery ' + gridClass + '">' +
    mediaUrls.map(function(item, index) {
      if (!item || !item.url) return '';
      const mediaPath = item.url;
      
      if (item.type === 'image') {
        return '<div class="post-gallery-item" onclick="openLightbox(\'' + mediaPath + '\')">' +
                 '<img src="' + mediaPath + '" ' +
                      'class="post-gallery-thumb" ' +
                      'alt="Post media ' + (index + 1) + '" ' +
                      'loading="lazy" ' +
                      'onerror="this.parentElement.style.display=\'none\';">' +
               '</div>';
      } else if (item.type === 'video') {
        return '<div class="post-gallery-item">' +
                 '<video src="' + mediaPath + '" ' +
                        'class="post-gallery-thumb" ' +
                        'controls ' +
                        'preload="metadata" ' +
                        'onerror="this.parentElement.style.display=\'none\';"></video>' +
               '</div>';
      }
      return '';
    }).join('') +
  '</div>';
}

async function toggleLike(postId, button) {
  if (button.disabled) return;
  
  const isLiked = button.classList.contains('active');
  button.disabled = true;
  
  try {
    const response = await fetch(API_BASE_URL + '/posts/' + postId + '/like', {
      method: isLiked ? 'DELETE' : 'POST',
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      const textSpan = button.querySelector('span:first-child');
      const countSpan = button.querySelector('span:last-child');
      const currentCount = parseInt(countSpan.textContent.match(/\d+/)[0]) || 0;
      
      if (isLiked) {
        button.classList.remove('active');
        textSpan.textContent = 'Like';
        countSpan.textContent = '(' + Math.max(0, currentCount - 1) + ')';
      } else {
        button.classList.add('active');
        textSpan.textContent = 'Liked';
        countSpan.textContent = '(' + (currentCount + 1) + ')';
      }
    } else {
      showNotification(data.message || 'Failed to update like', 'error');
    }
  } catch (error) {
    console.error('[LIKE ERROR]', error);
    showNotification('Failed to update like', 'error');
  } finally {
    setTimeout(function() { button.disabled = false; }, 500);
  }
}

async function deletePost(postId) {
  if (!confirm('Are you sure you want to delete this post?')) return;
  
  try {
    const response = await fetch(API_BASE_URL + '/posts/' + postId, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success) {
      showNotification('Post deleted successfully', 'success');
      if (window.location.pathname.includes('feed.html')) {
        loadFeed();
      } else if (window.location.pathname.includes('profile.html')) {
        const urlParams = new URLSearchParams(window.location.search);
        const userId = urlParams.get('id');
        if (userId) loadUserPosts(userId);
      }
    } else {
      showNotification(data.message || 'Failed to delete post', 'error');
    }
  } catch (error) {
    console.error('[DELETE ERROR]', error);
    showNotification('Failed to delete post', 'error');
  }
}

async function loadComments(postId) {
  const container = document.getElementById('comments-container');
  container.innerHTML = '<div class="loading-spinner"></div>';
  
  try {
    const response = await fetch(API_BASE_URL + '/comments/post/' + postId, {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    
    if (data.success && data.data.length > 0) {
      displayComments(data.data, container);
    } else {
      container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 1.5rem;">No comments yet. Be the first to comment!</p>';
    }
  } catch (error) {
    console.error('[COMMENTS ERROR]', error);
    container.innerHTML = '<p style="text-align: center; color: var(--mc-gray-500); padding: 1.5rem;">Error loading comments</p>';
  }
}

function displayComments(comments, container) {
  container.innerHTML = comments.map(function(comment) {
    return '<div class="comment-item">' +
             '<div style="display: flex; align-items: flex-start; gap: 12px;">' +
               '<img src="/uploads/profiles/' + (comment.profile_image || 'default-profile.png') + '" ' +
                    'alt="' + escapeHtml(comment.full_name) + '" ' +
                    'style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 2px solid var(--mc-gray-300); flex-shrink: 0; cursor: pointer;" ' +
                    'onclick="window.location.href=\'/profile.html?id=' + comment.user_id + '\'" ' +
                    'onerror="this.src=\'/uploads/profiles/default-profile.png\'">' +
               '<div style="flex: 1; min-width: 0;">' +
                 '<div style="margin-bottom: 4px;">' +
                   '<span class="comment-author">' + escapeHtml(comment.full_name) + '</span>' +
                   '<span style="color: var(--mc-gray-400); font-size: 13px; margin-left: 8px;">@' + escapeHtml(comment.username) + '</span>' +
                 '</div>' +
                 '<div class="comment-text">' + escapeHtml(comment.content) + '</div>' +
                 '<div class="comment-time">' + formatTimestamp(comment.created_at) + '</div>' +
               '</div>' +
             '</div>' +
           '</div>';
  }).join('');
}

async function addComment(postId, content) {
  try {
    const response = await fetch(API_BASE_URL + '/comments/post/' + postId, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ content: content })
    });
    
    const data = await response.json();
    
    if (data.success) {
      const postCard = document.querySelector('[data-post-id="' + postId + '"]');
      if (postCard) {
        const commentBtn = postCard.querySelector('.action-btn:last-child span:last-child');
        if (commentBtn) {
          const count = parseInt(commentBtn.textContent.match(/\d+/)[0]) || 0;
          commentBtn.textContent = '(' + (count + 1) + ')';
        }
      }
    }
    
    return data;
  } catch (error) {
    console.error('[COMMENT ERROR]', error);
    return { success: false, message: 'Failed to add comment' };
  }
}

async function searchUsers(query) {
  try {
    const response = await fetch(API_BASE_URL + '/users/search?query=' + encodeURIComponent(query), {
      headers: getAuthHeaders()
    });
    
    const data = await response.json();
    if (data.success) displaySearchResults(data.data);
  } catch (error) {
    console.error('[SEARCH ERROR]', error);
  }
}

function displaySearchResults(users) {
  const container = document.getElementById('search-results');
  if (!container) return;
  
  if (users.length === 0) {
    container.innerHTML = '<p style="color: var(--mc-gray-500); text-align: center; padding: 1.5rem; font-size: 14px;">No users found</p>';
    return;
  }
  
  container.innerHTML = users.map(function(user) {
    return '<div style="display: flex; align-items: center; padding: 12px; border-bottom: 1px solid var(--mc-gray-200); cursor: pointer; transition: background 0.15s;" ' +
                'onmouseover="this.style.backgroundColor=\'var(--mc-gray-50)\'" ' +
                'onmouseout="this.style.backgroundColor=\'transparent\'" ' +
                'onclick="window.location.href=\'/profile.html?id=' + user.user_id + '\'">' +
             '<img src="/uploads/profiles/' + user.profile_image + '" ' +
                  'alt="' + escapeHtml(user.full_name) + '" ' +
                  'style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover; margin-right: 12px; border: 2px solid var(--mc-gray-300);" ' +
                  'onerror="this.src=\'/uploads/profiles/default-profile.png\'">' +
             '<div style="flex: 1; min-width: 0;">' +
               '<div style="font-weight: 600; color: var(--mc-black); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px;">' +
                 escapeHtml(user.full_name) +
               '</div>' +
               '<div style="font-size: 13px; color: var(--mc-gray-500); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">@' +
                 escapeHtml(user.username) +
               '</div>' +
             '</div>' +
           '</div>';
  }).join('');
}
