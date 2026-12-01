import { Link } from 'react-router-dom';
import { Leaf, Mail, Phone, MapPin, Globe, MessageCircle, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Footer() {
  const { t } = useTranslation();
  const platformLinks = [
    { label: t('nav.howItWorks'), to: '/how-it-works' },
    { label: t('nav.features'), to: '/features' },
    { label: t('nav.exploreProducts'), to: '/explore' },
    { label: t('groups.collectiveBuying'), to: '/dashboard/shopkeeper/group-orders' },
  ];
  const companyLinks = [
    { label: t('nav.about'), to: '/about' },
    { label: t('nav.contact'), to: '/contact' },
    { label: t('common.login'), to: '/login' },
    { label: t('common.register'), to: '/register' },
  ];

  return (
    <footer className="bg-gray-900 text-gray-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-forest-600 rounded-lg flex items-center justify-center">
                <Leaf className="w-5 h-5 text-white" />
              </div>
              <span className="text-white text-lg"><span className="font-logo">Sajha</span><span className="font-bold">Supply</span></span>
            </div>
            <p className="text-sm leading-relaxed mb-4">
              {t('footer.tagline', 'Empowering rural communities through collective procurement and smart logistics.')}
            </p>
            <p className="text-xs text-gray-500">{t('footer.subtagline', 'Collective Buying. Smarter Living.')}</p>
            <div className="flex gap-3 mt-5">
              <Link to="/explore" aria-label={t('nav.exploreProducts')} className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-forest-600 transition-colors">
                <Globe className="w-4 h-4" />
              </Link>
              <Link to="/contact" aria-label={t('nav.contact')} className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-forest-600 transition-colors">
                <MessageCircle className="w-4 h-4" />
              </Link>
              <Link to="/how-it-works" aria-label={t('nav.howItWorks')} className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-forest-600 transition-colors">
                <Share2 className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-4">{t('footer.platform', 'Platform')}</h4>
            <ul className="space-y-2 text-sm">
              {platformLinks.map(l => (
                <li key={l.to + l.label}><Link to={l.to} className="hover:text-white transition-colors">{l.label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">{t('footer.company', 'Company')}</h4>
            <ul className="space-y-2 text-sm">
              {companyLinks.map(l => (
                <li key={l.to + l.label}><Link to={l.to} className="hover:text-white transition-colors">{l.label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-4">{t('nav.contact')}</h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-2"><Mail className="w-4 h-4 text-forest-500" />hello@sajhasupply.in</li>
              <li className="flex items-center gap-2"><Phone className="w-4 h-4 text-forest-500" />+91 1800 123 4567</li>
              <li className="flex items-start gap-2"><MapPin className="w-4 h-4 text-forest-500 mt-0.5" />{t('footer.location', 'Lucknow, Uttar Pradesh, India')}</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-10 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-gray-600">
          <span>{t('footer.copyright', '© 2026 SajhaSupply. All rights reserved.')}</span>
          <span className="flex items-center gap-1">{t('footer.madeForIndia', 'Made with ♥ for rural India')}</span>
        </div>
      </div>
    </footer>
  );
}
