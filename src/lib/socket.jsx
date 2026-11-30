import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { supabase } from './supabase';

function getSocketBaseUrl() {
  const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');
  return apiBase.replace(/\/api(\/v1)?$/, '');
}

export function RealtimeSync() {
  const { currentUser, authMode } = useAuth();

  useEffect(() => {
    if (!currentUser || authMode !== 'supabase' || !supabase) return undefined;

    let socket = null;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      const token = data?.session?.access_token;
      if (!active || !token) return;

      socket = io(getSocketBaseUrl(), {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      socket.on('notification.created', (payload) => {
        if (payload?.title) {
          toast.info(payload.title, { description: payload.message });
        }
      });
      socket.on('enquiry.created', (payload) => {
        toast.info(`New enquiry for ${payload?.productName || 'product'}`);
      });
      socket.on('enquiry.responded', (payload) => {
        toast.info(`Enquiry ${payload?.status || 'updated'}: ${payload?.productName || ''}`);
      });
      socket.on('order.created', (payload) => {
        toast.success(`Order ${payload?.orderNumber || ''} created`);
      });
      socket.on('order.status.updated', (payload) => {
        toast.info(`Order ${payload?.orderNumber || ''} is now ${payload?.status || 'updated'}`);
      });
      socket.on('collective.target.reached', () => {
        toast.success('Collective requirement target reached!');
      });
    });

    return () => {
      active = false;
      socket?.disconnect();
    };
  }, [currentUser, authMode]);

  return null;
}

