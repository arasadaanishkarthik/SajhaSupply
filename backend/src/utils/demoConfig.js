export function isDemoModeEnabled() {
  if (process.env.NODE_ENV === 'production') return false;
  return String(process.env.ENABLE_DEMO_ACCOUNTS || '').toLowerCase() === 'true';
}

export function demoFilterForUser(user) {
  return user?.isDemo ? { isDemo: true } : { isDemo: { $ne: true } };
}

export function isDemoUser(user) {
  return Boolean(user?.isDemo);
}

export function requireNonDemoAdmin(req, res, next) {
  if (req.user?.isDemo) {
    return res.status(403).json({
      success: false,
      message: 'Demo admin accounts cannot modify production security or platform settings.',
    });
  }
  return next();
}
