import { useState } from 'react';
import { apiRequest } from '../lib/api';
import { isValidEmail } from '../lib/validation';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (name.trim().length < 2) {
      setStatus({ type: 'error', text: 'Please enter your name.' });
      return;
    }
    if (!isValidEmail(email)) {
      setStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (subject.trim().length < 3 || message.trim().length < 10) {
      setStatus({
        type: 'error',
        text: 'Please provide a subject and at least 10 characters in your message.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setStatus({ type: 'success', text: res.message });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
      <div className="md:col-span-5 space-y-4">
        <p className="text-xs uppercase tracking-[0.18em] font-semibold text-[#10263A]">Contact TripSaathi</p>
        <h1 className="font-display text-3xl font-bold text-[#07111F]">
          Suggest a Destination or Share Feedback
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Have a hidden gem in your home district, noticed an outdated seasonal note, or want to collaborate on regional travel guides? Send us a message below.
        </p>
        <div className="pt-4 border-t border-slate-200 text-sm text-slate-600 space-y-2">
          <p>
            <strong className="text-[#0B1B32]">Editorial Desk:</strong> Pune &amp; New Delhi, India
          </p>
          <p>
            <strong className="text-[#0B1B32]">Project Focus:</strong> Transparent domestic &amp; inbound India itinerary planning
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4"
        noValidate
      >
        <div>
          <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 mb-1">
            Your Name
          </label>
          <input
            id="contact-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 mb-1">
            Email Address
          </label>
          <input
            id="contact-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label htmlFor="contact-subject" className="block text-xs font-semibold text-slate-700 mb-1">
            Subject
          </label>
          <input
            id="contact-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label htmlFor="contact-msg" className="block text-xs font-semibold text-slate-700 mb-1">
            Message
          </label>
          <textarea
            id="contact-msg"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>

        {status && (
          <div
            className={`p-3 rounded-lg text-xs border ${
              status.type === 'success'
                ? 'bg-teal-50 border-teal-200 text-teal-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
            role="status"
          >
            {status.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[44px] px-5 py-2.5 bg-[#0B1B32] hover:bg-[#13294B] text-white text-sm font-semibold rounded-lg disabled:opacity-60"
        >
          {submitting ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}
