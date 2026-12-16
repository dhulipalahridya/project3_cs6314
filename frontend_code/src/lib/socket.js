import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';

const socketUrl = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || 'http://localhost:3001';

/**
 * Keeps photo queries fresh while other clients upload, comment, or like.
 * Subscribes only when the user is authenticated, and refreshes on every
 * successful connection so events missed while offline are not lost.
 */
export function usePhotosRealtime(enabled) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return undefined;

    const socket = io(socketUrl, { withCredentials: true });

    function refreshPhotos(reason) {
      console.info(`[frontend] Refreshing photos after ${reason}.`);
      queryClient.invalidateQueries({ queryKey: ['photos'] });
    }

    socket.on('connect', () => refreshPhotos('reconnecting to the photo feed'));
    socket.on('photosChanged', () => refreshPhotos('a photosChanged event'));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [enabled, queryClient]);
}
