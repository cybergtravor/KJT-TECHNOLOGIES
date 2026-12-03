/**
 * =====================================================================
 * CONSULTATION BOOKING SYSTEM - KJT TECHNOLOGIES
 * =====================================================================
 * 
 * Route: /book-consultation
 * Allows enterprise decision-makers, school administrators, and founders
 * to schedule live architecture and engineering consultations with
 * KJT TECHNOLOGIES technical leads.
 * 
 * Features:
 * - Dynamic available slot generation based on admin configuration
 * - Strict double booking elimination (client & database level)
 * - Blocked dates and working hour constraints
 * - Meeting method selector (Google Meet, Zoom, WhatsApp, Phone, Physical)
 * - Africa/Kampala time zone benchmark
 * - Instant .ics file download & Google Calendar link
 * - Direct WhatsApp follow-up link
 * =====================================================================
 */

import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Clock,
  Video,
  PhoneCall,
  MessageSquare,
  MapPin,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Building2,
  User,
  Mail,
  Send,
  Download,
  ExternalLink,
  ChevronRight,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { servicesData } from '../data/servicesData';
import { SEOHead } from '../components/common/SEOHead';
import { PageHeader } from '../components/common/PageHeader';
import { FaWhatsapp } from 'react-icons/fa';
import { WhatsAppButton } from '../components/common/WhatsAppButton';
import { companyConfig } from '../config/company';
import {
  getAvailableTimeSlotsForDate,
  submitConsultationBooking,
  generateIcsCalendarFile,
  generateGoogleCalendarUrl,
  GeneratedTimeSlot,
} from '../lib/consultationService';
import { ConsultationBooking, MeetingMethod } from '../types';

const MEETING_METHODS: { id: MeetingMethod; label: string; icon: any; note?: string }[] = [
  { id: 'Google Meet', label: 'Google Meet (HD Video)', icon: Video },
  { id: 'Zoom', label: 'Zoom Video Conference', icon: Video },
  { id: 'WhatsApp call', label: 'WhatsApp Audio / Video Call', icon: FaWhatsapp },
  { id: 'Telephone call', label: 'Direct Phone Call', icon: PhoneCall },
  {
    id: 'Physical meeting',
    label: 'Physical On-Premise Meeting',
    icon: MapPin,
    note: 'Physical meeting location must be confirmed by KJT TECHNOLOGIES engineers.',
  },
];

