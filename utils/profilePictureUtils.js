import axios from 'axios';

/**
 * Upload a profile picture
 * @param {File} file - The image file to upload
 * @param {string} userId - The user ID
 * @returns {Promise<Object>} Upload result
 */
export const uploadProfilePicture = async (file, userId) => {
  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('userId', userId);

    const response = await axios.post('/api/media/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data;
  } catch (error) {
    console.error('Upload error:', error);
    throw new Error(error.response?.data?.error || 'Failed to upload profile picture');
  }
};

/**
 * Delete a profile picture
 * @param {string} filename - The filename to delete
 * @param {string} userId - The user ID
 * @returns {Promise<Object>} Delete result
 */
export const deleteProfilePicture = async (filename, userId) => {
  try {
    const response = await axios.delete('/api/media/delete', {
      data: { filename, userId }
    });

    return response.data;
  } catch (error) {
    console.error('Delete error:', error);
    throw new Error(error.response?.data?.error || 'Failed to delete profile picture');
  }
};

/**
 * Get profile picture URL
 * @param {string} filename - The filename
 * @returns {string} Profile picture URL
 */
export const getProfilePictureUrl = (filename) => {
  if (!filename) return null;
  return `/api/media/stream/${filename}`;
};

/**
 * Validate image file
 * @param {File} file - The file to validate
 * @returns {Object} Validation result
 */
export const validateImageFile = (file) => {
  const allowedTypes = ['image/svg+xml', 'image/png', 'image/jpeg', 'image/jpg'];
  const maxSize = 5 * 1024 * 1024; // 5MB

  if (!file) {
    return { valid: false, error: 'No file selected' };
  }

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type. Only SVG, PNG, and JPG files are allowed.' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'File too large. Maximum size is 5MB.' };
  }

  return { valid: true };
};

/**
 * Generate initials from name
 * @param {string} name - The full name
 * @returns {string} Initials
 */
export const generateInitials = (name) => {
  if (!name) return 'U';
  return name.split(' ').map(word => word.charAt(0)).join('').toUpperCase().slice(0, 2);
};
