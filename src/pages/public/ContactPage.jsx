import { useState } from 'react';
import Footer from '../../components/layout/Footer';
import { Mail, Phone, MapPin, Send, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { sendUpdateEmail } from '../../services/emailService';

export default function ContactPage() {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [openFaq, setOpenFaq] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const faqs = [
    { q: t('contact.faq1Q', 'Who can participate in SajhaSupply?'), a: t('contact.faq1A', 'Any registered kirana store owner, FMCG distributor, or local transport driver in rural India. Currently actively deployed across 5 model village hubs in Uttar Pradesh.') },
    { q: t('contact.faq2Q', 'Are collective volume prices guaranteed?'), a: t('contact.faq2A', 'All listed collective prices are illustrative estimates calibrated on verified bulk manufacturer contracts. Actual prices lock in automatically once order quantity thresholds are met.') },
    { q: t('contact.faq3Q', 'When do shopkeepers pay for collective orders?'), a: t('contact.faq3A', 'SajhaSupply supports digital UPI and payment-on-delivery at the village distribution hub upon physical order inspection.') },
    { q: t('contact.faq4Q', 'What FMCG commodities are supported?'), a: t('contact.faq4A', '15+ high-velocity FMCG items across Cooking Oils (Fortune), Atta (Aashirvaad), Salt (Tata), Pulses (Toor & Chana Dal), Dairy (Amul), Tea, and Biscuits.') },
    { q: t('contact.faq5Q', 'Can a village coordinator track dispatches live?'), a: t('contact.faq5A', 'Yes. Every assigned delivery features waypoint timelines and coordinator contact details in the Order Tracking tab.') },
  ];

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (currentUser && !currentUser.isLocalDemo) {
        await apiRequest('/disputes', {
          method: 'POST',
          body: { subject: `Support Inquiry: ${form.subject}`, description: `${form.name} (${form.email}): ${form.message}` },
        });
        toast.success('Your support ticket has been recorded for Admin review.');
        setForm({ name: '', email: '', subject: '', message: '' });
        return;
      }
      const mailRes = await sendUpdateEmail({
        to_email: form.email,
        to_name: form.name,
        subject: form.subject,
        heading: 'SajhaSupply Support Inquiry',
        message: form.message,
      });
      if (mailRes.success) {
        toast.success('Inquiry sent via support mail.');
        setForm({ name: '', email: '', subject: '', message: '' });
        return;
      }
      toast.info(mailRes.message || 'Sign in or contact hello@sajhasupply.in / +91 1800 123 4567 so your ticket is tracked.');
    } catch (err) {
      toast.error(err.message || 'Could not submit inquiry');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] relative overflow-hidden">
      <div className="ambient-glow-tl" />
      <div className="ambient-glow-br" />

      <div className="relative z-10 pt-28 pb-16">
        <div className="py-14 px-4 text-center">
          <span className="badge bg-forest-100/80 text-forest-800 border border-forest-200 mb-3">
            {t('contact.badge', 'Direct Support')}
          </span>
          <h1 className="page-heading text-[#17251F] mb-4">{t('contact.title', 'Contact Us')}</h1>
          <p className="text-base sm:text-lg text-[#64746B] max-w-xl mx-auto font-normal">
            {t('contact.subtitle', 'Need help setting up a collective village order or onboarding as a verified supplier? Reach out anytime.')}
          </p>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-2 gap-8 mb-16">
          {/* Contact Form */}
          <div className="glass-card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[#17251F] mb-5 tracking-tight">{t('contact.sendMessage', 'Send a Message')}</h2>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="label">{t('contact.yourName', 'Your Name')}</label>
                <input className="input" placeholder="Ramesh Kumar" value={form.name} onChange={e => set('name', e.target.value)} required />
              </div>
              <div>
                <label className="label">{t('contact.emailAddress', 'Email Address')}</label>
                <input type="email" className="input" placeholder="ramesh@example.com" value={form.email} onChange={e => set('email', e.target.value)} required />
              </div>
              <div>
                <label className="label">{t('contact.subject', 'Topic / Subject')}</label>
                <input className="input" placeholder={t('contact.subjectPlaceholder', 'e.g. Inquiring about starting a village hub')} value={form.subject} onChange={e => set('subject', e.target.value)} required />
              </div>
              <div>
                <label className="label">{t('contact.message', 'Message')}</label>
                <textarea className="input h-32 resize-none" placeholder={t('contact.messagePlaceholder', 'Provide details about your shop or village requirements...')} value={form.message} onChange={e => set('message', e.target.value)} required />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-xs shadow-md disabled:opacity-60">
                <Send className="w-3.5 h-3.5" /> {submitting ? t('contact.sending', 'Sending...') : t('contact.submitBtn', 'Submit Inquiry')}
              </button>
            </form>
          </div>

          {/* Details & FAQs */}
          <div className="space-y-6">
            <div className="glass-card p-6 space-y-3.5">
              <h2 className="text-lg font-bold text-[#17251F] mb-3">Support Hotlines</h2>
              {[
                { icon: Mail, label: 'Email Desk', val: 'support@sajhasupply.in' },
                { icon: Phone, label: 'Toll-free Rural Helpline', val: '+91 1800 123 4567 (Toll-Free)' },
                { icon: MapPin, label: 'Regional Distribution HQ', val: 'Amar Shaheed Path, Lucknow, Uttar Pradesh' },
              ].map((c, i) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-white/60 rounded-xl border border-white/80">
                  <div className="w-9 h-9 rounded-xl bg-forest-50 border border-forest-100 flex items-center justify-center text-forest-700">
                    <c.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64746B] font-medium">{c.label}</div>
                    <div className="text-xs font-bold text-[#17251F]">{c.val}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="glass-card p-6">
              <h2 className="text-lg font-bold text-[#17251F] mb-4">Frequently Asked Questions</h2>
              <div className="space-y-2.5">
                {faqs.map((faq, i) => (
                  <div key={i} className="border border-white/80 bg-white/50 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="w-full flex items-center justify-between p-3.5 text-left hover:bg-white/70 transition-colors"
                    >
                      <span className="font-semibold text-xs text-[#17251F]">{faq.q}</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-[#64746B] transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                    </button>
                    {openFaq === i && (
                      <div className="px-3.5 pb-3.5 text-xs text-[#64746B] leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
