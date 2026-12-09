import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import api from '../lib/api.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_PRESET;

function describeFileProblem(file) {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return 'Please choose a JPEG, PNG, or WebP image.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'That image is larger than 5 MB. Please choose a smaller file.';
  }
  return '';
}

/**
 * Uploads the file straight from the browser to Cloudinary with an unsigned
 * preset, so the image bytes never pass through our Express server.
 */
async function uploadToCloudinary(file) {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error('Photo uploads are not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_PRESET.');
  }

  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', UPLOAD_PRESET);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error?.message || `Cloudinary upload failed (${response.status}).`);
  }
  if (!data?.secure_url) {
    throw new Error('Cloudinary did not return an image URL.');
  }
  return data.secure_url;
}

export default function AddPhotoDialog({ user, open, onClose }) {
  const [file, setFile] = useState(null);
  const [formError, setFormError] = useState('');
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const upload = useMutation({
    mutationFn: async (selectedFile) => {
      const imageUrl = await uploadToCloudinary(selectedFile);
      const response = await api.post('/photos', { url: imageUrl });
      return response.data;
    },
    onSuccess: (photo) => {
      console.info(`[frontend] Photo ${photo._id} uploaded.`);
      setFile(null);
      setFormError('');
      if (inputRef.current) inputRef.current.value = '';
      queryClient.invalidateQueries({ queryKey: ['photos'] });
      onClose();
      navigate(`/users/${user._id}/photos`);
    },
    onError: (error) => {
      console.error('[frontend] Photo upload failed.', error.response?.data || error.message);
      setFormError(error.response?.data?.error || error.message || 'Unable to upload this photo.');
    },
  });

  // Esc closes the dialog, matching standard dialog behavior.
  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !upload.isPending) onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, upload.isPending, onClose]);

  // Clear the previous selection whenever the dialog is closed.
  useEffect(() => {
    if (open) return;
    setFile(null);
    setFormError('');
    if (inputRef.current) inputRef.current.value = '';
  }, [open]);

  if (!open) return null;

  function handleFileChange(event) {
    const selected = event.target.files?.[0] || null;
    const problem = selected ? describeFileProblem(selected) : '';
    setFormError(problem);
    setFile(problem ? null : selected);
    if (problem) event.target.value = '';
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!file) {
      setFormError('Choose a JPEG, PNG, or WebP image to upload.');
      return;
    }
    upload.mutate(file);
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget && !upload.isPending) onClose();
  }

  return (
    <div className="photo-upload-backdrop" onMouseDown={handleBackdropClick}>
      <div
        className="photo-upload-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-photo-title"
      >
        <div className="photo-upload-head">
          <h2 id="add-photo-title">Add a photo</h2>
          <button
            type="button"
            className="photo-upload-close"
            onClick={onClose}
            disabled={upload.isPending}
            aria-label="Close upload dialog"
          >
            ×
          </button>
        </div>
        <form className="photo-upload-form" onSubmit={handleSubmit}>
          <label htmlFor="photo-file">Image file</label>
          <input
            id="photo-file"
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={upload.isPending}
            autoFocus
          />
          <p className="photo-upload-hint">
            JPEG, PNG, or WebP, up to 5 MB. The image uploads directly to Cloudinary.
          </p>
          {file && (
            <p className="muted">
              {file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB
            </p>
          )}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="photo-upload-actions">
            <button type="button" className="secondary-button" onClick={onClose} disabled={upload.isPending}>
              Cancel
            </button>
            <button type="submit" disabled={!file || upload.isPending}>
              {upload.isPending ? 'Uploading...' : 'Upload photo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
