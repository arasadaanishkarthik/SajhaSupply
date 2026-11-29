import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { BarChart3, Package, Users, Brain, Truck, CreditCard, User } from 'lucide-react';
import SKOverview from './SKOverview';
import SKProducts from './SKProducts';
import SKGroupOrders from './SKGroupOrders';
import SKAIInsights from './SKAIInsights';
import SKTracking from './SKTracking';
import SKPayments from './SKPayments';
import SKProfile from './SKProfile';

export default function ShopkeeperDashboard() {
  const { t } = useTranslation();
  const tabs = [
    { label: t('nav.myDashboard'), path: 'overview', icon: BarChart3 },
    { label: t('marketplace.catalogTitle'), path: 'products', icon: Package },
    { label: t('groups.collectiveBuying'), path: 'group-orders', icon: Users },
    { label: 'AI Insights', path: 'ai-insights', icon: Brain },
    { label: t('orders.orderTracking'), path: 'tracking', icon: Truck },
    { label: t('orders.paymentStatus'), path: 'payments', icon: CreditCard },
    { label: t('nav.myProfile'), path: 'profile', icon: User },
  ];

  return (
    <DashboardLayout tabs={tabs} basePath="/dashboard/shopkeeper">
      <Routes>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<SKOverview />} />
        <Route path="products" element={<SKProducts />} />
        <Route path="group-orders" element={<SKGroupOrders />} />
        <Route path="ai-insights" element={<SKAIInsights />} />
        <Route path="tracking" element={<SKTracking />} />
        <Route path="payments" element={<SKPayments />} />
        <Route path="profile" element={<SKProfile />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
