import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import DashboardNavbar from '../navigation/DashboardNavbar';

export default function DashboardLayout({ tabs, basePath, children }) {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-[#F8FAF8] relative">
      {/* Subtle green ambient lighting blobs */}
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />

      {/* Top Navbar & Horizontal Tabs */}
      <DashboardNavbar tabs={tabs} basePath={basePath} />

      {/* Main Content with smooth page entrance on tab switch */}
      <main className="relative z-10 pt-28 pb-16">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
