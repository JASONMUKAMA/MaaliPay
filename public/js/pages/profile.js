// Merchant Profile (Self)

function updateMyProfileUI(profile) {
  const baseUrl = window.config?.getBaseUrl() || '';
  const photoEl = document.getElementById('myBusinessPhoto');
  const placeholderEl = document.getElementById('myBusinessPhotoPlaceholder');
  const infoEl = document.getElementById('myProfileInfo');

  if (!photoEl || !placeholderEl) return;

  const photoUrl = profile.business_photo
    ? (profile.business_photo.startsWith('http') ? profile.business_photo : `${baseUrl}${profile.business_photo}`)
    : '';

  if (photoUrl) {
    photoEl.src = photoUrl;
    photoEl.style.display = 'block';
    placeholderEl.style.display = 'none';
  } else {
    photoEl.style.display = 'none';
    placeholderEl.style.display = 'flex';
  }

  if (infoEl) {
    infoEl.textContent = `${profile.name} • ${profile.contact_email}`;
  }
}

async function loadMyProfile() {
  if (!window.auth || !window.auth.isAuthenticated()) return;
  try {
    const result = await window.api.getMyMerchant();
    updateMyProfileUI(result.data);
  } catch (e) {
    // ignore silently on settings load
  }
}

function bindMyPhotoUpload() {
  const input = document.getElementById('myPhotoInput');
  if (!input) return;
  input.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      window.toast?.error('Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      window.toast?.error('Image size must be less than 5MB');
      return;
    }
    try {
      window.toast?.info('Uploading your business photo...');
      await window.api.uploadMyMerchantPhoto(file);
      window.toast?.success('Your business photo has been updated');
      loadMyProfile();
    } catch (err) {
      const msg = err.data?.message || err.message || 'Upload failed';
      window.toast?.error(msg);
    } finally {
      // reset input so same file can be reselected
      e.target.value = '';
    }
  });
}

// Initialize when settings page is shown
document.addEventListener('DOMContentLoaded', () => {
  bindMyPhotoUpload();
  // try load once
  setTimeout(loadMyProfile, 300);
});

// Export
window.loadMyProfile = loadMyProfile;


