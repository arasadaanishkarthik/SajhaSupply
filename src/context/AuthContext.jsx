import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, LOCAL_DEMO_USER_KEY, onAuthExpired } from '../lib/api';
import { getAuthRedirectUrl, supabase } from '../lib/supabase';
import { users as localDemoUsers } from '../data/users';
import i18n, { LANGUAGE_STORAGE_KEY, isSupportedLanguage, setAppLanguage } from '../i18n';
import { dashboardBaseForRole, normalizeRole } from '../lib/roles';

const AuthContext = createContext(null);
const USER_CACHE_KEY = 'sajha_user';
const PENDING_ONBOARDING_KEY = 'sajha_pending_onboarding';
const OAUTH_PROGRESS_KEY = 'sajha_oauth_in_progress';

export function getPostAuthRoute(user) {
  if (!user) return '/login';
  if (user.isLocalDemo) {
    return `${dashboardBaseForRole(user.role)}/overview`;
  }
  if (!user.profileCompleted || !user.role) {
    return '/complete-profile';
  }
  const canonical = normalizeRole(user.canonicalRole || user.role);
  if (
    canonical === 'producer' &&
    (user.accountStatus === 'pending' ||
      user.accountStatus === 'pending_verification' ||
      user.accountStatus === 'rejected' ||
      user.verificationStatus !== 'verified')
  ) {
    return '/supplier/pending-verification';
  }
  return `${dashboardBaseForRole(canonical)}/overview`;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authMode, setAuthMode] = useState('none'); // 'supabase' | 'local_demo' | 'none'
  const [supabaseDemoAccounts, setSupabaseDemoAccounts] = useState([]);
  const [supabaseDemoEnabled, setSupabaseDemoEnabled] = useState(false);
  const navigate = useNavigate();
  const inFlightSyncRef = useRef({ token: null, promise: null });

  const persistUser = useCallback((user, mode = 'none') => {
    setCurrentUser(user);
    setAuthMode(user ? mode : 'none');
    if (user && mode === 'supabase') {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
      localStorage.removeItem(LOCAL_DEMO_USER_KEY);
      if (user.preferredLanguage && isSupportedLanguage(user.preferredLanguage)) {
        try {
          if (!localStorage.getItem(LANGUAGE_STORAGE_KEY)) {
            setAppLanguage(user.preferredLanguage);
          }
        } catch {
          setAppLanguage(user.preferredLanguage);
        }
      }
    } else if (user && mode === 'local_demo') {
      localStorage.setItem(LOCAL_DEMO_USER_KEY, JSON.stringify(user));
      localStorage.removeItem(USER_CACHE_KEY);
    } else {
      localStorage.removeItem(USER_CACHE_KEY);
      localStorage.removeItem(LOCAL_DEMO_USER_KEY);
    }
  }, []);

  const syncMongoProfile = useCallback(async (session, onboardingOverride = null) => {
    if (!session?.access_token) return null;

    if (inFlightSyncRef.current.token === session.access_token && inFlightSyncRef.current.promise) {
      return inFlightSyncRef.current.promise;
    }

    let pending = onboardingOverride;
    if (!pending) {
      try {
        pending = JSON.parse(localStorage.getItem(PENDING_ONBOARDING_KEY) || 'null');
      } catch {
        pending = null;
      }
    }

    const pendingEmail = String(pending?.email || '').trim().toLowerCase();
    const sessionEmail = String(session.user?.email || '').trim().toLowerCase();
    const pendingMatchesSession = pending && typeof pending === 'object' && pending.role && pendingEmail && pendingEmail === sessionEmail;
    if (pending && !pendingMatchesSession) {
      localStorage.removeItem(PENDING_ONBOARDING_KEY);
      pending = null;
    }

    const request = pendingMatchesSession
      ? (() => {
          const { role, ...registrationPayload } = pending;
          return apiRequest(`/auth/register/${encodeURIComponent(role)}`, {
            method: 'POST',
            tokenOverride: session.access_token,
            body: registrationPayload,
          });
        })()
      : apiRequest('/auth/sync-profile', {
          method: 'POST',
          tokenOverride: session.access_token,
          body: {},
        });
    const promise = request
      .then((res) => {
        localStorage.removeItem(PENDING_ONBOARDING_KEY);
        const profile = { ...res.user, isLocalDemo: false };
        persistUser(profile, 'supabase');
        return profile;
      })
      .finally(() => {
        if (inFlightSyncRef.current.token === session.access_token) {
          inFlightSyncRef.current = { token: null, promise: null };
        }
      });

    inFlightSyncRef.current = { token: session.access_token, promise };
    return promise;
  }, [persistUser]);

  const handleOAuthPostSyncRedirect = useCallback((profile) => {
    if (!profile) return;
    const oauthInProgress = sessionStorage.getItem(OAUTH_PROGRESS_KEY) === '1';
    const hasOAuthCode = new URLSearchParams(window.location.search).has('code');
    if (oauthInProgress || hasOAuthCode) {
      sessionStorage.removeItem(OAUTH_PROGRESS_KEY);
      if (hasOAuthCode) {
        const cleanUrl = `${window.location.pathname}${window.location.hash || '#/login'}`;
        window.history.replaceState({}, document.title, cleanUrl);
      }
      navigate(getPostAuthRoute(profile), { replace: true });
    }
  }, [navigate]);

  const refreshMe = useCallback(async () => {
    const localStored = localStorage.getItem(LOCAL_DEMO_USER_KEY);
    if (localStored) {
      try {
        const parsed = JSON.parse(localStored);
        persistUser({ ...parsed, isLocalDemo: true }, 'local_demo');
        setIsLoading(false);
        return parsed;
      } catch {
        localStorage.removeItem(LOCAL_DEMO_USER_KEY);
      }
    }

    const { data } = await supabase.auth.getSession();
    const session = data?.session;
    if (!session) {
      persistUser(null, 'none');
      setIsLoading(false);
      return null;
    }

    try {
      const user = await apiRequest('/auth/me', { tokenOverride: session.access_token });
      const hydrated = { ...user, isLocalDemo: false };
      persistUser(hydrated, 'supabase');
      handleOAuthPostSyncRedirect(hydrated);
      return hydrated;
    } catch (err) {
      if (err?.code === 'PROFILE_NOT_SYNCED') {
        try {
          const synced = await syncMongoProfile(session);
          handleOAuthPostSyncRedirect(synced);
          return synced;
        } catch {
          persistUser(null, 'none');
          return null;
        }
      }
      persistUser(null, 'none');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [persistUser, syncMongoProfile, handleOAuthPostSyncRedirect]);

  const loadSupabaseDemoAccounts = useCallback(async () => {
    if (import.meta.env.VITE_ENABLE_SUPABASE_DEMO !== 'true') {
      setSupabaseDemoEnabled(false);
      setSupabaseDemoAccounts([]);
      return;
    }
    try {
      const res = await apiRequest('/auth/demo-accounts', { auth: false });
      setSupabaseDemoEnabled(Boolean(res?.enabled));
      setSupabaseDemoAccounts(res?.accounts || []);
    } catch {
      setSupabaseDemoEnabled(false);
      setSupabaseDemoAccounts([]);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    loadSupabaseDemoAccounts();

    const { data: subscription } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/reset-password');
        return;
      }
      if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem(OAUTH_PROGRESS_KEY);
        if (!localStorage.getItem(LOCAL_DEMO_USER_KEY)) {
          persistUser(null, 'none');
        }
        return;
      }
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && session) {
        if (localStorage.getItem(LOCAL_DEMO_USER_KEY)) return;
        try {
          const profile = await syncMongoProfile(session);
          if (event === 'SIGNED_IN') {
            handleOAuthPostSyncRedirect(profile);
          }
        } catch {
          // Handled on explicit login/onboarding flow
        }
      }
    });

    const unsubExpired = onAuthExpired(() => {
      if (!localStorage.getItem(LOCAL_DEMO_USER_KEY)) {
        persistUser(null, 'none');
      }
    });

    return () => {
      subscription?.subscription?.unsubscribe();
      unsubExpired();
    };
  }, [refreshMe, loadSupabaseDemoAccounts, navigate, persistUser, syncMongoProfile, handleOAuthPostSyncRedirect]);

  // Supports Email + Password (via Supabase directly) AND Username + Password (via secure non-enumerating Express broker)
  const login = async (identifier, password, expectedRole = null) => {
    localStorage.removeItem(LOCAL_DEMO_USER_KEY);
    sessionStorage.removeItem(OAUTH_PROGRESS_KEY);
    const trimmed = String(identifier || '').trim();
    if (!trimmed.includes('@')) {
      localStorage.removeItem(PENDING_ONBOARDING_KEY);
    } else {
      try {
        const pending = JSON.parse(localStorage.getItem(PENDING_ONBOARDING_KEY) || 'null');
        if (String(pending?.email || '').trim().toLowerCase() !== trimmed.toLowerCase()) {
          localStorage.removeItem(PENDING_ONBOARDING_KEY);
        }
      } catch {
        localStorage.removeItem(PENDING_ONBOARDING_KEY);
      }
    }

    if (!trimmed.includes('@')) {
      try {
        const res = await apiRequest('/auth/username-login', {
          method: 'POST',
          auth: false,
          body: { username: trimmed.toLowerCase(), password, ...(expectedRole ? { role: expectedRole } : {}) },
        });
        const { session } = res;
        const { data: supaData, error: setErr } = await supabase.auth.setSession({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
        });
        if (setErr) {
          return { success: false, error: setErr.message || 'Could not establish session' };
        }
        const activeSession = supaData?.session || session;
        const user = await syncMongoProfile(activeSession);
        if (expectedRole && user?.role !== expectedRole) {
          await supabase.auth.signOut();
          persistUser(null, 'none');
          return { success: false, error: 'This account does not belong to the selected login portal.' };
        }
        return { success: true, user };
      } catch (err) {
        return { success: false, error: err.message || 'Invalid username or password' };
      }
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmed,
      password,
    });
    if (error) {
      return { success: false, error: error.message || 'Invalid email or password' };
    }
    try {
      const user = await syncMongoProfile(data.session);
      if (expectedRole && user?.role !== expectedRole) {
        await supabase.auth.signOut();
        persistUser(null, 'none');
        return { success: false, error: 'This account does not belong to the selected login portal.' };
      }
      return { success: true, user };
    } catch (syncErr) {
      await supabase.auth.signOut();
      return { success: false, error: syncErr.message || 'Could not load SajhaSupply profile' };
    }
  };

  const checkUsernameAvailability = async (username) => {
    return apiRequest(`/auth/check-username?username=${encodeURIComponent(username.trim().toLowerCase())}`, {
      auth: false,
    });
  };

  // Preserved Local Demo Mode (Offline/Mock Backup — never accepted as real auth by backend APIs)
  const localDemoLogin = (email, password) => {
    const matched = localDemoUsers.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password,
    );
    if (!matched) {
      return { success: false, error: 'Invalid local demo credentials' };
    }
    const { password: _pw, ...safeUser } = matched;
    const demoProfile = {
      ...safeUser,
      isLocalDemo: true,
      isDemo: true,
      isEmailVerified: true,
      profileCompleted: true,
    };
    persistUser(demoProfile, 'local_demo');
    return { success: true, user: demoProfile };
  };

  const loginWithGoogle = async () => {
    localStorage.removeItem(LOCAL_DEMO_USER_KEY);
    localStorage.removeItem(PENDING_ONBOARDING_KEY);
    sessionStorage.setItem(OAUTH_PROGRESS_KEY, '1');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getAuthRedirectUrl('/login'),
      },
    });
    if (error) {
      sessionStorage.removeItem(OAUTH_PROGRESS_KEY);
      return { success: false, error: error.message };
    }
    return { success: true };
  };

  const register = async (payload) => {
    localStorage.removeItem(LOCAL_DEMO_USER_KEY);
    sessionStorage.removeItem(OAUTH_PROGRESS_KEY);
    const safeRole = ['shopkeeper', 'supplier', 'delivery'].includes(payload.role) ? payload.role : null;
    const normalizedUsername = String(payload.username || '').trim().toLowerCase();
    const email = String(payload.email || '').trim();
    if (!safeRole) {
      return { success: false, error: 'Select a supported registration role.' };
    }
    if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(normalizedUsername)) {
      return { success: false, error: 'Username must be 3-24 lowercase letters, numbers, or underscores.' };
    }
    if (!email) {
      return { success: false, error: 'An email address is required.' };
    }

    const avail = await checkUsernameAvailability(normalizedUsername);
    if (!avail.valid) {
      return { success: false, error: avail.reason || 'Invalid username format' };
    }
    if (!avail.available) {
      return { success: false, error: 'That username is already taken' };
    }

    const onboarding = {
      email: email.toLowerCase(),
      username: normalizedUsername,
      preferredLanguage: isSupportedLanguage(i18n.language) ? i18n.language : 'en',
      name: String(payload.name || '').trim(),
      phone: payload.mobile || payload.phone || '',
      address: payload.address || '',
      village: payload.village || '',
      district: payload.district || '',
      state: payload.state || '',
      pinCode: payload.pinCode || '',
      shopName: payload.shopName || '',
      shopType: payload.shopType || '',
      companyName: payload.companyName || payload.company || '',
      supplierType: payload.supplierType || payload.businessType || '',
      businessAddress: payload.businessAddress || payload.address || '',
      businessDescription: payload.businessDescription || '',
      vehicleType: payload.vehicleType || '',
      vehicleNumber: payload.vehicleNumber || '',
      licenseNumber: payload.licenseNumber || '',
      role: safeRole,
    };
    localStorage.setItem(PENDING_ONBOARDING_KEY, JSON.stringify(onboarding));

    const { data, error } = await supabase.auth.signUp({
      email,
      password: payload.password,
      options: {
        emailRedirectTo: getAuthRedirectUrl('/login'),
        data: {
          full_name: payload.name,
          ...(normalizedUsername ? { username: normalizedUsername } : {}),
          requested_role: safeRole,
        },
      },
    });

    if (error) {
      return { success: false, error: error.message || 'Registration failed' };
    }

    if (data.session) {
      try {
        const user = await syncMongoProfile(data.session, onboarding);
        return { success: true, user, emailConfirmationRequired: false };
      } catch (syncErr) {
        return { success: false, error: syncErr.message || 'Profile creation failed' };
      }
    }

    return {
      success: true,
      user: null,
      emailConfirmationRequired: true,
    };
  };

  const completeProfile = async (payload) => {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) {
      throw new Error('Authentication session expired. Please sign in with Google again.');
    }
    const res = await apiRequest('/auth/complete-profile', {
      method: 'POST',
      tokenOverride: token,
      body: {
        preferredLanguage: isSupportedLanguage(i18n.language) ? i18n.language : 'en',
        ...payload,
      },
    });
    if (res.user?.username) {
      await supabase.auth.updateUser({ data: { username: res.user.username } }).catch(() => {});
    }
    const hydrated = { ...res.user, isLocalDemo: false };
    persistUser(hydrated, 'supabase');
    return hydrated;
  };

  const uploadOnboardingFile = async (file, kind = 'profile_photo') => {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) {
      throw new Error('Authentication session expired. Please sign in again.');
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('kind', kind);
    return apiRequest('/auth/onboarding-upload', {
      method: 'POST',
      tokenOverride: token,
      formData,
    });
  };

  const logout = async () => {
    sessionStorage.removeItem(OAUTH_PROGRESS_KEY);
    localStorage.removeItem(PENDING_ONBOARDING_KEY);
    if (authMode === 'local_demo') {
      persistUser(null, 'none');
      return;
    }
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        await apiRequest('/auth/logout', { method: 'POST', tokenOverride: data.session.access_token });
      }
    } catch {
      // Proceed with local signOut even if offline
    } finally {
      await supabase.auth.signOut().catch(() => {});
      persistUser(null, 'none');
    }
  };

  const updateProfile = async (payload) => {
    if (authMode === 'local_demo') {
      const updated = { ...currentUser, ...payload, isLocalDemo: true };
      persistUser(updated, 'local_demo');
      return updated;
    }
    const updated = await apiRequest('/auth/profile', {
      method: 'PATCH',
      body: payload,
    });
    if (payload.username && updated?.username) {
      await supabase.auth.updateUser({ data: { username: updated.username } }).catch(() => {});
    }
    const hydrated = { ...updated, isLocalDemo: false };
    persistUser(hydrated, 'supabase');
    return hydrated;
  };

  const verifyEmail = async (tokenHash) => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      await refreshMe();
      return { verified: true };
    }
    if (tokenHash) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
      if (error) throw new Error(error.message);
      await refreshMe();
      return { verified: true };
    }
    throw new Error('Verification link is invalid or expired.');
  };

  const resendVerification = async () => {
    if (!currentUser?.email) return { sent: false };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: currentUser.email,
      options: { emailRedirectTo: getAuthRedirectUrl('/login') },
    });
    if (error) throw new Error(error.message);
    return { sent: true };
  };

  const sendPasswordReset = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirectUrl('/reset-password'),
    });
    if (error) throw new Error(error.message);
    return { sent: true };
  };

  const updatePassword = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    return { updated: true };
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authMode,
        isLoading,
        supabaseDemoEnabled,
        supabaseDemoAccounts,
        login,
        checkUsernameAvailability,
        localDemoLogin,
        loginWithGoogle,
        register,
        completeProfile,
        uploadOnboardingFile,
        logout,
        updateProfile,
        refreshMe,
        verifyEmail,
        resendVerification,
        sendPasswordReset,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
