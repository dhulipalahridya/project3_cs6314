import { useState } from 'react';

export default function MoviePhoto({ photo }) {
  const [failed, setFailed] = useState(false);
  return failed ? <div className="photo-placeholder">Photo unavailable</div> : <img className="photo-image" src={`/images/${photo.file_name}`} alt={`Photo shared on ${new Date(photo.date_time).toLocaleDateString()}`} onError={() => setFailed(true)} />;
}
