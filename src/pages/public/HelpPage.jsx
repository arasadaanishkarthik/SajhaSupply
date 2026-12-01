import { Link } from 'react-router-dom';
import { HelpCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function HelpPage() {
  const { t } = useTranslation();
  const FAQS = [
    {
      q: t('help.faq1Q', 'How does Collective Selling work on SajhaSupply?'),
      a: t('help.faq1A', 'A buyer posts a bulk requirement (for example, 100 kg of tomatoes). Multiple nearby farmers or producers offer their available quantities until the target is reached.'),
    },
    {
      q: t('help.faq2Q', 'How do Buyers and Producers negotiate prices?'),
      a: t('help.faq2A', 'Buyers can submit an enquiry on any product listing with their requested quantity and proposed price. Producers can accept, reject, or propose revised terms before an order is confirmed.'),
    },
    {
      q: t('help.faq3Q', 'Can I use the same account on Web and Android?'),
      a: t('help.faq3A', 'Yes. SajhaSupply uses one central backend and database for both the React website and the Flutter Android app.'),
    },
    {
      q: t('help.faq4Q', 'How do Producers get verified?'),
      a: t('help.faq4A', 'During onboarding, producers submit their farm/business details and optional verification documents for Admin review.'),
    },
  ];
  return (
    <div className="min-h-screen bg-[#FAF9F5] pt-24 pb-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECF39E] text-[#31572C] flex items-center justify-center">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-[#17251F]">{t('help.title', 'Help & FAQ')}</h1>
            <p className="text-sm text-[#64746B]">{t('help.subtitle', 'Answers to common questions about SajhaSupply.')}</p>
          </div>
        </div>

        <div className="space-y-3">
          {FAQS.map((item) => (
            <div key={item.q} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-1.5">
              <h2 className="font-bold text-[#17251F] text-sm">{item.q}</h2>
              <p className="text-xs text-[#64746B] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 flex items-center justify-between">
          <div className="text-sm font-semibold text-[#17251F]">{t('help.stillNeedHelp', 'Still need help?')}</div>
          <Link to="/contact" className="btn-primary text-xs px-4 py-2">
            {t('help.contactSupport', 'Contact Support')}
          </Link>
        </div>
      </div>
    </div>
  );
}

