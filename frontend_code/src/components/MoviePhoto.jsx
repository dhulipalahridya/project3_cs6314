import { useState } from 'react';

export default function MoviePhoto({ photo }) {
  const [failed, setFailed] = useState(false);
  const imageSource = photo.file_name.startsWith('http')
    ? photo.file_name
    : `/images/${photo.file_name}`;
  return failed ? <div className="photo-placeholder">Photo unavailable</div> : <img className="photo-image" src={imageSource} alt={`Photo shared on ${new Date(photo.date_time).toLocaleDateString()}`} onError={() => setFailed(true)} />;
}
