import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Leaf, Bell, LogOut, ChevronDown, User, Sparkles, CheckCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { demoCredentials } from '../../data/users';
import { apiRequest } from '../../lib/api';
import { toast } from 'sonner';
import LanguageSelector from '../common/LanguageSelector';

const roleColors = {
  shopkeeper: 'bg-forest-600 text-white',
  buyer: 'bg-forest-600 text-white',
  supplier: 'bg-forest-500 text-white',
  producer: 'bg-forest-500 text-white',
  delivery: 'bg-amber-500 text-white',
  moderator: 'bg-blue-600 text-white',
  admin: 'bg-gray-800 text-white',
  super_admin: 'bg-[#17251F] text-white',
};

export default function DashboardNavbar({ tabs, basePath }) {
  const { t } = useTranslation();
  const { currentUser, authMode, logout, localDemoLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showRoleSwitcher, setShowRoleSwitcher] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!currentUser || authMode !== 'supabase') return;
    try {
      const res = await apiRequest('/notifications');
      setNotifications(res?.items || []);
      setUnreadCount(res?.unreadCount || 0);
    } catch {
      // Ignore notification fetch failure
    }
  }, [currentUser, authMode]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      loadNotifications();
    } catch {
      // Ignore
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      loadNotifications();
    } catch {
      // Ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const switchLocalDemoRole = (cred) => {
    const result = localDemoLogin(cred.email, cred.password);
    setShowRoleSwitcher(false);
    if (!result.success) {
      toast.error(result.error || 'Could not switch local demo role');
      return;
    }
    toast.success(`Switched Local Demo role to ${cred.label}`);
    const paths = {
      shopkeeper: '/dashboard/shopkeeper/overview',
      buyer: '/dashboard/buyer/overview',
      supplier: '/dashboard/supplier/overview',
      producer: '/dashboard/producer/overview',
      delivery: '/dashboard/delivery/overview',
      moderator: '/dashboard/moderator/overview',
      admin: '/dashboard/admin/overview',
      super_admin: '/dashboard/super-admin/overview',
    };
    navigate(paths[cred.role] || '/dashboard/shopkeeper/overview');
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-50">
      <div className="glass-nav relative z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-15 py-3">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 bg-forest-600 rounded-xl flex items-center justify-center shadow-md shadow-forest-600/20 group-hover:bg-forest-700 transition-all">
                <Leaf className="w-4 h-4 text-white" />
              </div>
              <span className="text-base text-[#17251F] hidden sm:block tracking-tight">
                <span className="font-logo">Sajha</span><span className="text-forest-600 font-bold">Supply</span>
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#17251F] bg-white/70 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/80 shadow-xs flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${roleColors[currentUser?.role]?.split(' ')[0] || 'bg-forest-600'}`} />
                {t(`roles.${currentUser?.role || 'shopkeeper'}`)}
              </span>
              {currentUser?.isLocalDemo && (
                <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                  Local Demo Backup
                </span>
              )}
              {!currentUser?.isLocalDemo && currentUser?.isDemo && (
                <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-forest-100 text-forest-800 border border-forest-200">
                  Supabase Demo
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <LanguageSelector compact />
              {authMode === 'supabase' && (
                <div className="relative">
                  <button
                    onClick={() => { setShowNotifications(v => !v); if (!showNotifications) loadNotifications(); }}
                    className="relative p-2 rounded-xl hover:bg-white/60 transition-colors text-[#17251F]"
                    title="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  <AnimatePresence>
                    {showNotifications && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        className="absolute right-0 mt-2 w-80 bg-white rounded-2xl p-3 shadow-2xl z-50 border border-gray-200"
                      >
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                          <span className="text-xs font-bold text-[#17251F]">{t('nav.notifications')} ({unreadCount})</span>
                          {unreadCount > 0 && (
                            <button onClick={markAllRead} className="text-[11px] font-semibold text-forest-700 flex items-center gap-1 hover:underline">
                              <CheckCheck className="w-3 h-3" /> {t('nav.markAllRead')}
                            </button>
                          )}
                        </div>
                        <div className="max-h-72 overflow-y-auto space-y-2">
                          {notifications.length === 0 ? (
                            <div className="text-xs text-[#64746B] py-4 text-center">No notifications yet.</div>
                          ) : (
                            notifications.slice(0, 12).map(n => (
                              <button
                                key={n.id}
                                onClick={() => markRead(n.id)}
                                className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors ${
                                  n.isRead ? 'bg-white/40 border-white/60 text-[#64746B]' : 'bg-forest-50/80 border-forest-200 text-[#17251F]'
                                }`}
                              >
                                <div className="font-bold">{n.title}</div>
                                <div className="text-[11px] mt-0.5">{n.message}</div>
                              </button>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Preserved Switch Role for Local Demo Mode sessions only */}
              {currentUser?.isLocalDemo && (
                <div className="relative">
                  <button
                    onClick={() => { setShowRoleSwitcher(v => !v); setShowDropdown(false); setShowNotifications(false); }}
                    className="flex items-center gap-1.5 text-xs font-semibold text-forest-700 bg-forest-50/80 hover:bg-forest-100/90 border border-forest-200/60 px-2.5 py-1.5 rounded-xl transition-all"
                    title="Switch Local Demo Role"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span className="hidden md:inline">Switch Role</span>
                  </button>

                  <AnimatePresence>
                    {showRoleSwitcher && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.95 }}
                        className="absolute right-0 mt-2 w-60 bg-white rounded-2xl p-2 shadow-2xl z-50 border border-gray-200 space-y-1 max-h-[75vh] overflow-y-auto"
                      >
                        <div className="text-[11px] font-bold text-[#64746B] px-2.5 py-1 uppercase tracking-wider">
                          Switch Local Demo Role
                        </div>
                        {demoCredentials.map(cred => (
                          <button
                            key={cred.role}
                            onClick={() => switchLocalDemoRole(cred)}
                            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs text-left transition-colors ${
                              currentUser?.role === cred.role
                                ? 'bg-forest-50 text-forest-800 font-bold'
                                : 'text-[#17251F] hover:bg-white/80'
                            }`}
                          >
                            <span className="text-base">{cred.icon}</span>
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold truncate">{cred.label}</div>
                              <div className="text-[10px] text-[#64746B] truncate">{cred.name}</div>
                            </div>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <div className="relative">
                <button
                  onClick={() => { setShowDropdown(v => !v); setShowRoleSwitcher(false); setShowNotifications(false); }}
                  className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-white/60 transition-colors"
                >
                  <div className={`w-7 h-7 ${roleColors[currentUser?.role] || 'bg-forest-600'} rounded-lg flex items-center justify-center font-bold text-xs shadow-xs`}>
                    {currentUser?.avatar || 'U'}
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-[#64746B]" />
                </button>

                <AnimatePresence>
                  {showDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-56 bg-white rounded-2xl p-1.5 shadow-2xl z-50 border border-gray-200"
                    >
                      <div className="px-3 py-2 border-b border-gray-100/60">
                        <div className="text-xs font-bold text-[#17251F]">{currentUser?.name}</div>
                        {currentUser?.username && (
                          <div className="text-[11px] font-semibold text-forest-700 truncate">@{currentUser.username}</div>
                        )}
                        <div className="text-[11px] text-[#64746B] truncate">{currentUser?.email}</div>
                      </div>
                      <Link
                        to={`${basePath}/profile`}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#17251F] hover:bg-white/70 rounded-lg transition-colors"
                        onClick={() => setShowDropdown(false)}
                      >
                        <User className="w-3.5 h-3.5 text-forest-600" /> {t('nav.myProfile')}
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50/80 rounded-lg w-full text-left transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" /> {t('common.signOut')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-tabs relative z-10">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="flex items-center overflow-x-auto scrollbar-hide snap-x py-1.5 gap-1">
            {tabs.map(tab => {
              const isActive = location.pathname.includes(tab.path) ||
                (tab.path === tabs[0].path && location.pathname === basePath);
              return (
                <Link
                  key={tab.path}
                  to={`${basePath}/${tab.path}`}
                  className={`group relative shrink-0 snap-start flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs whitespace-nowrap transition-colors duration-200 rounded-xl ${
                    isActive
                      ? 'text-white font-bold'
                      : 'text-[#64746B] hover:text-[#17251F] hover:bg-white/60 font-medium'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeDashboardTab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-forest-600 to-forest-500 shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {tab.icon && (
                      <tab.icon
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isActive ? 'scale-105' : 'group-hover:-translate-y-0.5 group-hover:scale-110'
                        }`}
                      />
                    )}
                    {tab.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