export const ConsultationBookingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialService = searchParams.get('service');

  // Today + 1 day formatted as YYYY-MM-DD
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultDateStr = tomorrow.toISOString().split('T')[0];

  // Selection States
  const [selectedDate, setSelectedDate] = useState<string>(defaultDateStr);
  const [availableSlots, setAvailableSlots] = useState<GeneratedTimeSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);
  const [slotsNotice, setSlotsNotice] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<GeneratedTimeSlot | null>(null);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [selectedService, setSelectedService] = useState<string>(
    servicesData[0]?.title || 'Website Design and Development'
  );
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [meetingMethod, setMeetingMethod] = useState<MeetingMethod>('Google Meet');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);

  // Validation & Submission States
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ConsultationBooking | null>(null);

  // Preselect service from query parameter
  useEffect(() => {
    if (initialService) {
      const match = servicesData.find(
        (s) => s.title.toLowerCase() === initialService.toLowerCase() || s.slug === initialService
      );
      if (match) {
        setSelectedService(match.title);
      } else {
        setSelectedService(initialService);
      }
    }
  }, [initialService]);

  // Load available time slots when date changes
  useEffect(() => {
    let isCancelled = false;

    async function loadSlots() {
      if (!selectedDate) return;
      setSlotsLoading(true);
      setSlotsNotice(null);
      setSelectedSlot(null);

      try {
        const result = await getAvailableTimeSlotsForDate(selectedDate);
        if (!isCancelled) {
          setAvailableSlots(result.slots);
          if (result.message) {
            setSlotsNotice(result.message);
          } else if (result.slots.filter((s) => s.available).length === 0) {
            setSlotsNotice('No available consultation slots on this date. Please pick an alternative working day.');
          }
        }
      } catch (e) {
        if (!isCancelled) {
          setSlotsNotice('Could not load time slots. Please try choosing another date.');
        }
      } finally {
        if (!isCancelled) {
          setSlotsLoading(false);
        }
      }
    }

    loadSlots();

    return () => {
      isCancelled = true;
    };
  }, [selectedDate]);

  const handlePhoneBlur = () => {
    if (phone && !whatsapp) {
      setWhatsapp(phone);
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!selectedSlot) {
      errs.slot = 'Please select an available consultation time slot.';
    }
    if (!fullName.trim() || fullName.trim().length < 3) {
      errs.fullName = 'Please enter your full legal or representative name.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email)) {
      errs.email = 'Please provide a valid corporate or professional email address.';
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (!phone.trim() || phoneDigits.length < 9) {
      errs.phone = 'Please provide a telephone number with country code.';
    }
    if (!topic.trim() || topic.trim().length < 5) {
      errs.topic = 'Please provide a consultation subject or topic (e.g. ERP System Migration).';
    }
    if (!description.trim() || description.trim().length < 15) {
      errs.description = 'Please describe what you want to discuss during the session (at least 15 characters).';
    }
    if (!privacyConsent) {
      errs.privacyConsent = 'You must agree to the consultation booking terms and privacy policy.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !selectedSlot) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // BACKEND SETUP: Saves appointment reservation to Supabase table 'consultation_bookings'
      // and triggers double-booking validation against existing reservations.
      const res = await submitConsultationBooking({
        fullName: fullName.trim(),
        organization: organization.trim() || undefined,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || phone.trim(),
        service: selectedService,
        topic: topic.trim(),
        description: description.trim(),
        date: selectedDate,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        timeZone: 'Africa/Kampala',
        meetingMethod,
        additionalNotes: additionalNotes.trim() || undefined,
        privacyConsent,
      });

      if (res.success && res.booking) {
        setConfirmedBooking(res.booking);
        window.scrollTo({ top: 150, behavior: 'smooth' });
      } else {
        setSubmitError(res.error || 'Unable to confirm booking. Please choose another time slot.');
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Download .ics file
  const handleDownloadIcs = () => {
    if (!confirmedBooking) return;
    const icsContent = generateIcsCalendarFile(confirmedBooking);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${confirmedBooking.bookingReference}_consultation.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Min date: tomorrow
  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 1);
  const minDateStr = minDate.toISOString().split('T')[0];

  // Max date: +60 days
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 60);
  const maxDateStr = maxDate.toISOString().split('T')[0];

  return (
    <div className="bg-white text-ink min-h-screen">
      <SEOHead
        title="Book an Architecture & Technical Consultation | KJT TECHNOLOGIES"
        description="Schedule a 45-minute live engineering consultation with KJT TECHNOLOGIES systems architects. Available via Google Meet, Zoom, WhatsApp, or Kampala headquarters."
        canonicalPath="/book-consultation"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Book a Consultation', item: '/book-consultation' },
        ]}
      />

      <PageHeader
        title="Book a consultation"
        breadcrumbs={[{ label: 'Book a consultation' }]}
        intro="Choose a date and time to talk through your needs with our team, online or in person. Times are in East Africa Time (EAT)."
      />

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        {confirmedBooking ? (
          /* BOOKING CONFIRMATION SCREEN */
          <div className="bg-white rounded-lg border border-brand-600/40 p-8 sm:p-12 space-y-8 text-center animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-brand-50 text-brand-600 border border-brand-600/40 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">
                Consultation Request Received
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-navy-900">
                Booking Reserved, {confirmedBooking.fullName}
              </h2>
              {/* Mandatory pending confirmation note */}
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md text-amber-800 text-xs max-w-xl mx-auto leading-relaxed">
                <strong>Notice:</strong> Your consultation request is currently{' '}
                <span className="underline font-bold">Pending</span> and will be confirmed by a KJT TECHNOLOGIES solutions architect shortly via email and WhatsApp.
              </div>
            </div>

            {/* Booking Details Card */}
            <div className="bg-surface-muted border border-slate-300 rounded-lg p-6 max-w-lg mx-auto space-y-4 text-left">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <span className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                  Booking Reference
                </span>
                <span className="text-lg font-mono font-bold text-brand-600">
                  {confirmedBooking.bookingReference}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-ink-subtle block text-[10px] uppercase">Date &amp; Time</span>
                  <span className="text-navy-900 font-bold block mt-0.5">
                    {confirmedBooking.date}
                  </span>
                  <span className="text-brand-600 font-medium block">
                    {confirmedBooking.startTime} – {confirmedBooking.endTime} ({confirmedBooking.timeZone})
                  </span>
                </div>

                <div>
                  <span className="text-ink-subtle block text-[10px] uppercase">Meeting Method</span>
                  <span className="text-navy-900 font-bold block mt-0.5">
                    {confirmedBooking.meetingMethod}
                  </span>
                  {confirmedBooking.meetingMethod === 'Physical meeting' && (
                    <span className="text-[11px] text-amber-800 block mt-0.5">
                      Subject to office confirmation
                    </span>
                  )}
                </div>

                <div className="col-span-2 border-t border-line pt-2">
                  <span className="text-ink-subtle block text-[10px] uppercase">Service &amp; Topic</span>
                  <span className="text-ink font-medium block">
                    {confirmedBooking.service} &bull; {confirmedBooking.topic}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons: Add to Calendar & WhatsApp */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
              {/* Download .ics */}
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="px-5 py-2.5 rounded-md bg-slate-100 hover:bg-slate-200 text-navy-900 font-bold text-xs uppercase tracking-wider border border-slate-300 flex items-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>Download Calendar (.ics)</span>
              </button>

              {/* Google Calendar Link */}
              <a
                href={generateGoogleCalendarUrl(confirmedBooking)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-md bg-slate-100 hover:bg-slate-200 text-navy-900 font-bold text-xs uppercase tracking-wider border border-slate-300 flex items-center gap-2 transition"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Add to Google Calendar</span>
              </a>

              {/* WhatsApp follow up button as mandated */}
              <WhatsAppButton
                variant="consultation-followup"
                consultationReference={confirmedBooking.bookingReference}
                bookingDetails={{
                  date: confirmedBooking.date,
                  time: confirmedBooking.startTime,
                  service: confirmedBooking.service,
                }}
                label="Confirm on WhatsApp"
                className="px-5 py-2.5 rounded-md text-xs"
              />
            </div>

            <div className="pt-4 border-t border-line max-w-md mx-auto flex items-center justify-between text-xs text-ink-muted">
              <Link to="/request-quote" className="hover:text-brand-600 transition">
                Need an itemized project quote?
              </Link>
              <Link to="/" className="hover:text-navy-900 transition">
                Return to Homepage &rarr;
              </Link>
            </div>
          </div>
        ) : (
          /* BOOKING FORM */
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white rounded-lg border border-line p-6 sm:p-10 space-y-8"
          >
            {/* Step 1 Header: Choose Date & Slot */}
            <div className="border-b border-line pb-4 space-y-1">
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600 block">
                Step 1: Pick a Date &amp; Available Slot
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-navy-900">
                Consultation Scheduling
              </h2>
              <p className="text-xs text-ink-muted">
                Operating Hours: Monday – Friday &bull; 08:30 – 17:30 EAT &bull; Timezone: <span className="text-brand-600 font-semibold">Africa/Kampala (UTC+3)</span>
              </p>
            </div>

            {/* Date Picker & Timezone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="booking-date" className="text-xs font-semibold text-ink block">
                  Select Consultation Date <span className="text-red-700">*</span>
                </label>
                <div className="relative">
                  <input
                    id="booking-date"
                    type="date"
                    min={minDateStr}
                    max={maxDateStr}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-4 py-3 bg-white rounded-md border border-line text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-brand-600 transition cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink block">
                  Standard Local Timezone
                </label>
                <div className="px-4 py-3 bg-surface-muted rounded-md border border-line text-sm text-ink flex items-center justify-between">
                  <span className="font-mono text-xs">Africa/Kampala (EAT)</span>
                  <span className="text-[11px] text-brand-600 font-bold">UTC +03:00</span>
                </div>
              </div>
            </div>

            {/* Dynamic Slot Generator */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-ink flex items-center justify-between">
                <span>Available Consultation Slots (45 Minutes) <span className="text-red-700">*</span></span>
                {slotsLoading && <span className="text-[11px] text-brand-600 animate-pulse">Calculating availability...</span>}
              </label>

              {slotsNotice ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-md text-amber-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{slotsNotice}</span>
                </div>
              ) : availableSlots.length === 0 && !slotsLoading ? (
                <div className="p-4 bg-white rounded-md border border-line text-xs text-ink-muted text-center">
                  No slots available for this date. Please select another date above.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {availableSlots.map((slot) => {
                    const isSelected = selectedSlot?.startTime === slot.startTime;

                    if (!slot.available) {
                      return (
                        <div
                          key={slot.startTime}
                          title={slot.reason || 'Slot unavailable'}
                          className="p-3 bg-surface-muted rounded-md border border-line text-ink-subtle text-center text-xs line-through cursor-not-allowed"
                        >
                          {slot.startTime} – {slot.endTime}
                        </div>
                      );
                    }

                    return (
                      <button
                        key={slot.startTime}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`p-3 rounded-md border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-brand-600 border-brand-600 text-white scale-[1.02]'
                            : 'bg-white border-line text-ink hover:border-brand-600 hover:text-navy-900'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{slot.startTime} – {slot.endTime}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {errors.slot && <p className="text-[11px] text-red-700">{errors.slot}</p>}
            </div>

            {/* Meeting Method Selection */}
            <div className="space-y-3 pt-2">
              <label className="text-xs font-semibold text-ink block">
                Preferred Consultation Meeting Method <span className="text-red-700">*</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {MEETING_METHODS.map((m) => {
                  const Icon = m.icon;
                  const isSelected = meetingMethod === m.id;

                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMeetingMethod(m.id)}
                      className={`p-3.5 rounded-md border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-brand-50 border-brand-600 text-navy-900'
                          : 'bg-white border-line text-ink hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-brand-600' : 'text-ink-muted'}`} />
                        <span className="text-xs font-bold">{m.label}</span>
                      </div>
                      {m.note && (
                        <p className="text-[10px] text-amber-800 leading-tight mt-1">{m.note}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Client & Topic Details */}
            <div className="border-t border-line pt-6 space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-widest text-brand-600 block">
                  Step 2: Client &amp; Topic Details
                </span>
                <h3 className="text-lg font-bold text-navy-900">Your Technical Focus</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Full Name */}
                <div className="space-y-1.5">
                  <label htmlFor="book-name" className="text-xs font-semibold text-ink block">
                    Full Name <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="book-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Dr. Sarah Nabirye"
                    className={`w-full px-4 py-2.5 bg-white rounded-md border text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600 ${
                      errors.fullName ? 'border-red-600 ring-1 ring-red-600' : 'border-line'
                    }`}
                  />
                  {errors.fullName && <p className="text-[11px] text-red-700">{errors.fullName}</p>}
                </div>

                {/* Organization */}
                <div className="space-y-1.5">
                  <label htmlFor="book-org" className="text-xs font-semibold text-ink block">
                    Organization / Company
                  </label>
                  <input
                    id="book-org"
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g. Nabirye Health Systems (or Individual)"
                    className="w-full px-4 py-2.5 bg-white rounded-md border border-line text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600"
                  />
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label htmlFor="book-email" className="text-xs font-semibold text-ink block">
                    Corporate / Work Email <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="book-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sarah@nabiryehealth.org"
                    className={`w-full px-4 py-2.5 bg-white rounded-md border text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600 ${
                      errors.email ? 'border-red-600 ring-1 ring-red-600' : 'border-line'
                    }`}
                  />
                  {errors.email && <p className="text-[11px] text-red-700">{errors.email}</p>}
                </div>

                {/* Phone */}
                <div className="space-y-1.5">
                  <label htmlFor="book-phone" className="text-xs font-semibold text-ink block">
                    Telephone Number <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="book-phone"
                    type="tel"
                    value={phone}
                    onBlur={handlePhoneBlur}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+256 700 000 000"
                    className={`w-full px-4 py-2.5 bg-white rounded-md border text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600 ${
                      errors.phone ? 'border-red-600 ring-1 ring-red-600' : 'border-line'
                    }`}
                  />
                  {errors.phone && <p className="text-[11px] text-red-700">{errors.phone}</p>}
                </div>

                {/* WhatsApp */}
                <div className="space-y-1.5">
                  <label htmlFor="book-whatsapp" className="text-xs font-semibold text-ink block">
                    WhatsApp Number
                  </label>
                  <input
                    id="book-whatsapp"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+256 700 000 000"
                    className="w-full px-4 py-2.5 bg-white rounded-md border border-line text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600"
                  />
                </div>

                {/* Service Dropdown */}
                <div className="space-y-1.5">
                  <label htmlFor="book-service" className="text-xs font-semibold text-ink block">
                    Primary Service Category <span className="text-red-700">*</span>
                  </label>
                  <select
                    id="book-service"
                    value={selectedService}
                    onChange={(e) => setSelectedService(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white rounded-md border border-line text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-brand-600 cursor-pointer"
                  >
                    {servicesData.map((s) => (
                      <option key={s.id} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                    <option value="General Enterprise Consultation">General Enterprise Consultation</option>
                  </select>
                </div>
              </div>

              {/* Topic */}
              <div className="space-y-1.5 pt-1">
                <label htmlFor="book-topic" className="text-xs font-semibold text-ink block">
                  Consultation Topic or Subject <span className="text-red-700">*</span>
                </label>
                <input
                  id="book-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. School Biometric Attendance & Grade Portal Deployment"
                  className={`w-full px-4 py-2.5 bg-white rounded-md border text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600 ${
                    errors.topic ? 'border-red-600 ring-1 ring-red-600' : 'border-line'
                  }`}
                />
                {errors.topic && <p className="text-[11px] text-red-700">{errors.topic}</p>}
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label htmlFor="book-description" className="text-xs font-semibold text-ink block">
                  Detailed Discussion Objectives &amp; Background <span className="text-red-700">*</span>
                </label>
                <textarea
                  id="book-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Briefly describe what challenges your organization is facing, existing software in place, or specific questions for our solutions architect..."
                  className={`w-full px-4 py-2.5 bg-white rounded-md border text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600 ${
                    errors.description ? 'border-red-600 ring-1 ring-red-600' : 'border-line'
                  }`}
                />
                {errors.description && <p className="text-[11px] text-red-700">{errors.description}</p>}
              </div>

              {/* Additional Notes */}
              <div className="space-y-1.5">
                <label htmlFor="book-notes" className="text-xs font-semibold text-ink block">
                  Additional Notes or Special Attendee Requirements
                </label>
                <input
                  id="book-notes"
                  type="text"
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="e.g. 2 additional colleagues will join the call; please prepare screen sharing"
                  className="w-full px-4 py-2.5 bg-white rounded-md border border-line text-sm text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>

              {/* Privacy Consent */}
              <div className="pt-2">
                <div className="flex items-start gap-3 p-3.5 bg-white rounded-md border border-line">
                  <input
                    id="book-consent"
                    type="checkbox"
                    checked={privacyConsent}
                    onChange={(e) => setPrivacyConsent(e.target.checked)}
                    className="w-4 h-4 rounded text-brand-600 focus:ring-brand-600 bg-surface-muted border-slate-300 mt-0.5"
                  />
                  <label htmlFor="book-consent" className="text-xs text-ink leading-relaxed cursor-pointer">
                    I agree to the KJT TECHNOLOGIES{' '}
                    <Link to="/privacy-policy" target="_blank" className="text-brand-600 underline">
                      Privacy Policy
                    </Link>{' '}
                    and consent to receiving a meeting invitation and follow-up communication for this session.
                  </label>
                </div>
                {errors.privacyConsent && <p className="text-[11px] text-red-700 pl-7 mt-1">{errors.privacyConsent}</p>}
              </div>

              {submitError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-4 border-t border-line flex items-center justify-between">
              <div className="text-xs text-ink-muted">
                {selectedSlot ? (
                  <span>
                    Selected: <strong className="text-navy-900">{selectedDate}</strong> at{' '}
                    <strong className="text-brand-600">{selectedSlot.startTime} EAT</strong>
                  </span>
                ) : (
                  <span className="text-ink-subtle">Please choose a date &amp; slot above</span>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-8 py-3 rounded-md bg-brand-600 text-white font-bold text-xs uppercase tracking-widest hover:bg-brand-700 active:scale-95 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Reserving Slot...</span>
                  </>
                ) : (
                  <>
                    <CalendarIcon className="w-4 h-4" />
                    <span>Confirm Consultation Booking</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
};
