import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import client from '../../services/api/client';
import { API_ENDPOINTS } from '../../services/api/endpoints';
import AdminExamPrepModule from '../../components/examPrep/AdminExamPrepModule';
import {
  Users,
  Clock,
  CreditCard,
  Mail,
  FileText,
  Shield,
  Download,
  Search,
  Plus,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  EyeOff,
  Copy,
  Check,
  RefreshCw,
  LogOut,
  Send,
  Loader2,
  Calendar,
  Lock,
  X,
  Megaphone,
  Image as ImageIcon,
  UploadCloud,
  Trash2,
  ExternalLink,
  Sparkles,
  UserCheck,
  Camera,
  ArrowRight,
  Upload,
  ZoomIn,
  Phone,
  Printer,
  MailCheck,
  RotateCcw,
} from 'lucide-react';

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState('applications');
  // 'applications', 'memberships', 'attendance', 'fees', 'promotions', 'send-mail', 'email-history', 'audit-logs', 'overview'

  // Summary Metrics & Today's Code
  const [summary, setSummary] = useState(null);
  const [dailyCodeData, setDailyCodeData] = useState(null);
  const [showDailyCode, setShowDailyCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  // Tab Data States
  const [memberships, setMemberships] = useState([]);
  const [memberFilter, setMemberFilter] = useState(''); // status: '' | 'active' | 'inactive'
  const [memberSearch, setMemberSearch] = useState('');
  const [memberPlanFilter, setMemberPlanFilter] = useState(''); // '' | 'half-day-morning' | 'full-day-pass' | 'half-day-evening'
  const [memberFeeStatusFilter, setMemberFeeStatusFilter] = useState(''); // '' | 'dues' | 'advance' | 'paid'
  const [loadingMembers, setLoadingMembers] = useState(false);

  const [liveAttendance, setLiveAttendance] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [attendanceFilter, setAttendanceFilter] = useState('all'); // 'all' | 'present' | 'inside' | 'absent'
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceShiftFilter, setAttendanceShiftFilter] = useState('');

  const [invoices, setInvoices] = useState([]);
  const [duesList, setDuesList] = useState([]);
  const [paymentsList, setPaymentsList] = useState([]);
  const [billingSubTab, setBillingSubTab] = useState('payments'); // 'payments' | 'dues' | 'invoices'
  const [billingSearch, setBillingSearch] = useState('');
  const [billingMethodFilter, setBillingMethodFilter] = useState(''); // '' | 'CASH' | 'UPI' | 'BANK_TRANSFER'
  const [billingInvoiceStatusFilter, setBillingInvoiceStatusFilter] = useState(''); // '' | 'advance' | 'paid' | 'partially_paid' | 'unpaid'
  const [billingPlanFilter, setBillingPlanFilter] = useState('');
  const [loadingBilling, setLoadingBilling] = useState(false);

  const [campaigns, setCampaigns] = useState([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(false);

  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Modals & Action States
  const [showCreateMemberModal, setShowCreateMemberModal] = useState(false);
  const [enrollForm, setEnrollForm] = useState({
    name: '',
    email: '',
    phone: '',
    fatherName: '',
    emergencyContact: '',
    address: '',
    photo: null,
    aadharFront: null,
    aadharBack: null,
    planType: 'day_shift',
    monthlyFee: 500,
    initialPayment: 0,
    paymentMethod: 'CASH',
    referenceNumber: '',
    joiningDate: new Date().toISOString().split('T')[0],
    targetExam: '',
    notes: '',
  });
  const [submittingEnroll, setSubmittingEnroll] = useState(false);
  const [enrollError, setEnrollError] = useState('');
  const [enrollSuccess, setEnrollSuccess] = useState('');

  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [selectedMembership, setSelectedMembership] = useState(null);
  const [deactivateReason, setDeactivateReason] = useState('');

  // Reverse Payment Modal State
  const [showReverseModal, setShowReverseModal] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reversingPayment, setReversingPayment] = useState(false);

  // Fee Reminder State
  const [remindingUserId, setRemindingUserId] = useState(null);
  const [broadcastingReminders, setBroadcastingReminders] = useState(false);

  // Edit / Update Membership State
  const [showEditMemberModal, setShowEditMemberModal] = useState(false);
  const [editingMembership, setEditingMembership] = useState(null);
  const [editForm, setEditForm] = useState({
    planType: 'day_shift',
    planId: 'day-shift',
    planName: 'Day Shift Plan (7:00 AM – 8:00 PM)',
    slotType: 'DAY',
    shiftTimings: '7:00 AM - 8:00 PM',
    monthlyFee: 500,
    updateCurrentUnpaidInvoice: true,
    reason: '',
    feeAction: 'NO_CHANGE', // 'NO_CHANGE' | 'MARK_UNPAID' | 'MARK_PAID' | 'SET_AMOUNT'
    paidAmountInRupees: 500,
    paymentMethod: 'CASH',
    feeNotes: '',
  });
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [reactivatingId, setReactivatingId] = useState(null);

  // Email Delivery Logs State
  const [emailLogs, setEmailLogs] = useState([]);
  const [emailLogStats, setEmailLogStats] = useState({ total: 0, sent: 0, failed: 0, today: 0 });
  const [loadingEmailLogs, setLoadingEmailLogs] = useState(false);
  const [emailLogSearch, setEmailLogSearch] = useState('');
  const [emailLogStatusFilter, setEmailLogStatusFilter] = useState('ALL');
  const [emailLogTypeFilter, setEmailLogTypeFilter] = useState('ALL');
  const [emailLogPage, setEmailLogPage] = useState(1);
  const [emailLogPagination, setEmailLogPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [selectedEmailLog, setSelectedEmailLog] = useState(null);
  const [showEmailPreviewModal, setShowEmailPreviewModal] = useState(false);
  const [resendingEmailId, setResendingEmailId] = useState(null);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    invoiceId: '',
    amountRupees: '',
    method: 'CASH',
    referenceNumber: '',
    notes: '',
  });

  // Send Mail Campaign Form
  const [mailForm, setMailForm] = useState({
    subject: '',
    htmlContent: '',
    targetAudience: 'ALL',
  });
  const [audienceCount, setAudienceCount] = useState(null);
  const [sendingMail, setSendingMail] = useState(false);
  const [campaignStatusMsg, setCampaignStatusMsg] = useState('');

  // Banners & Popup Promotions state
  const [promoSettings, setPromoSettings] = useState({
    entry_popup: {
      enabled: false,
      imageUrl: '',
      title: '',
      actionUrl: '',
    },
    top_announcement_bar: {
      enabled: false,
      text: '',
      linkText: '',
      linkUrl: '',
    },
  });
  const [loadingPromoSettings, setLoadingPromoSettings] = useState(false);
  const [savingPromoKey, setSavingPromoKey] = useState(null);
  const [promoToast, setPromoToast] = useState({ type: '', message: '' });
  const [previewPopupOpen, setPreviewPopupOpen] = useState(false);

  // Member Registration Applications
  const [applications, setApplications] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [pendingAppsCount, setPendingAppsCount] = useState(0);
  const [selectedApp, setSelectedApp] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [approvingApp, setApprovingApp] = useState(false);
  const [rejectingApp, setRejectingApp] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [appFilterStatus, setAppFilterStatus] = useState('PENDING');
  const [appSearch, setAppSearch] = useState('');
  const [selectedStudentProfile, setSelectedStudentProfile] = useState(null);
  const [showStudentProfileModal, setShowStudentProfileModal] = useState(false);
  const [approveForm, setApproveForm] = useState({
    joiningDate: new Date().toISOString().split('T')[0],
    slotType: 'day_shift',
    planName: 'Day Shift Plan (7 AM – 8 PM)',
    shiftTimings: '7:00 AM – 8:00 PM',
    monthlyFee: 500,
    initialPayment: 500,
    paymentMethod: 'CASH',
    referenceNumber: '',
    notes: '',
  });

  // Initial load
  useEffect(() => {
    fetchSummaryAndCode();
    fetchApplications();
  }, []);

  const fetchSummaryAndCode = async () => {
    try {
      setLoadingMetrics(true);
      const [sumRes, codeRes, appsRes] = await Promise.all([
        client.get(API_ENDPOINTS.DASHBOARD.ADMIN_SUMMARY),
        client.get(API_ENDPOINTS.DASHBOARD.ADMIN_DAILY_CODE),
        client.get(API_ENDPOINTS.ADMIN.APPLICATIONS, { params: { status: 'PENDING' } }).catch(() => null),
      ]);
      if (sumRes && sumRes.success) setSummary(sumRes.data);
      if (codeRes && codeRes.success) setDailyCodeData(codeRes.data);
      if (appsRes && appsRes.success) {
        setPendingAppsCount(appsRes.data.pendingCount || 0);
      }
    } catch (err) {
      console.error('Error fetching admin summary:', err);
    } finally {
      setLoadingMetrics(false);
    }
  };

  // Load Memberships Tab
  const fetchMemberships = async () => {
    try {
      setLoadingMembers(true);
      const res = await client.get(API_ENDPOINTS.MEMBERSHIPS.LIST, {
        params: {
          status: memberFilter || undefined,
          search: memberSearch || undefined,
        },
      });
      if (res && res.success) {
        setMemberships(res.data.memberships || []);
      }
    } catch (err) {
      console.error('Error loading memberships:', err);
    } finally {
      setLoadingMembers(false);
    }
  };

  // Load Live Attendance Tab
  const fetchLiveAttendance = async (dateOverride) => {
    try {
      setLoadingAttendance(true);
      const targetDate = dateOverride || attendanceDate;
      const res = await client.get(API_ENDPOINTS.ATTENDANCE.ADMIN_LIVE, {
        params: { date: targetDate },
      });
      if (res && res.success) {
        setLiveAttendance(res.data);
      }
    } catch (err) {
      console.error('Error loading attendance:', err);
    } finally {
      setLoadingAttendance(false);
    }
  };

  // Load Invoices & Dues Tab
  const fetchBilling = async () => {
    try {
      setLoadingBilling(true);
      const [invRes, duesRes, payRes] = await Promise.all([
        client.get(API_ENDPOINTS.BILLING.INVOICES),
        client.get(API_ENDPOINTS.BILLING.OUTSTANDING_DUES),
        client.get(API_ENDPOINTS.BILLING.PAYMENT_HISTORY),
      ]);
      if (invRes && invRes.success) setInvoices(invRes.data.invoices || []);
      if (duesRes && duesRes.success) setDuesList(duesRes.data.duesByUser || []);
      if (payRes && payRes.success) setPaymentsList(payRes.data.payments || []);
    } catch (err) {
      console.error('Error loading billing:', err);
    } finally {
      setLoadingBilling(false);
    }
  };

  // Load Email Campaigns Tab
  const fetchCampaigns = async () => {
    try {
      setLoadingCampaigns(true);
      const res = await client.get(API_ENDPOINTS.EMAIL.CAMPAIGNS);
      if (res && res.success) {
        setCampaigns(res.data.campaigns || []);
      }
    } catch (err) {
      console.error('Error loading campaigns:', err);
    } finally {
      setLoadingCampaigns(false);
    }
  };

  // Load Audit Logs Tab
  const fetchAuditLogs = async () => {
    try {
      setLoadingAudit(true);
      const res = await client.get(API_ENDPOINTS.ADMIN.AUDIT_LOGS);
      if (res && res.success) {
        setAuditLogs(res.data.logs || []);
      }
    } catch (err) {
      console.error('Error loading audit logs:', err);
    } finally {
      setLoadingAudit(false);
    }
  };

  // Load System Email Delivery Logs
  const fetchEmailLogs = async (page = emailLogPage) => {
    try {
      setLoadingEmailLogs(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: '25',
      });
      if (emailLogSearch.trim()) params.append('search', emailLogSearch.trim());
      if (emailLogStatusFilter !== 'ALL') params.append('status', emailLogStatusFilter);
      if (emailLogTypeFilter !== 'ALL') params.append('emailType', emailLogTypeFilter);

      const res = await client.get(`${API_ENDPOINTS.ADMIN.EMAIL_LOGS}?${params.toString()}`);
      if (res && res.success) {
        setEmailLogs(res.data.logs || []);
        setEmailLogPagination(res.data.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 });
        if (res.data.stats) {
          setEmailLogStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Error loading email logs:', err);
    } finally {
      setLoadingEmailLogs(false);
    }
  };

  // Resend Email handler
  const handleResendEmail = async (logId) => {
    try {
      setResendingEmailId(logId);
      const res = await client.post(API_ENDPOINTS.ADMIN.RESEND_EMAIL(logId));
      if (res && res.success) {
        alert(res.message || 'Email resent successfully!');
        fetchEmailLogs();
      }
    } catch (err) {
      alert(err.message || 'Failed to resend email');
    } finally {
      setResendingEmailId(null);
    }
  };

  // Load Promotions & Site Settings
  const fetchPromoSettings = async () => {
    try {
      setLoadingPromoSettings(true);
      const res = await client.get(API_ENDPOINTS.ADMIN.SETTINGS);
      if (res && res.success && res.data?.settings) {
        setPromoSettings((prev) => ({
          entry_popup: {
            ...prev.entry_popup,
            ...(res.data.settings.entry_popup || {}),
          },
          top_announcement_bar: {
            ...prev.top_announcement_bar,
            ...(res.data.settings.top_announcement_bar || {}),
          },
        }));
      }
    } catch (err) {
      console.error('Error loading promo settings:', err);
    } finally {
      setLoadingPromoSettings(false);
    }
  };

  // Save specific promotional setting
  const handleSavePromoSetting = async (key) => {
    try {
      setSavingPromoKey(key);
      setPromoToast({ type: '', message: '' });
      const value = promoSettings[key];
      const desc =
        key === 'entry_popup'
          ? 'Homepage entry promotional popup modal configuration'
          : 'Top notice & alert banner across home and student dashboard';

      const res = await client.put(API_ENDPOINTS.ADMIN.SETTINGS, {
        key,
        value,
        description: desc,
      });

      if (res && res.success) {
        setPromoToast({
          type: 'success',
          message:
            key === 'entry_popup'
              ? 'Entry Popup configuration saved successfully! Changes are now live on website.'
              : 'Top Announcement Banner saved successfully! Changes are now live on Home & Student Dashboard.',
        });
        setTimeout(() => setPromoToast({ type: '', message: '' }), 5000);
      }
    } catch (err) {
      console.error('Error saving promo setting:', err);
      setPromoToast({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to save settings',
      });
    } finally {
      setSavingPromoKey(null);
    }
  };

  // Image File Upload and Client-side Canvas Compression
  const handlePopupImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (JPG, PNG, WebP).');
      return;
    }

    try {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 1200;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height = Math.round((height * MAX_WIDTH) / width);
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width = Math.round((width * MAX_HEIGHT) / height);
              height = MAX_HEIGHT;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.82);
          setPromoSettings((prev) => ({
            ...prev,
            entry_popup: {
              ...prev.entry_popup,
              imageUrl: compressedBase64,
            },
          }));
        };
      };
    } catch (err) {
      console.error('Error processing image:', err);
      alert('Could not process selected image. Please try another file.');
    }
  };

  // Compress & set Aadhar card photo for desk enrollment
  const handleDeskAadharUpload = (e, side) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 1200;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        if (side === 'photo') {
          setEnrollForm((prev) => ({ ...prev, photo: dataUrl }));
        } else if (side === 'front') {
          setEnrollForm((prev) => ({ ...prev, aadharFront: dataUrl }));
        } else {
          setEnrollForm((prev) => ({ ...prev, aadharBack: dataUrl }));
        }
      };
    };
  };

  // Fetch Member Registration Applications
  const fetchApplications = async (statusOverride, searchOverride) => {
    try {
      setLoadingApps(true);
      const statusToUse = statusOverride !== undefined ? statusOverride : appFilterStatus;
      const searchToUse = searchOverride !== undefined ? searchOverride : appSearch;

      const params = {};
      if (statusToUse && statusToUse !== 'ALL') params.status = statusToUse;
      if (searchToUse.trim()) params.search = searchToUse.trim();

      const res = await client.get(API_ENDPOINTS.ADMIN.APPLICATIONS, { params });
      if (res && res.success) {
        setApplications(res.data.applications || []);
        setPendingAppsCount(res.data.pendingCount || 0);
      }
    } catch (err) {
      console.error('Error loading applications:', err);
    } finally {
      setLoadingApps(false);
    }
  };

  // Open Application Review Modal
  const handleOpenReview = (app) => {
    setSelectedApp(app);
    setApproveForm({
      joiningDate: new Date().toISOString().split('T')[0],
      slotType: 'day_shift',
      planName: 'Day Shift Plan (7 AM – 8 PM)',
      shiftTimings: '7:00 AM – 8:00 PM',
      monthlyFee: 500,
      initialPayment: 500,
      paymentMethod: 'CASH',
      referenceNumber: '',
      notes: '',
    });
    setShowReviewModal(true);
  };

  // Select Plan for Approval
  const handleApprovePlanSelect = (planKey) => {
    if (planKey === 'day_shift') {
      setApproveForm((prev) => ({
        ...prev,
        slotType: 'day_shift',
        planName: 'Day Shift Plan (7 AM – 8 PM)',
        shiftTimings: '7:00 AM – 8:00 PM',
        monthlyFee: 500,
        initialPayment: 500,
      }));
    } else if (planKey === 'night_shift') {
      setApproveForm((prev) => ({
        ...prev,
        slotType: 'night_shift',
        planName: 'Night Shift Plan (8 PM – 8 AM)',
        shiftTimings: '8:00 PM – 8:00 AM',
        monthlyFee: 600,
        initialPayment: 600,
      }));
    } else if (planKey === 'full_day_24h') {
      setApproveForm((prev) => ({
        ...prev,
        slotType: 'full_day_24h',
        planName: '24 Hours Dedicated Plan (24×7)',
        shiftTimings: 'Round the Clock (24×7)',
        monthlyFee: 800,
        initialPayment: 800,
      }));
    }
  };

  // Confirm Approval & Student Enrollment
  const handleConfirmApproveApplication = async (e) => {
    e.preventDefault();
    if (!selectedApp) return;

    try {
      setApprovingApp(true);
      const res = await client.post(
        API_ENDPOINTS.ADMIN.APPROVE_APPLICATION(selectedApp._id),
        approveForm
      );
      if (res && res.success) {
        const approvedId = selectedApp._id;
        setShowReviewModal(false);
        setSelectedApp(null);
        setApplications((prev) => prev.filter((a) => a._id !== approvedId));
        setPendingAppsCount((prev) => Math.max(0, prev - 1));
        fetchApplications(appFilterStatus);
        fetchMemberships();
        fetchSummaryAndCode();
        alert('Application approved! Student enrolled and confirmation email sent.');
      }
    } catch (err) {
      console.error('Approval failed:', err);
      alert(err.response?.data?.message || err.message || 'Failed to approve application');
    } finally {
      setApprovingApp(false);
    }
  };

  // Confirm Rejection
  const handleConfirmRejectApplication = async (e) => {
    e.preventDefault();
    if (!selectedApp || !rejectReason.trim()) return;

    try {
      setRejectingApp(true);
      const res = await client.post(
        API_ENDPOINTS.ADMIN.REJECT_APPLICATION(selectedApp._id),
        { reason: rejectReason.trim() }
      );
      if (res && res.success) {
        const rejectedId = selectedApp._id;
        setShowRejectModal(false);
        setShowReviewModal(false);
        setSelectedApp(null);
        setRejectReason('');
        setApplications((prev) => prev.filter((a) => a._id !== rejectedId));
        setPendingAppsCount((prev) => Math.max(0, prev - 1));
        fetchApplications(appFilterStatus);
        alert('Application rejected and notice email sent to applicant.');
      }
    } catch (err) {
      console.error('Rejection failed:', err);
      alert(err.response?.data?.message || err.message || 'Failed to reject application');
    } finally {
      setRejectingApp(false);
    }
  };

  // Switch tabs and load relevant dataset
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'applications') fetchApplications();
    if (tab === 'memberships') fetchMemberships();
    if (tab === 'attendance') fetchLiveAttendance();
    if (tab === 'fees') fetchBilling();
    if (tab === 'promotions') fetchPromoSettings();
    if (tab === 'email-history') fetchCampaigns();
    if (tab === 'audit-logs') fetchAuditLogs();
    if (tab === 'email-logs') fetchEmailLogs(1);
  };

  // Copy Today's Daily Code
  const handleCopyDailyCode = () => {
    if (dailyCodeData?.code) {
      navigator.clipboard.writeText(dailyCodeData.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  // Handle Membership Deactivation
  const handleConfirmDeactivate = async () => {
    if (!selectedMembership || !deactivateReason.trim()) return;
    try {
      const res = await client.patch(
        API_ENDPOINTS.MEMBERSHIPS.DEACTIVATE(selectedMembership._id),
        { reason: deactivateReason.trim() }
      );
      if (res && res.success) {
        setShowDeactivateModal(false);
        setSelectedMembership(null);
        setDeactivateReason('');
        await Promise.all([fetchMemberships(), fetchSummaryAndCode(), fetchBilling()]);
      }
    } catch (err) {
      alert(`Deactivation failed: ${err.message}`);
    }
  };

  // 1-Click Reactivate Membership for Admin
  const handleReactivate = async (membershipId, studentName) => {
    try {
      setReactivatingId(membershipId);
      const res = await client.patch(API_ENDPOINTS.MEMBERSHIPS.REACTIVATE(membershipId), {
        reason: '1-click reactivation by admin',
      });
      if (res && res.success) {
        await Promise.all([fetchMemberships(), fetchSummaryAndCode(), fetchBilling()]);
        alert(`Successfully reactivated membership for ${studentName || 'student'}!`);
      }
    } catch (err) {
      alert(`Reactivation failed: ${err.message || 'Error occurred'}`);
    } finally {
      setReactivatingId(null);
    }
  };

  // Open Edit Membership Modal
  const handleOpenEditModal = (m) => {
    setEditingMembership(m);
    setEditError('');
    let pType = 'day_shift';
    if (m.planId?.includes('day-shift') || m.planId?.includes('morning')) pType = 'day_shift';
    else if (m.planId?.includes('night') || m.planId?.includes('evening')) pType = 'night_shift';
    else if (m.planId?.includes('24') || m.planId?.includes('full-day')) pType = 'full_day_24h';
    else if (m.planId === 'custom') pType = 'custom';

    const currentMonthlyFee = (m.monthlyFeeInPaise || 0) / 100;
    const isDue = (m.billingSummary?.totalDuePaise || 0) > 0;

    setEditForm({
      planType: pType,
      planId: m.planId || 'day-shift',
      planName: m.planName || 'Day Shift Plan (7:00 AM – 8:00 PM)',
      slotType: m.slotType || 'DAY',
      shiftTimings: m.shiftTimings || '7:00 AM - 8:00 PM',
      monthlyFee: currentMonthlyFee,
      updateCurrentUnpaidInvoice: true,
      reason: '',
      feeAction: 'NO_CHANGE',
      paidAmountInRupees: isDue ? 0 : currentMonthlyFee,
      paymentMethod: 'CASH',
      feeNotes: '',
      reactivateIfInactive: m.status !== 'active',
      status: m.status,
    });
    setShowEditMemberModal(true);
  };

  // Handle Plan Type selection inside Edit Modal
  const handleEditPlanSelect = (type) => {
    const planMeta = {
      day_shift: {
        planId: 'day-shift',
        planName: 'Day Shift Plan (7:00 AM – 8:00 PM)',
        slotType: 'DAY',
        shiftTimings: '7:00 AM - 8:00 PM',
        fee: 500,
      },
      night_shift: {
        planId: 'night-shift',
        planName: 'Night Shift Plan (8:00 PM – 8:00 AM)',
        slotType: 'NIGHT',
        shiftTimings: '8:00 PM - 8:00 AM',
        fee: 600,
      },
      full_day_24h: {
        planId: 'full-day-24h',
        planName: '24 Hours Dedicated Plan',
        slotType: 'TWENTY_FOUR_HOURS',
        shiftTimings: '24 Hours (Round the Clock)',
        fee: 800,
      },
    }[type];

    if (planMeta) {
      setEditForm((prev) => ({
        ...prev,
        planType: type,
        planId: planMeta.planId,
        planName: planMeta.planName,
        slotType: planMeta.slotType,
        shiftTimings: planMeta.shiftTimings,
        monthlyFee: planMeta.fee,
      }));
    } else {
      setEditForm((prev) => ({
        ...prev,
        planType: 'custom',
        planId: 'custom',
      }));
    }
  };

  // Save Membership & Shift Updates
  const handleSaveEditMembership = async (e) => {
    e.preventDefault();
    if (!editingMembership) return;
    setSubmittingEdit(true);
    setEditError('');

    try {
      const feeInPaise = Math.round(Number(editForm.monthlyFee) * 100);
      if (isNaN(feeInPaise) || feeInPaise < 0) {
        throw new Error('Please enter a valid monthly fee in Rupees');
      }

      const res = await client.put(API_ENDPOINTS.MEMBERSHIPS.UPDATE(editingMembership._id), {
        planId: editForm.planId,
        planName: editForm.planName,
        slotType: editForm.slotType,
        shiftTimings: editForm.shiftTimings,
        monthlyFeeInPaise: feeInPaise,
        status: (editingMembership.status !== 'active' && editForm.reactivateIfInactive) ? 'active' : editForm.status,
        updateCurrentUnpaidInvoice: editForm.updateCurrentUnpaidInvoice,
        reason: editForm.reason.trim() || 'Shift and/or monthly fee updated by admin',
        feeAction: editForm.feeAction,
        paidAmountInRupees: editForm.paidAmountInRupees !== '' ? Number(editForm.paidAmountInRupees) : undefined,
        paymentMethod: editForm.paymentMethod,
        feeNotes: editForm.feeNotes || editForm.reason,
      });

      if (res && res.success) {
        setShowEditMemberModal(false);
        setEditingMembership(null);
        await Promise.all([fetchMemberships(), fetchSummaryAndCode(), fetchBilling()]);
        alert('Membership plan, shift, and fee updated successfully!');
      }
    } catch (err) {
      setEditError(err.message || 'Failed to update membership');
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Handle Plan Type selection during enrollment
  const handleEnrollPlanSelect = (type) => {
    let fee = 500;
    if (type === 'night_shift') {
      fee = 600;
    } else if (type === 'full_day_24h') {
      fee = 800;
    }
    setEnrollForm((prev) => {
      // Only auto-update initialPayment if user previously had it matching the full monthly fee.
      // If user had set it to 0 or another custom number, preserve their choice!
      const wasFullFee = Number(prev.initialPayment) === Number(prev.monthlyFee) && Number(prev.monthlyFee) > 0;
      return {
        ...prev,
        planType: type,
        monthlyFee: fee,
        initialPayment: wasFullFee ? fee : prev.initialPayment,
      };
    });
  };

  // Handle Enroll Member Submission
  const handleEnrollMember = async (e) => {
    e.preventDefault();
    setSubmittingEnroll(true);
    setEnrollError('');
    setEnrollSuccess('');

    try {
      const planMeta = {
        day_shift: {
          planId: 'day-shift',
          planName: 'Day Shift Plan (7:00 AM – 8:00 PM)',
          slotType: 'DAY',
          shiftTimings: '7:00 AM - 8:00 PM',
        },
        night_shift: {
          planId: 'night-shift',
          planName: 'Night Shift Plan (8:00 PM – 8:00 AM)',
          slotType: 'NIGHT',
          shiftTimings: '8:00 PM - 8:00 AM',
        },
        full_day_24h: {
          planId: 'full-day-24h',
          planName: '24 Hours Dedicated Plan',
          slotType: 'TWENTY_FOUR_HOURS',
          shiftTimings: '24 Hours (Round the Clock)',
        },
      }[enrollForm.planType] || {
        planId: 'day-shift',
        planName: 'Day Shift Plan (7:00 AM – 8:00 PM)',
        slotType: 'DAY',
        shiftTimings: '7:00 AM - 8:00 PM',
      };

      const res = await client.post(API_ENDPOINTS.MEMBERSHIPS.CREATE, {
        name: enrollForm.name.trim(),
        email: enrollForm.email.toLowerCase().trim(),
        phone: enrollForm.phone.trim(),
        fatherName: enrollForm.fatherName?.trim() || '',
        emergencyContact: enrollForm.emergencyContact?.trim() || '',
        address: enrollForm.address?.trim() || '',
        targetExam: enrollForm.targetExam?.trim() || '',
        photo: enrollForm.photo || '',
        aadharFront: enrollForm.aadharFront || '',
        aadharBack: enrollForm.aadharBack || '',
        joiningDate: enrollForm.joiningDate,
        monthlyFeeInPaise: Math.round(Number(enrollForm.monthlyFee) * 100),
        initialPaymentInPaise: Math.round(Number(enrollForm.initialPayment || 0) * 100),
        paymentMethod: enrollForm.paymentMethod || 'CASH',
        referenceNumber: enrollForm.referenceNumber?.trim() || '',
        planId: planMeta.planId,
        planName: planMeta.planName,
        slotType: planMeta.slotType,
        shiftTimings: planMeta.shiftTimings,
        notes: enrollForm.notes.trim() || (enrollForm.targetExam ? `Target Exam: ${enrollForm.targetExam}` : ''),
      });

      if (res && res.success) {
        setEnrollSuccess(
          Number(enrollForm.initialPayment) > 0
            ? `Member "${enrollForm.name}" enrolled & payment of ₹${enrollForm.initialPayment} recorded successfully!`
            : `Member "${enrollForm.name}" enrolled successfully! They can now log in using Google with ${enrollForm.email}.`
        );
        setEnrollForm({
          name: '',
          email: '',
          phone: '',
          fatherName: '',
          emergencyContact: '',
          address: '',
          photo: null,
          aadharFront: null,
          aadharBack: null,
          planType: 'day_shift',
          monthlyFee: 500,
          initialPayment: 0,
          paymentMethod: 'CASH',
          referenceNumber: '',
          joiningDate: new Date().toISOString().split('T')[0],
          targetExam: '',
          notes: '',
        });
        fetchMemberships();
        fetchSummaryAndCode();
        fetchBilling();
        setTimeout(() => {
          setShowCreateMemberModal(false);
          setEnrollSuccess('');
        }, 2200);
      } else {
        setEnrollError(res?.error?.message || 'Failed to enroll member');
      }
    } catch (err) {
      setEnrollError(err.message || 'Error creating membership');
    } finally {
      setSubmittingEnroll(false);
    }
  };

  // Handle Record Payment
  const handleRecordPayment = async (e) => {
    e.preventDefault();
    const amountPaise = Math.round(parseFloat(paymentForm.amountRupees) * 100);
    if (!paymentForm.invoiceId || isNaN(amountPaise) || amountPaise <= 0) {
      alert('Please enter a valid invoice and payment amount');
      return;
    }

    try {
      const res = await client.post(API_ENDPOINTS.BILLING.RECORD_PAYMENT, {
        invoiceId: paymentForm.invoiceId,
        amountInPaise: amountPaise,
        method: paymentForm.method,
        referenceNumber: paymentForm.referenceNumber,
        notes: paymentForm.notes,
      });

      if (res && res.success) {
        const allocation = res.data?.allocation;
        setShowPaymentModal(false);
        setPaymentForm({
          invoiceId: '',
          amountRupees: '',
          method: 'CASH',
          referenceNumber: '',
          notes: '',
        });
        await Promise.all([fetchBilling(), fetchMemberships(), fetchSummaryAndCode()]);
        if (allocation && allocation.invoices?.length > 1) {
          alert(`Payment of ₹${amountPaise / 100} recorded successfully!\n\n✓ Current invoice settled.\n🟣 Advance payment credited for next month (${allocation.invoices.length} billing cycles covered)!`);
        } else {
          alert(`Payment of ₹${amountPaise / 100} recorded successfully!`);
        }
      }
    } catch (err) {
      alert(`Payment failed: ${err.message}`);
    }
  };

  // Handle Reverse Payment
  const handleReversePayment = async (e) => {
    e.preventDefault();
    if (!selectedPayment) return;
    if (!reverseReason.trim()) {
      alert('Please enter a reversal reason (e.g. Mistakenly recorded during enrollment).');
      return;
    }

    try {
      setReversingPayment(true);
      const res = await client.post(API_ENDPOINTS.BILLING.REVERSE_PAYMENT(selectedPayment._id), {
        reason: reverseReason.trim(),
      });

      if (res && res.success) {
        setShowReverseModal(false);
        setSelectedPayment(null);
        setReverseReason('');
        await Promise.all([fetchBilling(), fetchMemberships(), fetchSummaryAndCode()]);
        alert(`Payment receipt ${selectedPayment.paymentNumber} has been reversed successfully!`);
      } else {
        alert(res?.error?.message || 'Failed to reverse payment');
      }
    } catch (err) {
      alert(err.message || 'Error reversing payment');
    } finally {
      setReversingPayment(false);
    }
  };

  // Handle 1-Click Fee Reminder for Single Student
  const handleSendFeeReminder = async (studentUserId, studentName, amount) => {
    if (!window.confirm(`Send payment reminder email to ${studentName || 'this student'} for pending dues of ₹${amount}?`)) {
      return;
    }
    setRemindingUserId(studentUserId);
    try {
      const res = await client.post(API_ENDPOINTS.BILLING.SEND_FEE_REMINDER, { userId: studentUserId });
      if (res && res.success) {
        alert(`Fee reminder email sent successfully to ${studentName || 'student'}!`);
      } else {
        alert(res?.error?.message || 'Failed to send fee reminder');
      }
    } catch (err) {
      alert(err.message || 'Error sending fee reminder');
    } finally {
      setRemindingUserId(null);
    }
  };

  // Handle Broadcast Fee Reminders to All Students with Pending Dues
  const handleBroadcastFeeReminders = async (duesCount) => {
    if (!window.confirm(`Are you sure you want to send fee reminder emails to ALL ${duesCount} students with outstanding dues?`)) {
      return;
    }
    setBroadcastingReminders(true);
    try {
      const res = await client.post(API_ENDPOINTS.BILLING.SEND_FEE_REMINDER, { sendToAll: true });
      if (res && res.success) {
        alert(`Fee reminders successfully sent to ${res.data?.sentCount || 0} students!`);
      } else {
        alert(res?.error?.message || 'Failed to broadcast fee reminders');
      }
    } catch (err) {
      alert(err.message || 'Error broadcasting fee reminders');
    } finally {
      setBroadcastingReminders(false);
    }
  };

  // Handle Send Email Campaign
  const handleSendCampaign = async (e) => {
    e.preventDefault();
    if (!mailForm.subject.trim() || !mailForm.htmlContent.trim()) {
      alert('Please fill in both subject and message content');
      return;
    }

    setSendingMail(true);
    setCampaignStatusMsg('');
    try {
      const res = await client.post(API_ENDPOINTS.EMAIL.CAMPAIGNS, {
        subject: mailForm.subject.trim(),
        htmlContent: mailForm.htmlContent.trim(),
        targetAudience: mailForm.targetAudience,
      });

      if (res && res.success) {
        setCampaignStatusMsg(`Campaign sent successfully to ${res.data.sentCount} recipients!`);
        setMailForm({ subject: '', htmlContent: '', targetAudience: 'ALL' });
        fetchCampaigns();
      }
    } catch (err) {
      setCampaignStatusMsg(`Error: ${err.message}`);
    } finally {
      setSendingMail(false);
    }
  };

  // Estimate Audience Count
  const handleEstimateAudience = async () => {
    try {
      const res = await client.post('/email/estimate', {
        targetAudience: mailForm.targetAudience,
      });
      if (res && res.success) {
        setAudienceCount(res.data.recipientCount);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Trigger CSV Export safely
  const handleExportCsv = (type) => {
    window.open(`${API_ENDPOINTS.ADMIN.EXPORT_CSV}?type=${type}`, '_blank');
  };

  // Helper to match shift/plan filter against planId and planName
  const matchesPlanFilter = (planIdentifier, planName, filterVal) => {
    if (!filterVal) return true;
    const pId = (planIdentifier || '').toLowerCase();
    const pName = (planName || '').toLowerCase();
    const f = filterVal.toLowerCase();
    if (f === 'day') return pId.includes('day') || pName.includes('day') || pId.includes('morning') || pName.includes('morning');
    if (f === 'night') return pId.includes('night') || pName.includes('night') || pId.includes('evening') || pName.includes('evening');
    if (f === '24') return pId.includes('24') || pName.includes('24') || pId.includes('full') || pName.includes('full');
    return pId.includes(f) || pName.includes(f);
  };

  // Filtered Memberships for Tab 2 (Students & Members)
  const filteredMemberships = memberships.filter((m) => {
    if (memberFilter && m.status !== memberFilter) return false;
    if (memberPlanFilter && !matchesPlanFilter(m.planId, m.planName, memberPlanFilter)) return false;
    if (memberFeeStatusFilter === 'dues' && (!m.billingSummary || m.billingSummary.totalDuePaise <= 0)) return false;
    if (memberFeeStatusFilter === 'advance' && (!m.billingSummary || !m.billingSummary.isAdvancePaid)) return false;
    if (memberFeeStatusFilter === 'paid' && (!m.billingSummary || m.billingSummary.totalDuePaise > 0 || m.billingSummary.isAdvancePaid)) return false;
    if (memberSearch.trim()) {
      const q = memberSearch.toLowerCase().trim();
      const nameMatch = (m.userId?.name || '').toLowerCase().includes(q);
      const emailMatch = (m.userId?.email || '').toLowerCase().includes(q);
      const phoneMatch = (m.userId?.phone || '').includes(q);
      if (!nameMatch && !emailMatch && !phoneMatch) return false;
    }
    return true;
  });

  // Filtered Live Attendance Records for Tab 3 (Live Attendance)
  const filteredAttendanceRecords = (liveAttendance?.allRecords || []).filter((att) => {
    if (attendanceFilter === 'present' && !att.isPresent) return false;
    if (attendanceFilter === 'inside' && (!att.inTime || att.outTime)) return false;
    if (attendanceFilter === 'absent' && att.isPresent) return false;
    if (attendanceSearch.trim()) {
      const q = attendanceSearch.toLowerCase().trim();
      const studentName = (att.userId?.name || '').toLowerCase();
      const studentEmail = (att.userId?.email || '').toLowerCase();
      if (!studentName.includes(q) && !studentEmail.includes(q)) return false;
    }
    if (attendanceShiftFilter && !matchesPlanFilter(att.planId, att.planName, attendanceShiftFilter)) {
      return false;
    }
    return true;
  });

  // Filtered Billing Lists for Tab 4 (Fees & Invoices)
  const filteredPayments = paymentsList.filter((p) => {
    if (billingMethodFilter && p.method?.toUpperCase() !== billingMethodFilter) return false;
    if (billingPlanFilter && !matchesPlanFilter(p.invoiceId?.planId, p.invoiceId?.planName, billingPlanFilter)) return false;
    if (billingSearch.trim()) {
      const q = billingSearch.toLowerCase().trim();
      const studentName = (p.userId?.name || '').toLowerCase();
      const studentEmail = (p.userId?.email || '').toLowerCase();
      const paymentNum = (p.paymentNumber || '').toLowerCase();
      const invoiceNum = (p.invoiceId?.invoiceNumber || '').toLowerCase();
      const refNum = (p.referenceNumber || '').toLowerCase();
      if (
        !studentName.includes(q) &&
        !studentEmail.includes(q) &&
        !paymentNum.includes(q) &&
        !invoiceNum.includes(q) &&
        !refNum.includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const filteredDues = duesList.filter((due) => {
    if (billingPlanFilter && !matchesPlanFilter(due.membershipId, due.membershipPlan, billingPlanFilter)) return false;
    if (billingSearch.trim()) {
      const q = billingSearch.toLowerCase().trim();
      const studentName = (due.user?.name || '').toLowerCase();
      const studentEmail = (due.user?.email || '').toLowerCase();
      const planName = (due.membershipPlan || '').toLowerCase();
      if (!studentName.includes(q) && !studentEmail.includes(q) && !planName.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const filteredInvoices = invoices.filter((inv) => {
    if (billingInvoiceStatusFilter) {
      if (billingInvoiceStatusFilter === 'advance') {
        const isAdv = (inv.notes && inv.notes.toLowerCase().includes('advance')) || new Date(inv.billingPeriodStart) > new Date();
        if (!isAdv) return false;
      } else if (inv.status !== billingInvoiceStatusFilter) {
        return false;
      }
    }
    if (billingPlanFilter && !matchesPlanFilter(inv.planId, inv.planName, billingPlanFilter)) return false;
    if (billingSearch.trim()) {
      const q = billingSearch.toLowerCase().trim();
      const studentName = (inv.userId?.name || '').toLowerCase();
      const studentEmail = (inv.userId?.email || '').toLowerCase();
      const invoiceNum = (inv.invoiceNumber || '').toLowerCase();
      if (!studentName.includes(q) && !studentEmail.includes(q) && !invoiceNum.includes(q)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 w-full">
      {/* Header Bar */}
      <div className="bg-brand-navy-950 text-white rounded-2xl p-5 sm:p-8 shadow-soft mb-6 sm:mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 sm:gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-brand-gold-500 text-brand-navy-950">
              Admin Portal
            </span>
            <span className="text-xs text-brand-navy-300">• Library Hub Nawalpur</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
            Administrator Console
          </h1>
          <p className="text-xs sm:text-sm text-brand-navy-300 mt-1">
            Signed in as <strong className="text-white">{user?.name || user?.email}</strong> ({user?.role})
          </p>
        </div>

        {/* Actions & Code Widget */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
          {/* Daily Attendance Code Widget */}
          <div className="bg-brand-navy-900 border border-brand-navy-800 rounded-xl p-3 sm:p-3.5 flex items-center justify-between sm:justify-start gap-4 shadow-soft-sm">
            <div>
              <span className="block text-[10px] font-bold text-brand-gold-400 uppercase tracking-wider">
                Today's Daily Code (IST)
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-mono font-bold text-lg sm:text-2xl tracking-widest text-white">
                  {showDailyCode ? dailyCodeData?.code || '••••••' : '••••••'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowDailyCode(!showDailyCode)}
                  className="p-1 rounded text-brand-navy-400 hover:text-white transition-colors"
                  title={showDailyCode ? 'Hide Code' : 'Reveal Code'}
                >
                  {showDailyCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyDailyCode}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-gold-500 hover:bg-brand-gold-400 text-brand-navy-950 font-bold text-xs transition-colors shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Explicit Sign Out Button */}
          <button
            type="button"
            onClick={logout}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 sm:py-3 rounded-xl bg-red-600/90 hover:bg-red-600 text-white font-bold text-xs transition-colors shadow-soft-sm"
            title="Sign Out of Administrator Console"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <div className="bg-white p-4 rounded-xl shadow-soft border border-brand-surface-border">
          <span className="text-[11px] font-bold text-brand-navy-500 uppercase block">Active Members</span>
          <span className="text-xl sm:text-2xl font-bold text-brand-navy-950 mt-1 block">
            {summary?.members?.active ?? '—'}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-soft border border-brand-surface-border">
          <span className="text-[11px] font-bold text-brand-navy-500 uppercase block">Inactive / Former</span>
          <span className="text-xl sm:text-2xl font-bold text-brand-navy-600 mt-1 block">
            {summary?.members?.inactive ?? '—'}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-soft border border-brand-surface-border">
          <span className="text-[11px] font-bold text-brand-navy-500 uppercase block">Present Today</span>
          <span className="text-xl sm:text-2xl font-bold text-blue-700 mt-1 block">
            {summary?.attendanceToday?.present ?? '—'}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-soft border border-brand-surface-border">
          <span className="text-[11px] font-bold text-brand-navy-500 uppercase block">Inside Library Now</span>
          <span className="text-xl sm:text-2xl font-bold text-emerald-600 mt-1 block">
            {summary?.attendanceToday?.currentlyIn ?? '—'}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-soft border border-brand-surface-border">
          <span className="text-[11px] font-bold text-brand-navy-500 uppercase block">Outstanding Dues</span>
          <span className="text-xl sm:text-2xl font-bold text-amber-800 mt-1 block">
            ₹{((summary?.finances?.totalDuesInPaise || 0) / 100).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-soft border border-brand-surface-border">
          <span className="text-[11px] font-bold text-brand-navy-500 uppercase block">Today's Collections</span>
          <span className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1 block">
            ₹{((summary?.finances?.todayCollectionsInPaise || 0) / 100).toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Admin Tab Navigation Bar */}
      <div className="flex items-center gap-1 border-b border-brand-surface-border mb-8 overflow-x-auto bg-white p-2 rounded-xl shadow-soft-sm">
        {[
          { id: 'applications', label: 'New Admissions', icon: UserCheck, count: pendingAppsCount },
          { id: 'memberships', label: 'Students & Members', icon: Users },
          { id: 'attendance', label: 'Live Attendance', icon: Clock },
          { id: 'fees', label: 'Fees & Invoices', icon: CreditCard },
          { id: 'promotions', label: 'Banners & Popup', icon: Megaphone },
          { id: 'send-mail', label: 'Send Announcements', icon: Mail },
          { id: 'email-history', label: 'Campaign Logs', icon: FileText },
          { id: 'audit-logs', label: 'Audit Trail', icon: Lock },
          { id: 'email-logs', label: 'Email Logs', icon: MailCheck },
          { id: 'overview', label: 'Overview & Reports', icon: Shield },
          { id: 'exam-prep', label: 'Question Bank', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-brand-navy-950 text-white shadow-soft-sm'
                  : 'text-brand-navy-600 hover:text-brand-navy-950 hover:bg-brand-surface-muted'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-brand-gold-400 text-brand-navy-950'
                      : 'bg-rose-500 text-white animate-pulse'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: NEW ADMISSION APPLICATIONS */}
      {activeTab === 'applications' && (
        <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-brand-navy-950">New Admission Applications</h2>
                {pendingAppsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                    {pendingAppsCount} Pending Review
                  </span>
                )}
              </div>
              <p className="text-xs text-brand-navy-500">
                Review online self-registered students, inspect Aadhar card documents, assign shifts/plans, and activate dashboard access.
              </p>
            </div>

            <button
              onClick={() => fetchApplications()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingApps ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Search & Status Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-brand-surface-muted/60 border border-brand-surface-border mb-6">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-brand-navy-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={appSearch}
                onChange={(e) => {
                  setAppSearch(e.target.value);
                  fetchApplications(appFilterStatus, e.target.value);
                }}
                placeholder="Search by student name, email, phone, or target exam..."
                className="w-full pl-9 pr-8 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-gold-500 font-medium"
              />
              {appSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setAppSearch('');
                    fetchApplications(appFilterStatus, '');
                  }}
                  className="absolute right-2.5 top-2 text-brand-navy-400 hover:text-brand-navy-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="sm:col-span-4">
              <select
                value={appFilterStatus}
                onChange={(e) => {
                  setAppFilterStatus(e.target.value);
                  fetchApplications(e.target.value, appSearch);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              >
                <option value="PENDING">Pending Review (New Students)</option>
                <option value="ALL">All Applications (Full History)</option>
                <option value="APPROVED">Approved Admissions</option>
                <option value="REJECTED">Rejected Applications</option>
              </select>
            </div>
          </div>

          {loadingApps ? (
            <div className="py-12 text-center text-xs font-semibold text-brand-navy-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-gold-600 mb-2" />
              Loading admission applications...
            </div>
          ) : applications.length === 0 ? (
            <div className="py-12 text-center text-xs text-brand-navy-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="font-bold text-brand-navy-900 text-sm">
                {appFilterStatus === 'PENDING' ? 'No Pending Admission Requests' : 'No Applications Found'}
              </p>
              <p className="text-brand-navy-500 mt-1 max-w-md mx-auto">
                {appFilterStatus === 'PENDING'
                  ? 'All online admissions have been approved and activated into active student memberships. New submissions will appear here automatically.'
                  : 'No registration applications match the current filter criteria.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                    <th className="py-3 px-4">Applicant</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Father & Emergency</th>
                    <th className="py-3 px-4">Exam & Address</th>
                    <th className="py-3 px-4">Aadhar Proof</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-surface-border">
                  {applications.map((app) => (
                    <tr key={app._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {app.photoUrl ? (
                            <button
                              type="button"
                              onClick={() => setLightboxImage({ url: app.photoUrl, title: `${app.name || app.fullName} - Photo` })}
                              className="w-9 h-9 rounded-full overflow-hidden border border-brand-surface-border shrink-0 hover:ring-2 hover:ring-brand-gold-500 transition-all"
                              title="Inspect Photo"
                            >
                              <img src={app.photoUrl} alt="Photo" className="w-full h-full object-cover" />
                            </button>
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-brand-surface-muted border border-brand-surface-border flex items-center justify-center text-brand-navy-400 font-bold shrink-0 text-xs">
                              {(app.name || app.fullName || 'S').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <span className="font-bold text-brand-navy-950 block">{app.name || app.fullName}</span>
                            <span className="font-mono text-[10px] text-brand-navy-400 block">{app.applicationNumber}</span>
                            <span className="text-[10px] text-brand-navy-400 block">
                              {new Date(app.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-[11px] text-brand-navy-700 block font-medium">{app.email}</span>
                        <span className="text-[11px] text-brand-navy-900 font-mono font-semibold block">{app.phone}</span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-brand-navy-900 block font-medium">S/O: {app.fatherName || '—'}</span>
                        <span className="text-[10px] text-brand-navy-500 font-mono block">Emg: {app.emergencyContact || '—'}</span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-semibold text-brand-gold-800 block">{app.targetExam || 'General'}</span>
                        <span className="text-[10px] text-brand-navy-500 block max-w-xs truncate" title={app.address}>
                          {app.address || '—'}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          {app.aadharFrontUrl ? (
                            <button
                              type="button"
                              onClick={() => setLightboxImage({ url: app.aadharFrontUrl, title: `${app.name || app.fullName} - Aadhar Front` })}
                              className="w-10 h-7 rounded border border-brand-surface-border overflow-hidden bg-brand-surface-muted hover:border-brand-gold-500 transition-colors shrink-0"
                              title="View Aadhar Front"
                            >
                              <img src={app.aadharFrontUrl} alt="Front" className="w-full h-full object-cover" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-brand-navy-400">No front</span>
                          )}

                          {app.aadharBackUrl ? (
                            <button
                              type="button"
                              onClick={() => setLightboxImage({ url: app.aadharBackUrl, title: `${app.name || app.fullName} - Aadhar Back` })}
                              className="w-10 h-7 rounded border border-brand-surface-border overflow-hidden bg-brand-surface-muted hover:border-brand-gold-500 transition-colors shrink-0"
                              title="View Aadhar Back"
                            >
                              <img src={app.aadharBackUrl} alt="Back" className="w-full h-full object-cover" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-brand-navy-400">No back</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            app.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : app.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200 animate-pulse'
                          }`}
                        >
                          {app.status === 'PENDING' ? 'Pending' : app.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        {app.status === 'PENDING' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenReview(app)}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-brand-navy-950 text-white hover:bg-brand-navy-900 transition-colors shadow-soft-sm"
                            >
                              <span>Review</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedApp(app);
                                setRejectReason('');
                                setShowRejectModal(true);
                              }}
                              className="p-1.5 text-xs font-bold rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors"
                              title="Reject Application"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenReview(app)}
                            className="px-2.5 py-1 text-[11px] font-bold rounded-lg text-brand-navy-700 hover:bg-brand-surface-muted border border-brand-surface-border transition-colors"
                          >
                            View Details
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STUDENTS & MEMBERSHIPS */}
      {activeTab === 'memberships' && (
        <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-bold text-brand-navy-950">Student Membership Management</h2>
              <p className="text-xs text-brand-navy-500">
                Manage active and former members. Search, filter by shift or status, and enroll new students.
              </p>
            </div>

            <button
              onClick={() => setShowCreateMemberModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-brand-navy-950 hover:bg-brand-navy-900 text-white transition-colors shrink-0 shadow-soft-sm"
            >
              <Plus className="w-4 h-4 text-brand-gold-400" />
              <span>Enroll Member</span>
            </button>
          </div>

          {/* Interactive Filter & Search Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-brand-surface-muted/60 border border-brand-surface-border mb-6">
            <div className="sm:col-span-4 relative">
              <Search className="w-4 h-4 text-brand-navy-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search by student name, email, or phone..."
                className="w-full pl-9 pr-8 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-gold-500 font-medium"
              />
              {memberSearch && (
                <button
                  type="button"
                  onClick={() => setMemberSearch('')}
                  className="absolute right-2.5 top-2 text-brand-navy-400 hover:text-brand-navy-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="sm:col-span-2">
              <select
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              >
                <option value="">All Statuses</option>
                <option value="active">Active Members Only</option>
                <option value="inactive">Inactive / Former</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <select
                value={memberPlanFilter}
                onChange={(e) => setMemberPlanFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              >
                <option value="">All Shifts & Plans</option>
                <option value="day">Day Shift (7 AM - 8 PM)</option>
                <option value="night">Night Shift (8 PM - 8 AM)</option>
                <option value="24">24 Hours (Round the Clock)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                value={memberFeeStatusFilter}
                onChange={(e) => setMemberFeeStatusFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              >
                <option value="">All Fee Statuses</option>
                <option value="dues">⚠️ With Outstanding Dues</option>
                <option value="advance">🟣 Advance Paid</option>
                <option value="paid">✓ Current Cycle Settled</option>
              </select>
            </div>

            <div className="sm:col-span-1 flex items-center justify-end">
              {(memberSearch || memberFilter || memberPlanFilter || memberFeeStatusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setMemberSearch('');
                    setMemberFilter('');
                    setMemberPlanFilter('');
                    setMemberFeeStatusFilter('');
                  }}
                  className="px-2 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors"
                  title="Reset Filters"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {loadingMembers ? (
            <div className="py-12 text-center text-xs font-semibold text-brand-navy-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-gold-600 mb-2" />
              Loading memberships...
            </div>
          ) : memberships.length === 0 ? (
            <div className="py-12 text-center text-xs text-brand-navy-500">
              No membership records enrolled yet.
            </div>
          ) : filteredMemberships.length === 0 ? (
            <div className="py-12 text-center text-xs text-brand-navy-500 font-semibold">
              No students match your search and filter criteria.
              <button
                type="button"
                onClick={() => {
                  setMemberSearch('');
                  setMemberFilter('');
                  setMemberPlanFilter('');
                  setMemberFeeStatusFilter('');
                }}
                className="block mx-auto mt-2 text-brand-gold-600 hover:underline font-bold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Plan / Shift</th>
                    <th className="py-3 px-4">Joining Date</th>
                    <th className="py-3 px-4">Monthly Fee</th>
                    <th className="py-3 px-4">Fee & Advance Status</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-surface-border">
                  {filteredMemberships.map((m) => (
                      <tr key={m._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            {m.userId?.picture ? (
                              <button
                                type="button"
                                onClick={() => setLightboxImage({ url: m.userId.picture, title: `${m.userId?.name} - Photo` })}
                                className="w-9 h-9 rounded-full overflow-hidden border border-brand-surface-border shrink-0 hover:ring-2 hover:ring-brand-gold-500 transition-all shadow-soft-sm"
                                title="Inspect Student Photo"
                              >
                                <img src={m.userId.picture} alt="Avatar" className="w-full h-full object-cover" />
                              </button>
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-brand-surface-muted border border-brand-surface-border flex items-center justify-center text-brand-navy-400 font-bold shrink-0 text-xs">
                                {(m.userId?.name || 'S').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <span className="font-bold text-brand-navy-950 block">{m.userId?.name || 'Unknown'}</span>
                              <span className="text-[11px] text-brand-navy-500 block">{m.userId?.email}</span>
                              {m.userId?.phone && <span className="text-[10px] text-brand-navy-400 block font-mono">{m.userId.phone}</span>}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-brand-navy-900 block">{m.planName}</span>
                          <span className="text-[10px] text-brand-navy-500">{m.shiftTimings}</span>
                        </td>
                        <td className="py-3 px-4 text-brand-navy-700">
                          {new Date(m.joiningDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="py-3 px-4 font-bold text-brand-navy-950">
                          ₹{(m.monthlyFeeInPaise / 100).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          {m.billingSummary?.isAdvancePaid ? (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200 shadow-soft-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse" />
                                ✓ Advance Paid
                              </span>
                              {m.billingSummary.paidUntil && (
                                <span className="text-[10px] text-purple-700 block font-semibold mt-0.5">
                                  Covered till {new Date(m.billingSummary.paidUntil).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                                </span>
                              )}
                            </div>
                          ) : m.billingSummary?.totalDuePaise > 0 ? (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                Due: ₹{(m.billingSummary.totalDuePaise / 100).toLocaleString('en-IN')}
                              </span>
                              <span className="text-[10px] text-rose-600 block mt-0.5">
                                {m.billingSummary.unpaidCount} unpaid cycle(s)
                              </span>
                            </div>
                          ) : m.billingSummary?.paidUntil ? (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                ✓ Current Cycle Paid
                              </span>
                              <span className="text-[10px] text-emerald-700 block mt-0.5">
                                Till {new Date(m.billingSummary.paidUntil).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-brand-navy-400 italic">No invoices yet</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            m.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {m.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Eye button: View Student Full Profile & Identity Documents */}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudentProfile(m);
                                setShowStudentProfileModal(true);
                              }}
                              className="px-2 py-1 rounded text-[11px] font-bold bg-brand-surface-muted hover:bg-brand-gold-50 text-brand-navy-800 hover:text-brand-navy-950 border border-brand-surface-border hover:border-brand-gold-400 transition-colors flex items-center gap-1"
                              title="View Student Full Profile, Father Name, Mobile & Aadhar"
                            >
                              <Eye className="w-3.5 h-3.5 text-brand-gold-600" />
                              <span className="hidden md:inline">Profile</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(m)}
                              className="px-2.5 py-1 rounded text-[11px] font-bold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors"
                              title="Update shift timings or monthly fee"
                            >
                              Edit
                            </button>

                            {m.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedMembership(m);
                                  setShowDeactivateModal(true);
                                }}
                                className="px-2.5 py-1 rounded text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition-colors"
                              >
                                Deactivate
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={reactivatingId === m._id}
                                onClick={() => handleReactivate(m._id, m.userId?.name)}
                                className="px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-soft-sm disabled:opacity-60 flex items-center gap-1"
                                title="1-click reactivate membership"
                              >
                                {reactivatingId === m._id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3" />
                                )}
                                <span>Activate</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-brand-navy-950">Today's Live Attendance Monitor</h2>
              <p className="text-xs text-brand-navy-500">
                Real-time tracking of students checked in with today's 6-character daily code.
              </p>
            </div>
            <button
              onClick={() => fetchLiveAttendance()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors w-fit"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {/* Interactive Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-brand-surface-muted/60 border border-brand-surface-border mb-4">
            <div className="sm:col-span-5 relative">
              <Search className="w-4 h-4 text-brand-navy-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={attendanceSearch}
                onChange={(e) => setAttendanceSearch(e.target.value)}
                placeholder="Search student by name or email..."
                className="w-full pl-9 pr-8 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-gold-500 font-medium"
              />
              {attendanceSearch && (
                <button
                  type="button"
                  onClick={() => setAttendanceSearch('')}
                  className="absolute right-2.5 top-2 text-brand-navy-400 hover:text-brand-navy-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="sm:col-span-3">
              <select
                value={attendanceShiftFilter}
                onChange={(e) => setAttendanceShiftFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              >
                <option value="">All Shifts & Plans</option>
                <option value="day">Day Shift (7 AM - 8 PM)</option>
                <option value="night">Night Shift (8 PM - 8 AM)</option>
                <option value="24">24 Hours (Round the Clock)</option>
              </select>
            </div>

            <div className="sm:col-span-3 flex items-center gap-1.5">
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => {
                  setAttendanceDate(e.target.value);
                  fetchLiveAttendance(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              />
              {attendanceDate !== new Date().toISOString().split('T')[0] && (
                <button
                  type="button"
                  onClick={() => {
                    const today = new Date().toISOString().split('T')[0];
                    setAttendanceDate(today);
                    fetchLiveAttendance(today);
                  }}
                  className="px-2 py-1.5 rounded-lg text-xs font-semibold text-brand-gold-700 bg-brand-gold-50 border border-brand-gold-200 hover:bg-brand-gold-100 whitespace-nowrap"
                  title="Reset to today"
                >
                  Today
                </button>
              )}
            </div>

            <div className="sm:col-span-1 flex items-center justify-end">
              {(attendanceSearch || attendanceShiftFilter || attendanceFilter !== 'all' || attendanceDate !== new Date().toISOString().split('T')[0]) && (
                <button
                  type="button"
                  onClick={() => {
                    setAttendanceSearch('');
                    setAttendanceShiftFilter('');
                    setAttendanceFilter('all');
                    const today = new Date().toISOString().split('T')[0];
                    if (attendanceDate !== today) {
                      setAttendanceDate(today);
                      fetchLiveAttendance(today);
                    }
                  }}
                  className="px-2 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors"
                  title="Reset Filters"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Quick Filter Badges */}
          <div className="flex items-center gap-2 border-b border-brand-surface-border pb-3 mb-5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setAttendanceFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                attendanceFilter === 'all'
                  ? 'bg-brand-navy-950 text-white'
                  : 'text-brand-navy-600 hover:bg-brand-surface-muted'
              }`}
            >
              All Students ({liveAttendance?.allRecords?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setAttendanceFilter('present')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                attendanceFilter === 'present'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
              }`}
            >
              ✓ Present Today ({liveAttendance?.totalMarkedToday || 0})
            </button>
            <button
              type="button"
              onClick={() => setAttendanceFilter('inside')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                attendanceFilter === 'inside'
                  ? 'bg-blue-600 text-white'
                  : 'text-blue-800 bg-blue-50 hover:bg-blue-100'
              }`}
            >
              Inside Library Now ({liveAttendance?.currentlyPresentCount || 0})
            </button>
            <button
              type="button"
              onClick={() => setAttendanceFilter('absent')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                attendanceFilter === 'absent'
                  ? 'bg-rose-600 text-white'
                  : 'text-rose-800 bg-rose-50 hover:bg-rose-100'
              }`}
            >
              Absent / Not Marked ({liveAttendance?.absentCount || 0})
            </button>
          </div>

          {loadingAttendance ? (
            <div className="py-12 text-center text-xs font-semibold text-brand-navy-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-gold-600 mb-2" />
              Loading attendance records...
            </div>
          ) : !liveAttendance?.allRecords?.length ? (
            <div className="py-12 text-center text-xs text-brand-navy-500">
              No students or attendance records found for this date.
            </div>
          ) : filteredAttendanceRecords.length === 0 ? (
            <div className="py-12 text-center text-xs text-brand-navy-500 font-semibold">
              No students match your search and filter criteria.
              <button
                type="button"
                onClick={() => {
                  setAttendanceSearch('');
                  setAttendanceShiftFilter('');
                  setAttendanceFilter('all');
                }}
                className="block mx-auto mt-2 text-brand-gold-600 hover:underline font-bold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Plan / Shift</th>
                    <th className="py-3 px-4">Check IN</th>
                    <th className="py-3 px-4">Check OUT</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-surface-border">
                  {filteredAttendanceRecords.map((att) => (
                    <tr key={att._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-bold text-brand-navy-950 block">
                          {att.userId?.name || 'Unknown Student'}
                        </span>
                        <span className="text-[11px] text-brand-navy-500">{att.userId?.email}</span>
                      </td>
                      <td className="py-3 px-4 text-brand-navy-700">
                        {att.planName || 'Full Day Pass'}
                      </td>
                      <td className="py-3 px-4 font-mono text-brand-navy-800">
                        {att.inTime
                          ? new Date(att.inTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-brand-navy-800">
                        {att.outTime
                          ? new Date(att.outTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                          : '—'}
                      </td>
                      <td className="py-3 px-4">
                        {att.inTime && !att.outTime ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                            PRESENT (Inside Now)
                          </span>
                        ) : att.outTime ? (
                          att.autoCheckedOut ? (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300"
                              title="Automatically checked out at 11:59 PM IST"
                            >
                              ✓ AUTO CHECK-OUT (11:59 PM)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 border border-teal-300">
                              ✓ PRESENT (Completed)
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            ✗ ABSENT / NOT MARKED
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FEES & RECORD PAYMENT */}
      {activeTab === 'fees' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
            {/* Top Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-lg font-bold text-brand-navy-950">Fees & Collection History</h2>
                <p className="text-xs text-brand-navy-500">
                  Track student fee collections, payment receipts, outstanding balances, and monthly invoices.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchBilling}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors"
                  title="Refresh records"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-soft-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Record Manual Payment</span>
                </button>
              </div>
            </div>

            {/* Sub-tab Navigation */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-surface-border pb-3 mb-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBillingSubTab('payments')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    billingSubTab === 'payments'
                      ? 'bg-brand-navy-950 text-white shadow-soft-sm'
                      : 'text-brand-navy-600 hover:bg-brand-surface-muted hover:text-brand-navy-950'
                  }`}
                >
                  Collection Receipts ({paymentsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBillingSubTab('dues')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    billingSubTab === 'dues'
                      ? 'bg-brand-navy-950 text-white shadow-soft-sm'
                      : 'text-brand-navy-600 hover:bg-brand-surface-muted hover:text-brand-navy-950'
                  }`}
                >
                  Pending Dues ({duesList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBillingSubTab('invoices')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    billingSubTab === 'invoices'
                      ? 'bg-brand-navy-950 text-white shadow-soft-sm'
                      : 'text-brand-navy-600 hover:bg-brand-surface-muted hover:text-brand-navy-950'
                  }`}
                >
                  All Monthly Invoices ({invoices.length})
                </button>
              </div>

              {billingSubTab === 'dues' && duesList.length > 0 && (
                <button
                  type="button"
                  disabled={broadcastingReminders}
                  onClick={() => handleBroadcastFeeReminders(duesList.length)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-brand-navy-900 hover:bg-brand-navy-800 transition-colors disabled:opacity-50 shadow-soft-sm self-start sm:self-auto"
                  title="Send Fee Reminder Email to all active students with pending dues"
                >
                  {broadcastingReminders ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-gold-400" />
                      <span>Sending Broadcast Reminders...</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5 text-brand-gold-400" />
                      <span>Remind All Students ({duesList.length})</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Interactive Filter & Search Bar for Fees */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-brand-surface-muted/60 border border-brand-surface-border mb-6">
              <div className={`${billingSubTab === 'dues' ? 'sm:col-span-5' : 'sm:col-span-4'} relative`}>
                <Search className="w-4 h-4 text-brand-navy-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={billingSearch}
                  onChange={(e) => setBillingSearch(e.target.value)}
                  placeholder={
                    billingSubTab === 'payments'
                      ? 'Search student name, email, receipt #, invoice #...'
                      : billingSubTab === 'dues'
                      ? 'Search active student name, email, or plan...'
                      : 'Search student name, email, or invoice #...'
                  }
                  className="w-full pl-9 pr-8 py-1.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-gold-500 font-medium"
                />
                {billingSearch && (
                  <button
                    type="button"
                    onClick={() => setBillingSearch('')}
                    className="absolute right-2.5 top-2 text-brand-navy-400 hover:text-brand-navy-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {billingSubTab === 'payments' && (
                <div className="sm:col-span-3">
                  <select
                    value={billingMethodFilter}
                    onChange={(e) => setBillingMethodFilter(e.target.value)}
                    className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  >
                    <option value="">All Payment Modes</option>
                    <option value="CASH">Cash Payments</option>
                    <option value="UPI">UPI Payments</option>
                    <option value="BANK_TRANSFER">Bank Transfers</option>
                  </select>
                </div>
              )}

              {billingSubTab === 'invoices' && (
                <div className="sm:col-span-3">
                  <select
                    value={billingInvoiceStatusFilter}
                    onChange={(e) => setBillingInvoiceStatusFilter(e.target.value)}
                    className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  >
                    <option value="">All Invoices (Paid & Unpaid)</option>
                    <option value="advance">🟣 Advance Invoices Only</option>
                    <option value="paid">Fully Settled (Paid)</option>
                    <option value="partially_paid">Partially Paid</option>
                    <option value="unpaid">Completely Unpaid</option>
                  </select>
                </div>
              )}

              <div className={`${billingSubTab === 'dues' ? 'sm:col-span-5' : 'sm:col-span-3'}`}>
                <select
                  value={billingPlanFilter}
                  onChange={(e) => setBillingPlanFilter(e.target.value)}
                  className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-brand-surface-border bg-white text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                >
                  <option value="">All Shifts & Plans</option>
                  <option value="day">Day Shift (7 AM - 8 PM)</option>
                  <option value="night">Night Shift (8 PM - 8 AM)</option>
                  <option value="24">24 Hours (Round the Clock)</option>
                </select>
              </div>

              <div className="sm:col-span-2 flex items-center justify-end">
                {(billingSearch || billingMethodFilter || billingInvoiceStatusFilter || billingPlanFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBillingSearch('');
                      setBillingMethodFilter('');
                      setBillingInvoiceStatusFilter('');
                      setBillingPlanFilter('');
                    }}
                    className="w-full py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 rounded-lg transition-colors border border-rose-200 text-center"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {loadingBilling ? (
              <div className="py-12 text-center text-xs font-semibold text-brand-navy-500">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-gold-600 mb-2" />
                Loading billing and payment records...
              </div>
            ) : billingSubTab === 'payments' ? (
              /* SUBTAB 1: PAYMENT COLLECTION HISTORY */
              paymentsList.length === 0 ? (
                <div className="py-12 text-center text-xs text-brand-navy-500 font-semibold">
                  No payment receipts recorded yet. Click "Record Manual Payment" or enroll members with initial fee.
                </div>
              ) : filteredPayments.length === 0 ? (
                <div className="py-12 text-center text-xs text-brand-navy-500 font-semibold">
                  No payment receipts match your search and filter criteria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                        <th className="py-3 px-4">Receipt #</th>
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Amount Paid</th>
                        <th className="py-3 px-4">Payment Method</th>
                        <th className="py-3 px-4">Invoice Ref</th>
                        <th className="py-3 px-4">Date & Time (IST)</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-surface-border">
                      {filteredPayments.map((p) => (
                        <tr key={p._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-brand-gold-700">
                            {p.paymentNumber}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-brand-navy-950">{p.userId?.name || 'Student'}</div>
                            <div className="text-[11px] text-brand-navy-500">{p.userId?.email}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                              ₹{(p.amountInPaise / 100).toLocaleString('en-IN')}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-brand-navy-800 uppercase text-[11px] px-2 py-0.5 rounded bg-brand-surface-muted border border-brand-surface-border">
                              {p.method}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-brand-navy-600">
                            <div>{p.invoiceId?.invoiceNumber || '—'}</div>
                            {p.notes && (
                              <div className="text-[10px] text-brand-navy-500 font-sans italic max-w-xs truncate" title={p.notes}>
                                {p.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-brand-navy-600 font-mono text-[11px]">
                            {new Date(p.paidAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-col gap-1">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase w-fit ${
                                  p.isReversed
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {p.isReversed ? 'Reversed' : 'Settled'}
                              </span>
                              {p.notes && p.notes.toLowerCase().includes('advance') && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-100 text-purple-900 border border-purple-200 w-fit">
                                  Advance Allocation
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : billingSubTab === 'dues' ? (
              /* SUBTAB 2: PENDING DUES (ONLY ACTIVE MEMBERS) */
              duesList.length === 0 ? (
                <div className="py-12 text-center text-xs text-emerald-700 font-semibold flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  All active student balances are completely settled! No outstanding dues.
                </div>
              ) : filteredDues.length === 0 ? (
                <div className="py-12 text-center text-xs text-brand-navy-500 font-semibold">
                  No active members with pending dues match your search criteria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                        <th className="py-3 px-4">Active Student</th>
                        <th className="py-3 px-4">Contact</th>
                        <th className="py-3 px-4">Membership Plan</th>
                        <th className="py-3 px-4">Unpaid Invoices</th>
                        <th className="py-3 px-4">Total Due</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-surface-border">
                      {filteredDues.map((due) => (
                        <tr key={due._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-bold text-brand-navy-950 block">{due.user?.name}</span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 uppercase">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active Member
                            </span>
                          </td>
                          <td className="py-3 px-4 text-brand-navy-600">{due.user?.email}</td>
                          <td className="py-3 px-4 text-brand-navy-800">{due.membershipPlan || '—'}</td>
                          <td className="py-3 px-4 text-brand-navy-700 font-semibold">{due.unpaidInvoiceCount}</td>
                          <td className="py-3 px-4 font-bold text-amber-800">
                            ₹{(due.totalDuePaise / 100).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={remindingUserId === (due.user?._id || due._id)}
                                onClick={() =>
                                  handleSendFeeReminder(
                                    due.user?._id || due._id,
                                    due.user?.name,
                                    due.totalDuePaise / 100
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-brand-navy-800 bg-brand-surface-muted hover:bg-brand-surface-border transition-colors disabled:opacity-50"
                                title="Send 1-Click Fee Reminder Email to this student"
                              >
                                {remindingUserId === (due.user?._id || due._id) ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin text-brand-navy-600" />
                                    <span>Sending...</span>
                                  </>
                                ) : (
                                  <>
                                    <Mail className="w-3 h-3 text-brand-gold-600" />
                                    <span>Remind</span>
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  const matchingInv = invoices.find(
                                    (inv) => String(inv.userId?._id || inv.userId) === String(due._id) && inv.balanceInPaise > 0
                                  );
                                  if (matchingInv) {
                                    setPaymentForm({
                                      invoiceId: matchingInv._id,
                                      amountRupees: matchingInv.balanceInPaise / 100,
                                      method: 'CASH',
                                      referenceNumber: '',
                                      notes: '',
                                    });
                                  }
                                  setShowPaymentModal(true);
                                }}
                                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-brand-gold-100 text-brand-gold-900 hover:bg-brand-gold-200 transition-colors"
                              >
                                Collect Fee
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              /* SUBTAB 3: ALL INVOICES */
              invoices.length === 0 ? (
                <div className="py-12 text-center text-xs text-brand-navy-500 font-semibold">
                  No billing invoices generated yet.
                </div>
              ) : filteredInvoices.length === 0 ? (
                <div className="py-12 text-center text-xs text-brand-navy-500 font-semibold">
                  No invoices match your search and filter criteria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                        <th className="py-3 px-4">Invoice #</th>
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Cycle Period</th>
                        <th className="py-3 px-4">Fee Amount</th>
                        <th className="py-3 px-4">Paid</th>
                        <th className="py-3 px-4">Balance</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-surface-border">
                      {filteredInvoices.map((inv) => (
                        <tr key={inv._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-brand-navy-950">{inv.invoiceNumber}</td>
                          <td className="py-3 px-4 font-medium text-brand-navy-800">
                            {inv.userId?.name || 'Student'}
                          </td>
                          <td className="py-3 px-4 text-brand-navy-600 font-mono text-[11px]">
                            <div>
                              {new Date(inv.billingPeriodStart).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                              {' - '}
                              {new Date(inv.billingPeriodEnd).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </div>
                            {((inv.notes && inv.notes.toLowerCase().includes('advance')) || new Date(inv.billingPeriodStart) > new Date()) && (
                              <span className="text-[10px] text-purple-700 font-bold block mt-0.5">
                                🟣 Advance Month Cycle
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold text-brand-navy-900">
                            ₹{(inv.feeAmountInPaise / 100).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-emerald-700 font-bold">
                            ₹{(inv.amountPaidInPaise / 100).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-bold text-brand-navy-950">
                            ₹{(inv.balanceInPaise / 100).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            {((inv.notes && inv.notes.toLowerCase().includes('advance')) || new Date(inv.billingPeriodStart) > new Date()) && inv.status === 'paid' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse" />
                                ADVANCE PAID
                              </span>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  inv.status === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : inv.status === 'partially_paid'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {inv.status}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* TAB 5: SEND MAIL CAMPAIGNS */}
      {activeTab === 'send-mail' && (
        <div className="max-w-3xl bg-white rounded-2xl p-6 sm:p-8 shadow-soft border border-brand-surface-border">
          <h2 className="text-lg font-bold text-brand-navy-950 mb-1">
            Send Broadcast Announcement
          </h2>
          <p className="text-xs text-brand-navy-500 mb-6">
            Compose announcements for current and former students. Supports template variables like{' '}
            <code className="text-brand-gold-700 font-mono">{'{{name}}'}</code> and{' '}
            <code className="text-brand-gold-700 font-mono">{'{{membership_status}}'}</code>.
          </p>

          {campaignStatusMsg && (
            <div className="p-3 mb-4 rounded-xl bg-brand-surface-muted border border-brand-surface-border text-xs font-semibold text-brand-navy-900">
              {campaignStatusMsg}
            </div>
          )}

          <form onSubmit={handleSendCampaign} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                Target Audience
              </label>
              <div className="flex items-center gap-3">
                <select
                  value={mailForm.targetAudience}
                  onChange={(e) => {
                    setMailForm({ ...mailForm, targetAudience: e.target.value });
                    setAudienceCount(null);
                  }}
                  className="px-3.5 py-2 text-xs rounded-xl border border-brand-surface-border bg-white text-brand-navy-950 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                >
                  <option value="ALL">All Students (Active + Inactive / Former)</option>
                  <option value="ACTIVE">Active Members Only</option>
                  <option value="INACTIVE">Inactive / Former Students Only</option>
                </select>

                <button
                  type="button"
                  onClick={handleEstimateAudience}
                  className="px-3 py-2 text-xs font-semibold rounded-xl bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors"
                >
                  Estimate Count
                </button>

                {audienceCount !== null && (
                  <span className="text-xs font-bold text-brand-navy-950">
                    {audienceCount} recipient(s) selected
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={mailForm.subject}
                onChange={(e) => setMailForm({ ...mailForm, subject: e.target.value })}
                placeholder="Important Announcement from Library Hub Nawalpur"
                className="w-full px-4 py-2.5 rounded-xl border border-brand-surface-border text-sm text-brand-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                HTML Content / Message
              </label>
              <textarea
                rows={6}
                required
                value={mailForm.htmlContent}
                onChange={(e) => setMailForm({ ...mailForm, htmlContent: e.target.value })}
                placeholder="Dear {{name}}, this is to notify you that..."
                className="w-full px-4 py-2.5 rounded-xl border border-brand-surface-border text-sm font-sans text-brand-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
              />
            </div>

            <button
              type="submit"
              disabled={sendingMail}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-brand-navy-950 hover:bg-brand-navy-900 text-white transition-all shadow-soft active:scale-[0.98] disabled:opacity-50"
            >
              {sendingMail ? <Loader2 className="w-4 h-4 animate-spin text-brand-gold-400" /> : <Send className="w-4 h-4 text-brand-gold-400" />}
              <span>Dispatch Campaign</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 6: EMAIL HISTORY */}
      {activeTab === 'email-history' && (
        <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
          <h2 className="text-lg font-bold text-brand-navy-950 mb-4">Broadcast Email Campaign Logs</h2>
          {loadingCampaigns ? (
            <div className="py-12 text-center text-xs font-semibold text-brand-navy-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-gold-600 mb-2" />
              Loading campaign logs...
            </div>
          ) : campaigns.length === 0 ? (
            <div className="py-12 text-center text-xs text-brand-navy-500">
              No broadcast campaigns sent yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Audience</th>
                    <th className="py-3 px-4">Sent At</th>
                    <th className="py-3 px-4">Recipients</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-surface-border">
                  {campaigns.map((c) => (
                    <tr key={c._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                      <td className="py-3 px-4 font-bold text-brand-navy-950">{c.subject}</td>
                      <td className="py-3 px-4 font-semibold text-brand-navy-800">{c.targetAudience}</td>
                      <td className="py-3 px-4 text-brand-navy-600">
                        {c.sentAt ? new Date(c.sentAt).toLocaleString('en-IN') : 'Pending'}
                      </td>
                      <td className="py-3 px-4 font-medium text-brand-navy-700">
                        {c.stats?.sent ?? c.recipientCount} sent
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          c.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: EXAM PREPARATION / QUESTION BANK */}
      {activeTab === 'exam-prep' && <AdminExamPrepModule />}

      {/* TAB 7: AUDIT LOGS */}
      {activeTab === 'audit-logs' && (
        <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
          <h2 className="text-lg font-bold text-brand-navy-950 mb-4">Append-Only System Audit Trail</h2>
          {loadingAudit ? (
            <div className="py-12 text-center text-xs font-semibold text-brand-navy-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-gold-600 mb-2" />
              Loading audit trail...
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="py-12 text-center text-xs text-brand-navy-500">
              No audit records logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                    <th className="py-3 px-4">Timestamp (IST)</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target Entity</th>
                    <th className="py-3 px-4">Reason / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-surface-border">
                  {auditLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                      <td className="py-3 px-4 text-brand-navy-600 font-mono">
                        {new Date(log.timestamp || log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-bold text-brand-navy-950">{log.actor?.email || log.actorEmail || 'Admin'}</td>
                      <td className="py-3 px-4 font-mono font-bold text-brand-gold-700">{log.action}</td>
                      <td className="py-3 px-4 text-brand-navy-800">{log.targetEntity || log.entityType}</td>
                      <td className="py-3 px-4 text-brand-navy-700">{log.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: SYSTEM EMAIL DELIVERY LOGS */}
      {activeTab === 'email-logs' && (
        <div className="space-y-6">
          {/* Header & Metrics */}
          <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                    <MailCheck className="w-4 h-4" />
                  </div>
                  <h2 className="text-lg font-bold text-brand-navy-950">
                    System Email Delivery Logs (ईमेल डिलीवरी रिकॉर्ड)
                  </h2>
                </div>
                <p className="text-xs text-brand-navy-600 mt-1">
                  Track every email dispatched by Library Hub: admission approvals, registration confirmations, attendance check-in/out, payment receipts, fee reminders, and announcements.
                </p>
              </div>

              <button
                type="button"
                onClick={() => fetchEmailLogs(emailLogPage)}
                disabled={loadingEmailLogs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors self-start md:self-auto shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingEmailLogs ? 'animate-spin' : ''}`} />
                <span>Refresh Logs</span>
              </button>
            </div>

            {/* Email Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-brand-surface-border">
              <div className="bg-brand-surface-muted/60 p-3.5 rounded-xl border border-brand-surface-border">
                <span className="text-[10px] font-bold text-brand-navy-500 uppercase block">Total Dispatched</span>
                <span className="text-xl font-bold text-brand-navy-950 mt-0.5 block">{emailLogStats.total}</span>
              </div>
              <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
                <span className="text-[10px] font-bold text-emerald-800 uppercase block">Delivered / Sent</span>
                <span className="text-xl font-bold text-emerald-700 mt-0.5 block">{emailLogStats.sent}</span>
              </div>
              <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200">
                <span className="text-[10px] font-bold text-rose-800 uppercase block">Failed / Bounced</span>
                <span className="text-xl font-bold text-rose-700 mt-0.5 block">{emailLogStats.failed}</span>
              </div>
              <div className="bg-brand-gold-50/70 p-3.5 rounded-xl border border-brand-gold-200">
                <span className="text-[10px] font-bold text-brand-gold-900 uppercase block">Sent Today</span>
                <span className="text-xl font-bold text-brand-gold-800 mt-0.5 block">{emailLogStats.today}</span>
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white rounded-2xl p-4 shadow-soft border border-brand-surface-border">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
              {/* Search Bar */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-brand-navy-400" />
                <input
                  type="text"
                  placeholder="Search by student name, email, or subject..."
                  value={emailLogSearch}
                  onChange={(e) => setEmailLogSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') fetchEmailLogs(1);
                  }}
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-brand-surface-border text-brand-navy-950 placeholder-brand-navy-400 focus:outline-none focus:ring-2 focus:ring-brand-gold-500 bg-white"
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <select
                  value={emailLogStatusFilter}
                  onChange={(e) => {
                    setEmailLogStatusFilter(e.target.value);
                    setTimeout(() => fetchEmailLogs(1), 0);
                  }}
                  className="px-3 py-2 text-xs rounded-xl border border-brand-surface-border text-brand-navy-800 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500 bg-white"
                >
                  <option value="ALL">All Statuses (सभी स्थिति)</option>
                  <option value="SENT">✓ Sent / Delivered (सफल)</option>
                  <option value="FAILED">⚠️ Failed / Error (विफल)</option>
                </select>

                {/* Email Type Filter */}
                <select
                  value={emailLogTypeFilter}
                  onChange={(e) => {
                    setEmailLogTypeFilter(e.target.value);
                    setTimeout(() => fetchEmailLogs(1), 0);
                  }}
                  className="px-3 py-2 text-xs rounded-xl border border-brand-surface-border text-brand-navy-800 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500 bg-white"
                >
                  <option value="ALL">All Email Types (सभी प्रकार)</option>
                  <option value="ADMISSION_APPROVED">🎉 Admission Approved</option>
                  <option value="REGISTRATION_RECEIVED">📝 Registration Received</option>
                  <option value="ATTENDANCE_IN">🟢 Attendance Check-In</option>
                  <option value="ATTENDANCE_OUT">🔵 Attendance Check-Out</option>
                  <option value="PAYMENT_RECEIPT">🧾 Payment Receipt</option>
                  <option value="FEE_REMINDER">⏰ Fee Due Reminder</option>
                  <option value="ANNOUNCEMENT">📢 Broadcast Announcement</option>
                  <option value="ADMISSION_REJECTED">❌ Application Rejected</option>
                </select>

                <button
                  type="button"
                  onClick={() => fetchEmailLogs(1)}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-brand-navy-950 text-white hover:bg-brand-navy-900 transition-colors shrink-0"
                >
                  Search
                </button>
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border">
            {loadingEmailLogs ? (
              <div className="py-16 text-center text-xs font-semibold text-brand-navy-500">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-gold-600 mb-2" />
                Loading email delivery records...
              </div>
            ) : emailLogs.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-12 h-12 rounded-full bg-brand-surface-muted flex items-center justify-center mx-auto text-brand-navy-400 mb-3">
                  <Mail className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-brand-navy-950">No Email Delivery Records Found</h3>
                <p className="text-xs text-brand-navy-500 mt-1 max-w-sm mx-auto">
                  {emailLogSearch || emailLogStatusFilter !== 'ALL' || emailLogTypeFilter !== 'ALL'
                    ? 'No email records match your active search or filters.'
                    : 'System emails dispatched for registrations, admissions, attendance, payments, and reminders will appear here.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase font-bold tracking-wider">
                      <th className="py-3 px-4">Recipient</th>
                      <th className="py-3 px-4">Email Subject & Purpose</th>
                      <th className="py-3 px-4">Date & Time (IST)</th>
                      <th className="py-3 px-4">Delivery Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-surface-border">
                    {emailLogs.map((log) => {
                      const typeConfig = {
                        ADMISSION_APPROVED: { label: 'Admission Approved', bg: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
                        REGISTRATION_RECEIVED: { label: 'Application Received', bg: 'bg-amber-100 text-amber-800 border-amber-200' },
                        ATTENDANCE_IN: { label: 'Check IN', bg: 'bg-teal-100 text-teal-800 border-teal-200' },
                        ATTENDANCE_OUT: { label: 'Check OUT', bg: 'bg-blue-100 text-blue-800 border-blue-200' },
                        PAYMENT_RECEIPT: { label: 'Payment Receipt', bg: 'bg-green-100 text-green-800 border-green-200' },
                        FEE_REMINDER: { label: 'Fee Reminder', bg: 'bg-orange-100 text-orange-800 border-orange-200' },
                        ANNOUNCEMENT: { label: 'Announcement', bg: 'bg-purple-100 text-purple-800 border-purple-200' },
                        ADMISSION_REJECTED: { label: 'Application Rejected', bg: 'bg-rose-100 text-rose-800 border-rose-200' },
                      }[log.emailType] || { label: 'Transactional', bg: 'bg-slate-100 text-slate-800 border-slate-200' };

                      return (
                        <tr key={log._id} className="hover:bg-brand-surface-muted/50 transition-colors">
                          {/* Recipient */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {log.userId?.picture ? (
                                <img
                                  src={log.userId.picture}
                                  alt="Student"
                                  className="w-8 h-8 rounded-full object-cover border border-brand-surface-border shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-brand-surface-muted border border-brand-surface-border flex items-center justify-center text-brand-navy-700 font-bold text-xs shrink-0">
                                  {(log.recipientName || log.recipientEmail || 'U').charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <span className="font-bold text-brand-navy-950 block">
                                  {log.recipientName || 'Student'}
                                </span>
                                <span className="text-[11px] text-brand-navy-500 font-mono block">
                                  {log.recipientEmail}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Subject & Purpose */}
                          <td className="py-3 px-4">
                            <div className="max-w-md">
                              <span className="font-semibold text-brand-navy-950 block truncate">
                                {log.subject}
                              </span>
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border mt-1 ${typeConfig.bg}`}>
                                {typeConfig.label}
                              </span>
                            </div>
                          </td>

                          {/* Date & Time */}
                          <td className="py-3 px-4 text-brand-navy-600 font-mono text-[11px] whitespace-nowrap">
                            {new Date(log.sentAt || log.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                            <span className="block text-[10px] text-brand-navy-400">
                              {new Date(log.sentAt || log.createdAt).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true,
                              })}
                            </span>
                          </td>

                          {/* Delivery Status */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            {log.status === 'SENT' ? (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <Check className="w-3 h-3" />
                                  <span>Sent / Delivered</span>
                                </span>
                                {log.messageId && (
                                  <span className="block text-[9px] font-mono text-brand-navy-400 truncate max-w-[130px] mt-0.5" title={log.messageId}>
                                    ID: {log.messageId}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>Failed</span>
                                </span>
                                {log.error && (
                                  <span className="block text-[10px] text-rose-700 max-w-[180px] truncate mt-0.5" title={log.error}>
                                    {log.error}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEmailLog(log);
                                  setShowEmailPreviewModal(true);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-brand-surface-border text-brand-navy-800 hover:bg-brand-surface-muted text-xs font-semibold transition-colors shadow-soft-sm"
                                title="View Email Preview"
                              >
                                <Eye className="w-3.5 h-3.5 text-brand-gold-600" />
                                <span>Preview</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleResendEmail(log._id)}
                                disabled={resendingEmailId === log._id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-brand-surface-border text-brand-navy-700 hover:bg-brand-surface-muted text-xs font-medium transition-colors shadow-soft-sm disabled:opacity-50"
                                title="Resend this email"
                              >
                                <RotateCcw className={`w-3.5 h-3.5 ${resendingEmailId === log._id ? 'animate-spin text-brand-gold-600' : ''}`} />
                                <span className="hidden sm:inline">Resend</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {emailLogPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 mt-4 border-t border-brand-surface-border text-xs text-brand-navy-600">
                <span>
                  Page {emailLogPagination.page} of {emailLogPagination.totalPages} ({emailLogPagination.total} total emails)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={emailLogPagination.page <= 1 || loadingEmailLogs}
                    onClick={() => {
                      const prevPage = emailLogPagination.page - 1;
                      setEmailLogPage(prevPage);
                      fetchEmailLogs(prevPage);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-brand-surface-border text-brand-navy-800 disabled:opacity-40 hover:bg-brand-surface-muted font-semibold transition-colors"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={emailLogPagination.page >= emailLogPagination.totalPages || loadingEmailLogs}
                    onClick={() => {
                      const nextPage = emailLogPagination.page + 1;
                      setEmailLogPage(nextPage);
                      fetchEmailLogs(nextPage);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-brand-surface-border text-brand-navy-800 disabled:opacity-40 hover:bg-brand-surface-muted font-semibold transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: PROMOTIONS, BANNERS & ENTRY POPUP */}
      {activeTab === 'promotions' && (
        <div className="space-y-6">
          {/* Header & Status Alert */}
          <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-bold text-brand-navy-950">
                  Promotional Banners & Entry Graphic Popup
                </h2>
              </div>
              <p className="text-xs text-brand-navy-600 mt-1">
                Configure the first-visit graphic popup and the top notification strip visible on the Home Page and Student Dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchPromoSettings}
              disabled={loadingPromoSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors self-start md:self-auto shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPromoSettings ? 'animate-spin' : ''}`} />
              <span>Refresh Settings</span>
            </button>
          </div>

          {/* Toast Notification Alert */}
          {promoToast.message && (
            <div
              className={`p-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                promoToast.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}
            >
              {promoToast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{promoToast.message}</span>
            </div>
          )}

          {/* 2-Column Responsive Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* CARD 1: ENTRY GRAPHIC POPUP */}
            <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between pb-4 border-b border-brand-surface-border">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-brand-navy-950">
                        Website Entry Graphic Popup
                      </h3>
                      <p className="text-[11px] text-brand-navy-500">
                        Shows promotional banner image on site visit with a close (X) button
                      </p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    onClick={() =>
                      setPromoSettings((prev) => ({
                        ...prev,
                        entry_popup: {
                          ...prev.entry_popup,
                          enabled: !prev.entry_popup?.enabled,
                        },
                      }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-gold-500 ${
                      promoSettings.entry_popup?.enabled ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                    role="switch"
                    aria-checked={promoSettings.entry_popup?.enabled}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        promoSettings.entry_popup?.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Status Indicator */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-brand-navy-700">Popup Display Status:</span>
                    <span
                      className={`font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                        promoSettings.entry_popup?.enabled
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {promoSettings.entry_popup?.enabled ? 'Enabled (Active on Site)' : 'Disabled (Hidden)'}
                    </span>
                  </div>

                  {/* Image Graphic Upload & Preview */}
                  <div>
                    <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1.5">
                      Promotional Graphic Image *
                    </label>

                    {promoSettings.entry_popup?.imageUrl ? (
                      <div className="relative border-2 border-dashed border-brand-surface-border rounded-xl p-3 bg-brand-surface-muted/40">
                        <img
                          src={promoSettings.entry_popup.imageUrl}
                          alt="Popup Graphic Preview"
                          className="max-h-56 w-auto mx-auto rounded-lg object-contain shadow-soft-sm"
                        />
                        <div className="mt-3 flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewPopupOpen(true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg bg-brand-navy-950 text-white hover:bg-brand-navy-900 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview Modal</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPromoSettings((prev) => ({
                                ...prev,
                                entry_popup: {
                                  ...prev.entry_popup,
                                  imageUrl: '',
                                },
                              }))
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Graphic</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-brand-surface-border hover:border-brand-gold-500 rounded-xl cursor-pointer bg-brand-surface-muted/30 hover:bg-brand-gold-50/20 transition-all text-center group">
                        <UploadCloud className="w-8 h-8 text-brand-navy-400 group-hover:text-brand-gold-600 transition-colors mb-2" />
                        <span className="text-xs font-bold text-brand-navy-900">
                          Upload Promotional Graphic (JPG, PNG, WebP)
                        </span>
                        <span className="text-[11px] text-brand-navy-500 mt-0.5">
                          Automatically resized & optimized for high-speed delivery
                        </span>
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, image/webp"
                          className="hidden"
                          onChange={handlePopupImageUpload}
                        />
                      </label>
                    )}

                    {/* Direct Image URL input as fallback */}
                    <div className="mt-2.5">
                      <label className="block text-[11px] font-semibold text-brand-navy-600 mb-1">
                        Or enter direct Image URL:
                      </label>
                      <input
                        type="url"
                        value={promoSettings.entry_popup?.imageUrl || ''}
                        onChange={(e) =>
                          setPromoSettings((prev) => ({
                            ...prev,
                            entry_popup: {
                              ...prev.entry_popup,
                              imageUrl: e.target.value,
                            },
                          }))
                        }
                        placeholder="https://example.com/festive-banner.jpg"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                      />
                    </div>
                  </div>

                  {/* Title & Action URL Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                        Modal Title (Optional)
                      </label>
                      <input
                        type="text"
                        value={promoSettings.entry_popup?.title || ''}
                        onChange={(e) =>
                          setPromoSettings((prev) => ({
                            ...prev,
                            entry_popup: {
                              ...prev.entry_popup,
                              title: e.target.value,
                            },
                          }))
                        }
                        placeholder="e.g. Diwali Special Offer 2026"
                        className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                        Click Action Link (Optional)
                      </label>
                      <input
                        type="text"
                        value={promoSettings.entry_popup?.actionUrl || ''}
                        onChange={(e) =>
                          setPromoSettings((prev) => ({
                            ...prev,
                            entry_popup: {
                              ...prev.entry_popup,
                              actionUrl: e.target.value,
                            },
                          }))
                        }
                        placeholder="e.g. /membership or https://wa.me/..."
                        className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Save Button */}
              <div className="pt-5 mt-4 border-t border-brand-surface-border flex justify-end">
                <button
                  type="button"
                  disabled={savingPromoKey === 'entry_popup'}
                  onClick={() => handleSavePromoSetting('entry_popup')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-navy-950 hover:bg-brand-navy-900 text-white text-xs font-bold transition-all shadow-soft-sm disabled:opacity-50"
                >
                  {savingPromoKey === 'entry_popup' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-brand-gold-400" />
                  ) : (
                    <Check className="w-4 h-4 text-brand-gold-400" />
                  )}
                  <span>Save Entry Popup Settings</span>
                </button>
              </div>
            </div>

            {/* CARD 2: TOP NOTIFICATION BANNER */}
            <div className="bg-white rounded-2xl p-6 shadow-soft border border-brand-surface-border flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between pb-4 border-b border-brand-surface-border">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-brand-navy-950">
                        Top Thin Notification Banner
                      </h3>
                      <p className="text-[11px] text-brand-navy-500">
                        Displayed at the top of Home Page (/) and Student Dashboard (/dashboard) with close button
                      </p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    onClick={() =>
                      setPromoSettings((prev) => ({
                        ...prev,
                        top_announcement_bar: {
                          ...prev.top_announcement_bar,
                          enabled: !prev.top_announcement_bar?.enabled,
                        },
                      }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-gold-500 ${
                      promoSettings.top_announcement_bar?.enabled ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                    role="switch"
                    aria-checked={promoSettings.top_announcement_bar?.enabled}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        promoSettings.top_announcement_bar?.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Status Indicator */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-brand-navy-700">Banner Display Status:</span>
                    <span
                      className={`font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                        promoSettings.top_announcement_bar?.enabled
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {promoSettings.top_announcement_bar?.enabled
                        ? 'Enabled (Shown on Home & Dashboard)'
                        : 'Disabled (Hidden)'}
                    </span>
                  </div>

                  {/* Banner Notice Text */}
                  <div>
                    <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1.5">
                      Announcement / Offer Text *
                    </label>
                    <input
                      type="text"
                      required
                      value={promoSettings.top_announcement_bar?.text || ''}
                      onChange={(e) =>
                        setPromoSettings((prev) => ({
                          ...prev,
                          top_announcement_bar: {
                            ...prev.top_announcement_bar,
                            text: e.target.value,
                          },
                        }))
                      }
                      placeholder="e.g. DIWALI OFFER 20% OFF — Limited Seats Available in Day & Night Shifts!"
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <p className="text-[11px] text-brand-navy-500 mt-1">
                      Keep text concise and eye-catching. A dismiss cross (X) is automatically attached.
                    </p>
                  </div>

                  {/* Optional Action Link */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                        Link Text (Optional)
                      </label>
                      <input
                        type="text"
                        value={promoSettings.top_announcement_bar?.linkText || ''}
                        onChange={(e) =>
                          setPromoSettings((prev) => ({
                            ...prev,
                            top_announcement_bar: {
                              ...prev.top_announcement_bar,
                              linkText: e.target.value,
                            },
                          }))
                        }
                        placeholder="e.g. Explore Memberships"
                        className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                        Target URL / Path (Optional)
                      </label>
                      <input
                        type="text"
                        value={promoSettings.top_announcement_bar?.linkUrl || ''}
                        onChange={(e) =>
                          setPromoSettings((prev) => ({
                            ...prev,
                            top_announcement_bar: {
                              ...prev.top_announcement_bar,
                              linkUrl: e.target.value,
                            },
                          }))
                        }
                        placeholder="e.g. /membership"
                        className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  {/* Real-time Visual Preview Strip */}
                  <div className="pt-2">
                    <span className="block text-[11px] font-bold text-brand-navy-700 uppercase tracking-wider mb-1.5">
                      Live Strip Preview (How visitors see it):
                    </span>
                    <div className="bg-gradient-to-r from-amber-700 via-amber-600 to-yellow-600 text-white rounded-xl py-2 px-3 flex items-center justify-between gap-2 shadow-sm text-xs">
                      <div className="flex-1 flex items-center justify-center gap-1.5 text-center flex-wrap">
                        <span className="inline-flex items-center gap-1 bg-white/20 px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                          <Sparkles className="w-2.5 h-2.5 text-amber-200" />
                          Notice
                        </span>
                        <span className="font-semibold text-xs truncate max-w-[280px]">
                          {promoSettings.top_announcement_bar?.text || 'DIWALI OFFER 20% OFF — Limited Seats Available!'}
                        </span>
                        {promoSettings.top_announcement_bar?.linkText && (
                          <span className="underline font-bold text-amber-100 text-[11px] ml-1">
                            {promoSettings.top_announcement_bar.linkText} →
                          </span>
                        )}
                      </div>
                      <div className="p-0.5 rounded bg-white/20 text-white/90 shrink-0">
                        <X className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Save Button */}
              <div className="pt-5 mt-4 border-t border-brand-surface-border flex justify-end">
                <button
                  type="button"
                  disabled={savingPromoKey === 'top_announcement_bar'}
                  onClick={() => handleSavePromoSetting('top_announcement_bar')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shadow-soft-sm disabled:opacity-50"
                >
                  {savingPromoKey === 'top_announcement_bar' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Check className="w-4 h-4 text-white" />
                  )}
                  <span>Save Top Banner Settings</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Guidance Info Card */}
          <div className="bg-brand-surface-muted/60 rounded-xl p-4 border border-brand-surface-border text-xs text-brand-navy-600 flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-brand-gold-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-brand-navy-900">User Experience Note:</p>
              <p className="mt-0.5">
                Dismissing either the Top Banner or Entry Popup on the site records a single-session dismissal in the visitor's browser. This guarantees your visitors will not be repeatedly interrupted while clicking through library tabs and pages during the same visit.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* POPUP PREVIEW MODAL FOR ADMIN */}
      {previewPopupOpen && promoSettings.entry_popup?.imageUrl && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-brand-navy-950/80 backdrop-blur-sm cursor-pointer"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewPopupOpen(false)}
        >
          <div
            className="relative z-10 inline-block max-w-[94vw] sm:max-w-[88vw] max-h-[86vh] mx-auto bg-white p-1 sm:p-1.5 rounded-2xl shadow-2xl border border-white/30 cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewPopupOpen(false)}
              className="absolute -top-3 -right-3 sm:-top-3.5 sm:-right-3.5 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white text-brand-navy-950 hover:bg-brand-gold-500 hover:text-white transition-all shadow-2xl flex items-center justify-center border-2 border-brand-navy-950"
              aria-label="Close Preview"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
            </button>
            <div className="relative overflow-hidden rounded-2xl flex flex-col items-center justify-center">
              <img
                src={promoSettings.entry_popup.imageUrl}
                alt={promoSettings.entry_popup.title || 'Preview'}
                className="w-auto h-auto max-w-[92vw] sm:max-w-[85vw] md:max-w-[720px] max-h-[82vh] object-contain block mx-auto rounded-2xl"
              />
              {promoSettings.entry_popup.title && (
                <div className="w-full bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 absolute bottom-0 inset-x-0 text-white text-center font-bold text-xs sm:text-sm">
                  {promoSettings.entry_popup.title}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: OVERVIEW & EXPORTS (REPORTS) */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Quick Export Cards */}
            <div className="bg-white p-6 rounded-2xl shadow-soft border border-brand-surface-border">
              <h3 className="text-sm font-bold text-brand-navy-950 mb-2 flex items-center gap-2">
                <Download className="w-4 h-4 text-brand-gold-600" />
                Export Student Directory
              </h3>
              <p className="text-xs text-brand-navy-500 mb-4">
                Download verified student member roster with formula-injection protection.
              </p>
              <button
                type="button"
                onClick={() => handleExportCsv('students')}
                className="w-full py-2 px-4 rounded-xl text-xs font-semibold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-900 border border-brand-surface-border transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Students CSV</span>
              </button>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-soft border border-brand-surface-border">
              <h3 className="text-sm font-bold text-brand-navy-950 mb-2 flex items-center gap-2">
                <Download className="w-4 h-4 text-brand-gold-600" />
                Export Attendance Log
              </h3>
              <p className="text-xs text-brand-navy-500 mb-4">
                Download historical check-in and check-out logs across all students.
              </p>
              <button
                type="button"
                onClick={() => handleExportCsv('attendance')}
                className="w-full py-2 px-4 rounded-xl text-xs font-semibold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-900 border border-brand-surface-border transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Attendance CSV</span>
              </button>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-soft border border-brand-surface-border">
              <h3 className="text-sm font-bold text-brand-navy-950 mb-2 flex items-center gap-2">
                <Download className="w-4 h-4 text-brand-gold-600" />
                Export Billing Ledger
              </h3>
              <p className="text-xs text-brand-navy-500 mb-4">
                Export invoices, payments received, and pending balances by student.
              </p>
              <button
                type="button"
                onClick={() => handleExportCsv('billing')}
                className="w-full py-2 px-4 rounded-xl text-xs font-semibold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-900 border border-brand-surface-border transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Billing CSV</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ENROLL NEW MEMBER */}
      {showCreateMemberModal && (
        <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-14 pb-8 sm:py-8 bg-brand-navy-950/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-7 shadow-2xl border border-brand-surface-border my-auto relative">
            <div className="flex items-center justify-between pb-3 border-b border-brand-surface-border mb-4">
              <div>
                <h3 className="text-base font-bold text-brand-navy-950">
                  Enroll New Student Member
                </h3>
                <p className="text-xs text-brand-navy-600 mt-0.5">
                  Only enrolled email addresses will be permitted to sign in to the Student Portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCreateMemberModal(false);
                  setEnrollError('');
                  setEnrollSuccess('');
                }}
                className="p-1 rounded-lg text-brand-navy-400 hover:text-brand-navy-700 hover:bg-brand-surface-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {enrollError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium">
                {enrollError}
              </div>
            )}

            {enrollSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium">
                {enrollSuccess}
              </div>
            )}

            <form onSubmit={handleEnrollMember} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Student Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={enrollForm.name}
                    onChange={(e) => setEnrollForm({ ...enrollForm, name: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={enrollForm.phone}
                    onChange={(e) => setEnrollForm({ ...enrollForm, phone: e.target.value })}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                  Student Google Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={enrollForm.email}
                  onChange={(e) => setEnrollForm({ ...enrollForm, email: e.target.value })}
                  placeholder="student.email@gmail.com"
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                />
                <span className="text-[11px] text-brand-gold-700 mt-1 block font-medium">
                  Important: Student must sign in using this exact Gmail address.
                </span>
              </div>

              {/* Father Name & Emergency Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Father's Name
                  </label>
                  <input
                    type="text"
                    value={enrollForm.fatherName}
                    onChange={(e) => setEnrollForm({ ...enrollForm, fatherName: e.target.value })}
                    placeholder="e.g. Shri Rajesh Sharma"
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Emergency Contact Number
                  </label>
                  <input
                    type="tel"
                    value={enrollForm.emergencyContact}
                    onChange={(e) => setEnrollForm({ ...enrollForm, emergencyContact: e.target.value })}
                    placeholder="e.g. 9123456789"
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                  Residential Address
                </label>
                <input
                  type="text"
                  value={enrollForm.address}
                  onChange={(e) => setEnrollForm({ ...enrollForm, address: e.target.value })}
                  placeholder="e.g. Ward No. 4, Nawalpur Chowk, Deoria"
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                />
              </div>

              {/* Student Photo / Live Selfie (ImageKit Storage) */}
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1.5">
                  Student Photo / Live Selfie (ImageKit Upload)
                </label>
                <div className="p-3 rounded-xl border border-dashed border-brand-surface-border bg-brand-surface-muted/30">
                  {enrollForm.photo ? (
                    <div className="flex items-center gap-3">
                      <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-brand-surface-border shrink-0 shadow-soft-sm">
                        <img src={enrollForm.photo} alt="Student Photo" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setEnrollForm((prev) => ({ ...prev, photo: null }))}
                          className="absolute top-1 right-1 p-0.5 rounded-full bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-xs">
                        <span className="font-bold text-brand-navy-900 block">Photo attached</span>
                        <span className="text-[11px] text-brand-navy-500">Uploaded to ImageKit & stored as student profile avatar.</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <label className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-white border border-brand-surface-border text-brand-navy-700 hover:bg-brand-surface-muted cursor-pointer font-bold text-[11px] transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload File</span>
                        <input type="file" accept="image/*" onChange={(e) => handleDeskAadharUpload(e, 'photo')} className="hidden" />
                      </label>
                      <label className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-brand-navy-950 text-white hover:bg-brand-navy-900 cursor-pointer font-bold text-[11px] transition-colors">
                        <Camera className="w-3.5 h-3.5 text-brand-gold-400" />
                        <span>Take Selfie</span>
                        <input type="file" accept="image/*" capture="user" onChange={(e) => handleDeskAadharUpload(e, 'photo')} className="hidden" />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Aadhar Photos (ImageKit Storage) */}
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1.5">
                  Aadhar Card Photos (ImageKit Upload)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl border border-dashed border-brand-surface-border bg-brand-surface-muted/30">
                    <span className="block text-[11px] font-bold text-brand-navy-800 mb-1">Aadhar Front Side</span>
                    {enrollForm.aadharFront ? (
                      <div className="relative group rounded-lg overflow-hidden border border-brand-surface-border aspect-video">
                        <img src={enrollForm.aadharFront} alt="Aadhar Front" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setEnrollForm((prev) => ({ ...prev, aadharFront: null }))}
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <label className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-white border border-brand-surface-border text-brand-navy-700 hover:bg-brand-surface-muted cursor-pointer font-bold text-[11px]">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Files</span>
                          <input type="file" accept="image/*" onChange={(e) => handleDeskAadharUpload(e, 'front')} className="hidden" />
                        </label>
                        <label className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-brand-navy-950 text-white hover:bg-brand-navy-900 cursor-pointer font-bold text-[11px]">
                          <Camera className="w-3.5 h-3.5 text-brand-gold-400" />
                          <span>Camera</span>
                          <input type="file" accept="image/*" capture="environment" onChange={(e) => handleDeskAadharUpload(e, 'front')} className="hidden" />
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl border border-dashed border-brand-surface-border bg-brand-surface-muted/30">
                    <span className="block text-[11px] font-bold text-brand-navy-800 mb-1">Aadhar Back Side</span>
                    {enrollForm.aadharBack ? (
                      <div className="relative group rounded-lg overflow-hidden border border-brand-surface-border aspect-video">
                        <img src={enrollForm.aadharBack} alt="Aadhar Back" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setEnrollForm((prev) => ({ ...prev, aadharBack: null }))}
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <label className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-white border border-brand-surface-border text-brand-navy-700 hover:bg-brand-surface-muted cursor-pointer font-bold text-[11px]">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Files</span>
                          <input type="file" accept="image/*" onChange={(e) => handleDeskAadharUpload(e, 'back')} className="hidden" />
                        </label>
                        <label className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-brand-navy-950 text-white hover:bg-brand-navy-900 cursor-pointer font-bold text-[11px]">
                          <Camera className="w-3.5 h-3.5 text-brand-gold-400" />
                          <span>Camera</span>
                          <input type="file" accept="image/*" capture="environment" onChange={(e) => handleDeskAadharUpload(e, 'back')} className="hidden" />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Shift / Plan Selection */}
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1.5">
                  Select Shift / Membership Plan *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEnrollPlanSelect('day_shift')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      enrollForm.planType === 'day_shift'
                        ? 'border-brand-gold-500 bg-brand-gold-50/60 font-bold text-brand-navy-950 shadow-soft-sm'
                        : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                    }`}
                  >
                    <span className="block text-xs font-bold">Day Shift</span>
                    <span className="block text-[10px] text-brand-navy-500">7 AM - 8 PM</span>
                    <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹500</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEnrollPlanSelect('night_shift')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      enrollForm.planType === 'night_shift'
                        ? 'border-brand-gold-500 bg-brand-gold-50/60 font-bold text-brand-navy-950 shadow-soft-sm'
                        : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                    }`}
                  >
                    <span className="block text-xs font-bold">Night Shift</span>
                    <span className="block text-[10px] text-brand-navy-500">8 PM - 8 AM</span>
                    <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹600</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEnrollPlanSelect('full_day_24h')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      enrollForm.planType === 'full_day_24h'
                        ? 'border-brand-gold-500 bg-brand-gold-50/60 font-bold text-brand-navy-950 shadow-soft-sm'
                        : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                    }`}
                  >
                    <span className="block text-xs font-bold">24 Hours</span>
                    <span className="block text-[10px] text-brand-navy-500">Round Clock</span>
                    <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹800</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Monthly Fee (₹) *
                  </label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={enrollForm.monthlyFee}
                    onChange={(e) => setEnrollForm({ ...enrollForm, monthlyFee: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-bold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Joining Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={enrollForm.joiningDate}
                    onChange={(e) => setEnrollForm({ ...enrollForm, joiningDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>
              </div>

              {/* Initial Fee Collection at Admission */}
              <div className="p-3 bg-brand-surface-muted/60 rounded-xl border border-brand-surface-border space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-brand-navy-900 uppercase tracking-wider text-[11px]">
                    Initial Fee Collected Now (₹)
                  </label>
                  <span className="text-[10px] font-semibold text-brand-navy-500">
                    Plan Fee: ₹{enrollForm.monthlyFee}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={enrollForm.initialPayment}
                      onChange={(e) => setEnrollForm({ ...enrollForm, initialPayment: e.target.value })}
                      placeholder="e.g. 1000 or 500 or 0"
                      className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-bold focus:outline-none focus:ring-2 focus:ring-brand-gold-500 bg-white"
                    />
                  </div>
                  <div>
                    <select
                      value={enrollForm.paymentMethod}
                      onChange={(e) => setEnrollForm({ ...enrollForm, paymentMethod: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500 bg-white"
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI / QR Code</option>
                      <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                    </select>
                  </div>
                </div>

                {/* Smart Real-time Calculation Hint */}
                {Number(enrollForm.initialPayment) > 0 ? (
                  <div className="text-[11px] font-medium rounded-lg px-2.5 py-1.5 border bg-white shadow-soft-sm">
                    {Number(enrollForm.initialPayment) === Number(enrollForm.monthlyFee) ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        First month fee (₹{enrollForm.monthlyFee}) will be marked Fully Paid.
                      </span>
                    ) : Number(enrollForm.initialPayment) > Number(enrollForm.monthlyFee) ? (
                      <span className="text-blue-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        First month (₹{enrollForm.monthlyFee}) is Paid, and excess ₹{Number(enrollForm.initialPayment) - Number(enrollForm.monthlyFee)} will advance-pay next month!
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        ₹{enrollForm.initialPayment} collected. Remaining ₹{Number(enrollForm.monthlyFee) - Number(enrollForm.initialPayment)} will be carried forward as pending dues.
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] text-brand-navy-500">
                    No payment collected now. ₹{enrollForm.monthlyFee} invoice will be created as unpaid.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Target Exam
                  </label>
                  <input
                    type="text"
                    value={enrollForm.targetExam}
                    onChange={(e) => setEnrollForm({ ...enrollForm, targetExam: e.target.value })}
                    placeholder="e.g. UPSC CSE / SSC / NEET"
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Seat / Notes
                  </label>
                  <input
                    type="text"
                    value={enrollForm.notes}
                    onChange={(e) => setEnrollForm({ ...enrollForm, notes: e.target.value })}
                    placeholder="e.g. Cabin B-04 / Paid via UPI"
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-brand-surface-border">
                <button
                  type="button"
                  disabled={submittingEnroll}
                  onClick={() => {
                    setShowCreateMemberModal(false);
                    setEnrollError('');
                    setEnrollSuccess('');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-brand-navy-700 hover:bg-brand-surface-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEnroll}
                  className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-xl bg-brand-navy-950 hover:bg-brand-navy-900 text-white transition-all shadow-soft-sm disabled:opacity-50"
                >
                  {submittingEnroll && <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-gold-400" />}
                  <span>Enroll & Activate Membership</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DEACTIVATE MEMBERSHIP */}
      {showDeactivateModal && (
        <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-14 pb-8 sm:py-8 bg-brand-navy-950/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative">
            <h3 className="text-base font-bold text-brand-navy-950 mb-2">
              Deactivate Membership Immediately
            </h3>
            <p className="text-xs text-brand-navy-600 mb-4">
              Deactivating <strong className="text-brand-navy-950">{selectedMembership?.userId?.name}</strong> will
              immediately block daily attendance IN/OUT and stop future invoice generation. Historical invoices and dues
              will remain preserved.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                Mandatory Reason for Deactivation *
              </label>
              <textarea
                rows={3}
                required
                value={deactivateReason}
                onChange={(e) => setDeactivateReason(e.target.value)}
                placeholder="e.g. Student relocated / Course completed / Requested pause"
                className="w-full px-3 py-2 text-xs rounded-xl border border-brand-surface-border text-brand-navy-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeactivateModal(false);
                  setSelectedMembership(null);
                  setDeactivateReason('');
                }}
                className="px-4 py-2 text-xs font-semibold rounded-xl text-brand-navy-700 hover:bg-brand-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!deactivateReason.trim()}
                onClick={handleConfirmDeactivate}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50"
              >
                Confirm Immediate Deactivation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECORD PAYMENT */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-14 pb-8 sm:py-8 bg-brand-navy-950/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative">
            <h3 className="text-base font-bold text-brand-navy-950 mb-4">
              Record Student Payment
            </h3>
            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase mb-1">
                  Select Unpaid Invoice *
                </label>
                <select
                  required
                  value={paymentForm.invoiceId}
                  onChange={(e) => {
                    const invId = e.target.value;
                    const selected = invoices.find((inv) => String(inv._id) === String(invId));
                    setPaymentForm({
                      ...paymentForm,
                      invoiceId: invId,
                      amountRupees: selected ? String(selected.balanceInPaise / 100) : paymentForm.amountRupees,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border bg-white text-brand-navy-950 font-semibold focus:outline-none"
                >
                  <option value="">-- Choose Invoice --</option>
                  {invoices
                    .filter((inv) => inv.balanceInPaise > 0)
                    .map((inv) => (
                      <option key={inv._id} value={inv._id}>
                        {inv.invoiceNumber} - {inv.userId?.name} (Due: ₹{inv.balanceInPaise / 100})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-brand-navy-800 uppercase mb-1">
                  Amount in Rupees (₹) *
                </label>
                <input
                  type="number"
                  step="1"
                  required
                  value={paymentForm.amountRupees}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amountRupees: e.target.value })}
                  placeholder="e.g. 600 or 1000"
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 focus:outline-none font-bold"
                />

                {/* Live Real-time Advance & Payment Allocation Preview Card */}
                {(() => {
                  const selectedInv = invoices.find((inv) => String(inv._id) === String(paymentForm.invoiceId));
                  if (!selectedInv || !Number(paymentForm.amountRupees)) return null;

                  const currentDue = selectedInv.balanceInPaise / 100;
                  const entered = Number(paymentForm.amountRupees);
                  const isExcess = entered > currentDue;
                  const isPartial = entered < currentDue;
                  const excessAmount = isExcess ? entered - currentDue : 0;
                  const remainingDue = isPartial ? currentDue - entered : 0;

                  return (
                    <div className="mt-2 p-3 rounded-xl border space-y-1.5 text-xs bg-brand-surface-muted/60">
                      <div className="flex items-center justify-between font-bold text-brand-navy-900 border-b border-brand-surface-border pb-1">
                        <span>Payment Breakdown</span>
                        <span className="font-mono text-brand-navy-950 font-bold">Total ₹{entered}</span>
                      </div>

                      {isExcess ? (
                        <div className="space-y-1 pt-1 text-purple-950">
                          <div className="flex items-center justify-between text-emerald-800 font-semibold">
                            <span>✓ Current Cycle ({selectedInv.invoiceNumber}):</span>
                            <span className="font-bold">₹{currentDue} (100% Cleared)</span>
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-purple-200 text-purple-900 font-bold">
                            <span className="flex items-center gap-1">
                              🟣 Next Month Advance:
                            </span>
                            <span className="font-extrabold text-purple-950 font-mono">
                              ₹{excessAmount}
                            </span>
                          </div>
                          <p className="text-[10px] text-purple-700 font-medium">
                            An advance invoice for next month will be auto-generated and marked Paid!
                          </p>
                        </div>
                      ) : isPartial ? (
                        <div className="space-y-1 pt-1 text-amber-900 font-semibold">
                          <div className="flex items-center justify-between">
                            <span>Partial Payment towards {selectedInv.invoiceNumber}:</span>
                            <span className="font-bold text-blue-800">₹{entered}</span>
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-amber-200 text-amber-950">
                            <span>Remaining Balance on Invoice:</span>
                            <span className="font-bold text-amber-800 font-mono">₹{remainingDue}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1 text-emerald-800 font-bold flex items-center justify-between">
                          <span>Full Settlement of {selectedInv.invoiceNumber}:</span>
                          <span>₹{entered} (100% Settled)</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <p className="text-[10px] text-brand-navy-500 mt-1">
                  💡 Note: You can enter any amount. Excess payment (e.g. ₹1000 for ₹500 fee) automatically pays next month's advance! Partial payment carries forward as pending balance.
                </p>
              </div>

              <div>
                <label className="block font-bold text-brand-navy-800 uppercase mb-1">
                  Payment Method *
                </label>
                <select
                  value={paymentForm.method}
                  onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border bg-white text-brand-navy-950 font-semibold focus:outline-none"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-brand-navy-800 uppercase mb-1">
                  Reference / Transaction ID
                </label>
                <input
                  type="text"
                  value={paymentForm.referenceNumber}
                  onChange={(e) => setPaymentForm({ ...paymentForm, referenceNumber: e.target.value })}
                  placeholder="e.g. UPI Ref # or Cash Receipt"
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-brand-navy-800 uppercase mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  placeholder="Optional notes"
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 font-semibold rounded-xl text-brand-navy-700 hover:bg-brand-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                >
                  Record & Issue Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: UPDATE / EDIT MEMBERSHIP (PLAN, SHIFT TIMINGS, MONTHLY FEE) */}
      {showEditMemberModal && (
        <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-14 pb-8 sm:py-8 bg-brand-navy-950/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative">
            <div className="flex items-center justify-between pb-3 border-b border-brand-surface-border mb-4">
              <div>
                <h3 className="text-base font-bold text-brand-navy-950">
                  Update Membership & Shift
                </h3>
                <p className="text-xs text-brand-navy-500">
                  {editingMembership?.userId?.name} ({editingMembership?.userId?.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowEditMemberModal(false);
                  setEditingMembership(null);
                  setEditError('');
                }}
                className="text-brand-navy-400 hover:text-brand-navy-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold mb-4 border border-red-200">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEditMembership} className="space-y-4 text-xs">
              {/* Reactivate Inactive Member Notice & Toggle */}
              {editingMembership?.status !== 'active' && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-300 cursor-pointer shadow-soft-sm">
                  <input
                    type="checkbox"
                    checked={editForm.reactivateIfInactive}
                    onChange={(e) => setEditForm({ ...editForm, reactivateIfInactive: e.target.checked })}
                    className="mt-0.5 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="font-bold text-emerald-950 block text-xs">
                      Reactivate Student & Restore Portal Login (सक्रिय करें एवं लॉगिन चालू करें)
                    </span>
                    <span className="text-[11px] text-emerald-800 block mt-0.5 leading-relaxed">
                      This student is currently <strong>INACTIVE</strong> (due to 2 days attendance absence or admin deactivation). Saving with this checked will immediately mark them <strong>ACTIVE</strong>, reset their absence counter, and allow them to log in without issues.
                    </span>
                  </div>
                </label>
              )}

              {/* Shift Presets */}
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1.5">
                  Select Shift / Plan Preset *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditPlanSelect('day_shift')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      editForm.planType === 'day_shift'
                        ? 'border-brand-gold-500 bg-brand-gold-50/60 font-bold text-brand-navy-950 shadow-soft-sm'
                        : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                    }`}
                  >
                    <span className="block text-xs font-bold">Day Shift</span>
                    <span className="block text-[10px] text-brand-navy-500">7 AM - 8 PM</span>
                    <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹500</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEditPlanSelect('night_shift')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      editForm.planType === 'night_shift'
                        ? 'border-brand-gold-500 bg-brand-gold-50/60 font-bold text-brand-navy-950 shadow-soft-sm'
                        : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                    }`}
                  >
                    <span className="block text-xs font-bold">Night Shift</span>
                    <span className="block text-[10px] text-brand-navy-500">8 PM - 8 AM</span>
                    <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹600</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEditPlanSelect('full_day_24h')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      editForm.planType === 'full_day_24h'
                        ? 'border-brand-gold-500 bg-brand-gold-50/60 font-bold text-brand-navy-950 shadow-soft-sm'
                        : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                    }`}
                  >
                    <span className="block text-xs font-bold">24 Hours</span>
                    <span className="block text-[10px] text-brand-navy-500">Round Clock</span>
                    <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹800</span>
                  </button>
                </div>
              </div>

              {/* Plan Name & Shift Timings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Plan Display Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.planName}
                    onChange={(e) => setEditForm({ ...editForm, planName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                    Shift Timings *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.shiftTimings}
                    onChange={(e) => setEditForm({ ...editForm, shiftTimings: e.target.value })}
                    placeholder="e.g. 7:00 AM - 8:00 PM"
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>
              </div>

              {/* Monthly Fee (Increase or Decrease) */}
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                  Monthly Fee (₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 font-bold text-brand-navy-400">₹</span>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    required
                    value={editForm.monthlyFee}
                    onChange={(e) => setEditForm({ ...editForm, monthlyFee: e.target.value })}
                    placeholder="e.g. 600 or 1000"
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                  />
                </div>
                <p className="text-[11px] text-brand-navy-500 mt-1">
                  You can increase or decrease this member's monthly fee at any time.
                </p>
              </div>

              {/* Checkbox: apply to current unpaid invoice */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-brand-surface-muted/60 border border-brand-surface-border cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.updateCurrentUnpaidInvoice}
                  onChange={(e) => setEditForm({ ...editForm, updateCurrentUnpaidInvoice: e.target.checked })}
                  className="mt-0.5 rounded border-brand-surface-border text-brand-navy-950 focus:ring-brand-gold-500"
                />
                <div>
                  <span className="font-bold text-brand-navy-950 block">Update current unpaid billing invoice</span>
                  <span className="text-[11px] text-brand-navy-500 block">
                    If this student has an active unpaid invoice for this cycle, update its due amount to match the new fee.
                  </span>
                </div>
              </label>

              {/* Fee Payment Status & Billing Adjustment */}
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block font-bold text-amber-950 uppercase tracking-wider text-[11px]">
                      Fee Payment Status & Correction (फीस स्थिति समायोजन)
                    </label>
                    <p className="text-[10px] text-amber-800">
                      Update or correct fee status if accidentally marked as paid or unpaid
                    </p>
                  </div>
                  {/* Current Status Badge */}
                  <div>
                    {editingMembership?.billingSummary?.totalDuePaise > 0 ? (
                      <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold">
                        ⚠️ Due: ₹{editingMembership.billingSummary.totalDuePaise / 100}
                      </span>
                    ) : editingMembership?.billingSummary?.isAdvancePaid ? (
                      <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 border border-purple-300 text-[10px] font-bold">
                        ✓ Advance Paid
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold">
                        ✓ Current Cycle Paid
                      </span>
                    )}
                  </div>
                </div>

                {/* Radio Options */}
                <div className="space-y-2">
                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    editForm.feeAction === 'NO_CHANGE'
                      ? 'bg-white border-brand-navy-950 shadow-soft-sm'
                      : 'bg-white/80 border-amber-200 hover:bg-white'
                  }`}>
                    <input
                      type="radio"
                      name="feeAction"
                      value="NO_CHANGE"
                      checked={editForm.feeAction === 'NO_CHANGE'}
                      onChange={() => setEditForm({ ...editForm, feeAction: 'NO_CHANGE' })}
                      className="mt-0.5 text-brand-navy-950 focus:ring-brand-gold-500"
                    />
                    <div>
                      <span className="font-bold text-brand-navy-950 block text-xs">No Change (वर्तमान स्थिति रखें)</span>
                      <span className="text-[10px] text-brand-navy-500 block">Keep current payments and invoices as they are</span>
                    </div>
                  </label>

                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    editForm.feeAction === 'MARK_UNPAID'
                      ? 'bg-rose-50 border-rose-500 shadow-soft-sm'
                      : 'bg-white/80 border-amber-200 hover:bg-white'
                  }`}>
                    <input
                      type="radio"
                      name="feeAction"
                      value="MARK_UNPAID"
                      checked={editForm.feeAction === 'MARK_UNPAID'}
                      onChange={() => setEditForm({ ...editForm, feeAction: 'MARK_UNPAID' })}
                      className="mt-0.5 text-rose-600 focus:ring-rose-500"
                    />
                    <div>
                      <span className="font-bold text-rose-900 block text-xs">
                        ⚠️ Mark as UNPAID / DUE (बकाया मार्क करें - फीस पेंडिंग है)
                      </span>
                      <span className="text-[10px] text-rose-700 block">
                        Reverses any recorded payments for this cycle and marks ₹{editForm.monthlyFee} as Pending / Due. Use this if you mistakenly marked the fee as paid!
                      </span>
                    </div>
                  </label>

                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    editForm.feeAction === 'MARK_PAID'
                      ? 'bg-emerald-50 border-emerald-500 shadow-soft-sm'
                      : 'bg-white/80 border-amber-200 hover:bg-white'
                  }`}>
                    <input
                      type="radio"
                      name="feeAction"
                      value="MARK_PAID"
                      checked={editForm.feeAction === 'MARK_PAID'}
                      onChange={() => setEditForm({ ...editForm, feeAction: 'MARK_PAID' })}
                      className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="font-bold text-emerald-950 block text-xs">
                        ✓ Mark as FULLY PAID (पूरा भुगतान प्राप्त हुआ)
                      </span>
                      <span className="text-[10px] text-emerald-700 block">
                        Clears all outstanding cycle dues and records full payment of ₹{editForm.monthlyFee}
                      </span>
                    </div>
                  </label>

                  <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                    editForm.feeAction === 'SET_AMOUNT'
                      ? 'bg-amber-100/70 border-brand-gold-500 shadow-soft-sm'
                      : 'bg-white/80 border-amber-200 hover:bg-white'
                  }`}>
                    <input
                      type="radio"
                      name="feeAction"
                      value="SET_AMOUNT"
                      checked={editForm.feeAction === 'SET_AMOUNT'}
                      onChange={() => setEditForm({ ...editForm, feeAction: 'SET_AMOUNT' })}
                      className="mt-0.5 text-brand-gold-600 focus:ring-brand-gold-500"
                    />
                    <div>
                      <span className="font-bold text-brand-navy-950 block text-xs">
                        Custom Paid Amount (कस्टम राशि दर्ज करें)
                      </span>
                      <span className="text-[10px] text-brand-navy-600 block">
                        Enter exact amount collected (partial or advance)
                      </span>
                    </div>
                  </label>
                </div>

                {/* Conditional Payment Method & Amount input */}
                {(editForm.feeAction === 'MARK_PAID' || editForm.feeAction === 'SET_AMOUNT') && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-amber-200/80">
                    {editForm.feeAction === 'SET_AMOUNT' && (
                      <div>
                        <label className="block font-bold text-brand-navy-800 text-[10px] uppercase mb-1">
                          Amount Paid (₹) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          value={editForm.paidAmountInRupees}
                          onChange={(e) => setEditForm({ ...editForm, paidAmountInRupees: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-brand-surface-border text-brand-navy-950 font-bold text-xs focus:ring-2 focus:ring-brand-gold-500"
                          placeholder="e.g. 500"
                        />
                      </div>
                    )}
                    <div className={editForm.feeAction === 'MARK_PAID' ? 'col-span-2' : ''}>
                      <label className="block font-bold text-brand-navy-800 text-[10px] uppercase mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={editForm.paymentMethod}
                        onChange={(e) => setEditForm({ ...editForm, paymentMethod: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-brand-surface-border text-brand-navy-950 font-semibold text-xs focus:ring-2 focus:ring-brand-gold-500 bg-white"
                      >
                        <option value="CASH">Cash (नकद)</option>
                        <option value="UPI">UPI / QR Code</option>
                        <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Reason / Notes */}
              <div>
                <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                  Reason for Update (Audit Log)
                </label>
                <input
                  type="text"
                  value={editForm.reason}
                  onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                  placeholder="e.g. Student shifted from morning to full day pass"
                  className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-brand-surface-border">
                <button
                  type="button"
                  disabled={submittingEdit}
                  onClick={() => {
                    setShowEditMemberModal(false);
                    setEditingMembership(null);
                    setEditError('');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-brand-navy-700 hover:bg-brand-surface-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-xl bg-brand-navy-950 hover:bg-brand-navy-900 text-white transition-all shadow-soft-sm disabled:opacity-50"
                >
                  {submittingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-gold-400" />}
                  <span>Save & Update Membership</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REVERSE PAYMENT RECEIPT */}
      {showReverseModal && selectedPayment && (
        <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-14 pb-8 sm:py-8 bg-brand-navy-950/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative animate-in fade-in zoom-in duration-150">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  <span>Reverse Payment Receipt</span>
                </h3>
                <p className="text-xs text-brand-navy-500 mt-0.5">
                  Receipt: <span className="font-mono font-bold text-brand-navy-900">{selectedPayment.paymentNumber}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowReverseModal(false);
                  setSelectedPayment(null);
                  setReverseReason('');
                }}
                className="p-1 rounded-lg text-brand-navy-400 hover:text-brand-navy-700 hover:bg-brand-surface-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 mb-4 space-y-1">
              <div className="flex justify-between font-semibold">
                <span>Amount to Reverse:</span>
                <span className="font-bold text-sm">₹{(selectedPayment.amountInPaise / 100).toLocaleString('en-IN')}</span>
              </div>
              <p className="text-[11px] text-rose-700">
                This will cancel the receipt, restore any linked student invoice balance back to pending dues, and immediately deduct ₹{(selectedPayment.amountInPaise / 100).toLocaleString('en-IN')} from Today's Collections.
              </p>
            </div>

            <form onSubmit={handleReversePayment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                  Reason for Reversal (Audit Log) *
                </label>
                <input
                  type="text"
                  required
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="e.g. Mistakenly recorded during enrollment (entered ₹0)"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-brand-surface-border">
                <button
                  type="button"
                  disabled={reversingPayment}
                  onClick={() => {
                    setShowReverseModal(false);
                    setSelectedPayment(null);
                    setReverseReason('');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-brand-navy-700 hover:bg-brand-surface-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reversingPayment}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-soft-sm disabled:opacity-50"
                >
                  {reversingPayment && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Reversal</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REVIEW & APPROVE ADMISSION APPLICATION */}
      {showReviewModal && selectedApp && (
        <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-10 pb-8 sm:py-8 bg-brand-navy-950/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-brand-surface-border mb-4">
              <div className="flex items-start gap-3">
                {selectedApp.photoUrl ? (
                  <button
                    type="button"
                    onClick={() => setLightboxImage({ url: selectedApp.photoUrl, title: `${selectedApp.fullName} - Student Photo` })}
                    className="w-14 h-14 min-w-[56px] min-h-[56px] max-w-[56px] max-h-[56px] rounded-xl overflow-hidden border border-brand-surface-border shrink-0 hover:ring-2 hover:ring-brand-gold-500 transition-all shadow-soft-sm group relative bg-brand-surface-muted"
                    title="Click to zoom photo"
                  >
                    <img src={selectedApp.photoUrl} alt="Photo" className="w-14 h-14 object-cover" />
                    <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <ZoomIn className="w-4 h-4 text-white" />
                    </div>
                  </button>
                ) : (
                  <div className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-xl bg-brand-surface-muted border border-brand-surface-border flex items-center justify-center text-brand-navy-400 font-bold shrink-0 text-xl shadow-soft-sm">
                    {(selectedApp.fullName || 'S').charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-brand-surface-muted text-brand-navy-800 border border-brand-surface-border">
                      {selectedApp.applicationNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        selectedApp.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : selectedApp.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200 animate-pulse'
                      }`}
                    >
                      {selectedApp.status === 'PENDING' ? 'Pending Approval' : selectedApp.status}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-brand-navy-950">
                    {selectedApp.fullName}
                  </h3>
                  <p className="text-xs text-brand-navy-500">
                    Applied on {new Date(selectedApp.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowReviewModal(false);
                  setSelectedApp(null);
                }}
                className="p-1 rounded-lg text-brand-navy-400 hover:text-brand-navy-700 hover:bg-brand-surface-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Applicant Information Grid */}
            <div className="mb-5 p-4 rounded-xl bg-brand-surface-muted/50 border border-brand-surface-border">
              <h4 className="text-xs font-bold text-brand-navy-900 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-brand-gold-600" />
                Applicant Contact & Profile
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Email Address</span>
                  <span className="font-semibold text-brand-navy-900 break-all">{selectedApp.email}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Mobile Phone</span>
                  <span className="font-semibold text-brand-navy-900 font-mono">{selectedApp.phone}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Father's Name</span>
                  <span className="font-semibold text-brand-navy-900">{selectedApp.fatherName || 'Not specified'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Emergency Contact</span>
                  <span className="font-semibold text-brand-navy-900 font-mono">{selectedApp.emergencyContact || 'Not specified'}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Target Exam / Goal</span>
                  <span className="font-semibold text-brand-gold-800">{selectedApp.targetExam || 'General Study / Self Preparation'}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Residential Address</span>
                  <span className="font-semibold text-brand-navy-800">{selectedApp.address || 'Not specified'}</span>
                </div>
              </div>
            </div>

            {/* Submitted Documents & Verification Section */}
            <div className="mb-5">
              <h4 className="text-xs font-bold text-brand-navy-900 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-brand-gold-600" />
                Submitted Documents & Identity Verification (ImageKit)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Student Photo */}
                <div className="p-3 rounded-xl border border-brand-surface-border bg-white text-center hover:border-brand-gold-400 transition-colors">
                  <span className="block text-[11px] font-bold text-brand-navy-800 mb-2">Student Photo / Selfie</span>
                  {selectedApp.photoUrl ? (
                    <div
                      onClick={() => setLightboxImage({ url: selectedApp.photoUrl, title: `${selectedApp.fullName} - Student Photo` })}
                      className="group relative cursor-pointer overflow-hidden rounded-lg bg-brand-surface-muted border border-brand-surface-border aspect-video flex items-center justify-center"
                    >
                      <img
                        src={selectedApp.photoUrl}
                        alt="Student Photo"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                        <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm flex items-center gap-1">
                          Zoom Image
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-xs text-brand-navy-400 italic">No photo provided</div>
                  )}
                </div>

                {/* Front Photo */}
                <div className="p-3 rounded-xl border border-brand-surface-border bg-white text-center hover:border-brand-gold-400 transition-colors">
                  <span className="block text-[11px] font-bold text-brand-navy-800 mb-2">Aadhar Front Side</span>
                  {selectedApp.aadharFrontUrl ? (
                    <div
                      onClick={() => setLightboxImage({ url: selectedApp.aadharFrontUrl, title: `${selectedApp.fullName} - Aadhar Front` })}
                      className="group relative cursor-pointer overflow-hidden rounded-lg bg-brand-surface-muted border border-brand-surface-border aspect-video flex items-center justify-center"
                    >
                      <img
                        src={selectedApp.aadharFrontUrl}
                        alt="Aadhar Front"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                        <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm flex items-center gap-1">
                          Zoom Image
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-xs text-brand-navy-400 italic">No front photo provided</div>
                  )}
                </div>

                {/* Back Photo */}
                <div className="p-3 rounded-xl border border-brand-surface-border bg-white text-center hover:border-brand-gold-400 transition-colors">
                  <span className="block text-[11px] font-bold text-brand-navy-800 mb-2">Aadhar Back Side</span>
                  {selectedApp.aadharBackUrl ? (
                    <div
                      onClick={() => setLightboxImage({ url: selectedApp.aadharBackUrl, title: `${selectedApp.fullName} - Aadhar Back` })}
                      className="group relative cursor-pointer overflow-hidden rounded-lg bg-brand-surface-muted border border-brand-surface-border aspect-video flex items-center justify-center"
                    >
                      <img
                        src={selectedApp.aadharBackUrl}
                        alt="Aadhar Back"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                        <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm flex items-center gap-1">
                          Zoom Image
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-xs text-brand-navy-400 italic">No back photo provided</div>
                  )}
                </div>
              </div>
            </div>

            {/* Approval Form (Only if PENDING) */}
            {selectedApp.status === 'PENDING' ? (
              <form onSubmit={handleConfirmApproveApplication} className="space-y-4 pt-3 border-t border-brand-surface-border text-xs">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                  <span className="font-bold block">Approval & Activation Action:</span>
                  Approving this application will immediately create their Student profile, set their active membership, and send an automated congratulatory email with dashboard access instructions.
                </div>

                {/* Shift Selector */}
                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1.5">
                    Select Member Shift & Plan *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleApprovePlanSelect('day_shift')}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        approveForm.slotType === 'day_shift'
                          ? 'border-brand-gold-500 bg-brand-gold-50/70 font-bold text-brand-navy-950 shadow-soft-sm'
                          : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                      }`}
                    >
                      <span className="block text-xs font-bold">Day Shift</span>
                      <span className="block text-[10px] text-brand-navy-500">7 AM – 8 PM</span>
                      <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹500 / mo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApprovePlanSelect('night_shift')}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        approveForm.slotType === 'night_shift'
                          ? 'border-brand-gold-500 bg-brand-gold-50/70 font-bold text-brand-navy-950 shadow-soft-sm'
                          : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                      }`}
                    >
                      <span className="block text-xs font-bold">Night Shift</span>
                      <span className="block text-[10px] text-brand-navy-500">8 PM – 8 AM</span>
                      <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹600 / mo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApprovePlanSelect('full_day_24h')}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        approveForm.slotType === 'full_day_24h'
                          ? 'border-brand-gold-500 bg-brand-gold-50/70 font-bold text-brand-navy-950 shadow-soft-sm'
                          : 'border-brand-surface-border bg-white text-brand-navy-700 hover:bg-brand-surface-muted'
                      }`}
                    >
                      <span className="block text-xs font-bold">24 Hours</span>
                      <span className="block text-[10px] text-brand-navy-500">Round the Clock</span>
                      <span className="block text-xs font-bold text-brand-gold-700 mt-0.5">₹800 / mo</span>
                    </button>
                  </div>
                </div>

                {/* Member Joining Date */}
                <div>
                  <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1 flex items-center justify-between">
                    <span>Member Joining Date *</span>
                    <span className="text-[10px] text-brand-gold-700 font-semibold lowercase">previous, today or upcoming allowed</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={approveForm.joiningDate}
                    onChange={(e) => setApproveForm({ ...approveForm, joiningDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold-500 bg-white"
                  />
                  <p className="text-[10px] text-brand-navy-500 mt-1">
                    Monthly billing cycle and attendance eligibility will start from this date. Previous or upcoming dates are both accepted.
                  </p>
                </div>

                {/* Monthly Fee & Initial Payment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                      Monthly Fee (₹) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 font-bold text-brand-navy-400">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        value={approveForm.monthlyFee}
                        onChange={(e) => setApproveForm({ ...approveForm, monthlyFee: e.target.value })}
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                      Initial Payment Collected (₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 font-bold text-brand-navy-400">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={approveForm.initialPayment}
                        onChange={(e) => setApproveForm({ ...approveForm, initialPayment: e.target.value })}
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                      />
                    </div>
                    <p className="text-[10px] text-brand-navy-500 mt-1">
                      Excess payment above monthly fee will be credited as Advance.
                    </p>
                  </div>
                </div>

                {/* Payment Method & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={approveForm.paymentMethod}
                      onChange={(e) => setApproveForm({ ...approveForm, paymentMethod: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-900 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI / QR Code</option>
                      <option value="BANK_TRANSFER">Bank Transfer / IMPS</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                      Admin Notes / Remarks
                    </label>
                    <input
                      type="text"
                      value={approveForm.notes}
                      onChange={(e) => setApproveForm({ ...approveForm, notes: e.target.value })}
                      placeholder="e.g. Desk #12 assigned, verified college ID"
                      className="w-full px-3 py-2 rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-brand-gold-500"
                    />
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-brand-surface-border">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectReason('');
                      setShowRejectModal(true);
                    }}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl text-rose-700 hover:bg-rose-50 border border-rose-200 font-bold transition-colors"
                  >
                    Reject Application
                  </button>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      disabled={approvingApp}
                      onClick={() => {
                        setShowReviewModal(false);
                        setSelectedApp(null);
                      }}
                      className="px-4 py-2 rounded-xl text-brand-navy-700 hover:bg-brand-surface-muted font-semibold transition-colors"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={approvingApp}
                      className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-navy-950 hover:bg-brand-navy-900 text-white font-bold transition-all shadow-soft-sm disabled:opacity-50"
                    >
                      {approvingApp ? (
                        <Loader2 className="w-4 h-4 animate-spin text-brand-gold-400" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      )}
                      <span>Approve & Activate Student Portal</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : selectedApp.status === 'APPROVED' ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold block flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Application Approved & Student Active
                  </span>
                  <span className="text-[11px] text-emerald-700 mt-0.5 block">
                    Reviewed on {new Date(selectedApp.reviewedAt).toLocaleDateString('en-IN')}. The student can access their dashboard anytime.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowReviewModal(false);
                    setSelectedApp(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold block flex items-center gap-1.5">
                    <X className="w-4 h-4 text-rose-600" />
                    Application Rejected
                  </span>
                  <span className="text-[11px] text-rose-700 mt-0.5 block">
                    Reason: {selectedApp.rejectionReason || 'No specific reason entered.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowReviewModal(false);
                    setSelectedApp(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: REJECT APPLICATION */}
      {showRejectModal && selectedApp && (
        <div className="fixed inset-0 z-[110] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-14 pb-8 sm:py-8 bg-brand-navy-950/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative animate-in fade-in zoom-in duration-150">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  <span>Reject Registration Application</span>
                </h3>
                <p className="text-xs text-brand-navy-500 mt-0.5">
                  Applicant: <span className="font-bold text-brand-navy-900">{selectedApp.fullName}</span> ({selectedApp.applicationNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReason('');
                }}
                className="p-1 rounded-lg text-brand-navy-400 hover:text-brand-navy-700 hover:bg-brand-surface-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 mb-4">
              <p className="text-[11px] text-rose-700">
                The applicant will receive an automated email notice explaining why their admission could not be approved at this time.
              </p>
            </div>

            <form onSubmit={handleConfirmRejectApplication} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-brand-navy-800 uppercase tracking-wider mb-1">
                  Reason for Rejection *
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Incomplete Aadhar document, seats full for selected shift, etc."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-brand-surface-border text-brand-navy-950 font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-brand-surface-border">
                <button
                  type="button"
                  disabled={rejectingApp}
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectReason('');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-brand-navy-700 hover:bg-brand-surface-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rejectingApp}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-soft-sm disabled:opacity-50"
                >
                  {rejectingApp && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Rejection</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VIEW FULL STUDENT PROFILE & IDENTITY DOCUMENTS */}
      {showStudentProfileModal && selectedStudentProfile && (
        <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-10 pb-8 sm:py-8 bg-brand-navy-950/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-brand-surface-border mb-4">
              <div className="flex items-center gap-3">
                {selectedStudentProfile.userId?.picture ? (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        url: selectedStudentProfile.userId.picture,
                        title: `${selectedStudentProfile.userId?.name} - Photo`,
                      })
                    }
                    className="w-14 h-14 min-w-[56px] min-h-[56px] max-w-[56px] max-h-[56px] rounded-xl overflow-hidden border border-brand-surface-border shrink-0 hover:ring-2 hover:ring-brand-gold-500 transition-all shadow-soft-sm group relative bg-brand-surface-muted"
                    title="Click to zoom photo"
                  >
                    <img
                      src={selectedStudentProfile.userId.picture}
                      alt="Student"
                      className="w-14 h-14 object-cover"
                    />
                    <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <ZoomIn className="w-4 h-4 text-white" />
                    </div>
                  </button>
                ) : (
                  <div className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-xl bg-brand-surface-muted border border-brand-surface-border flex items-center justify-center text-brand-navy-400 font-bold shrink-0 text-xl shadow-soft-sm">
                    {(selectedStudentProfile.userId?.name || 'S').charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        selectedStudentProfile.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-100 text-rose-800 border border-rose-200'
                      }`}
                    >
                      {selectedStudentProfile.status === 'active' ? 'Active Member' : 'Inactive Member'}
                    </span>
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-brand-surface-muted text-brand-navy-800 border border-brand-surface-border">
                      {selectedStudentProfile.planName}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-brand-navy-950">
                    {selectedStudentProfile.userId?.name || 'Student Member'}
                  </h3>
                  <p className="text-xs text-brand-navy-500">
                    Admission Date: {new Date(selectedStudentProfile.joiningDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowStudentProfileModal(false);
                  setSelectedStudentProfile(null);
                }}
                className="p-1 rounded-lg text-brand-navy-400 hover:text-brand-navy-700 hover:bg-brand-surface-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Contact & Plan Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-brand-surface-muted/60 border border-brand-surface-border mb-4 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Monthly Fee</span>
                <span className="font-bold text-brand-navy-950 text-sm">
                  ₹{(selectedStudentProfile.monthlyFeeInPaise / 100).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Shift Timings</span>
                <span className="font-semibold text-brand-navy-900 block truncate" title={selectedStudentProfile.shiftTimings}>
                  {selectedStudentProfile.shiftTimings}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Student Mobile</span>
                {selectedStudentProfile.userId?.phone ? (
                  <a
                    href={`tel:${selectedStudentProfile.userId.phone}`}
                    className="font-bold text-brand-gold-700 hover:underline font-mono"
                  >
                    {selectedStudentProfile.userId.phone}
                  </a>
                ) : (
                  <span className="text-brand-navy-400 italic">Not set</span>
                )}
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Fee Status</span>
                {selectedStudentProfile.billingSummary?.isAdvancePaid ? (
                  <span className="text-[11px] font-bold text-purple-700">✓ Advance Paid</span>
                ) : selectedStudentProfile.billingSummary?.totalDuePaise > 0 ? (
                  <span className="text-[11px] font-bold text-rose-700">
                    Due ₹{(selectedStudentProfile.billingSummary.totalDuePaise / 100).toLocaleString('en-IN')}
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-700">✓ Cleared</span>
                )}
              </div>
            </div>

            {/* Personal & Family Information */}
            <div className="mb-4 p-4 rounded-xl bg-white border border-brand-surface-border shadow-soft-sm">
              <h4 className="text-xs font-bold text-brand-navy-900 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-brand-gold-600" />
                Personal & Family Details
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Student Google Email</span>
                  <span className="font-semibold text-brand-navy-900 break-all">{selectedStudentProfile.userId?.email}</span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Target Exam / Goal</span>
                  <span className="font-semibold text-brand-gold-800">
                    {selectedStudentProfile.userId?.targetExam || 'General Self-Study'}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-brand-surface-muted/40 border border-brand-surface-border">
                  <span className="text-[10px] uppercase font-bold text-brand-navy-500 block">Father's Name</span>
                  <span className="font-bold text-brand-navy-950 text-sm">
                    {selectedStudentProfile.userId?.fatherName || 'Not recorded'}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-brand-surface-muted/40 border border-brand-surface-border">
                  <span className="text-[10px] uppercase font-bold text-brand-navy-500 block">Father / Emergency Contact</span>
                  {selectedStudentProfile.userId?.emergencyContact ? (
                    <a
                      href={`tel:${selectedStudentProfile.userId.emergencyContact}`}
                      className="font-bold text-brand-gold-700 hover:underline flex items-center gap-1 text-sm font-mono mt-0.5"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{selectedStudentProfile.userId.emergencyContact}</span>
                    </a>
                  ) : (
                    <span className="text-brand-navy-400 italic">Not recorded</span>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <span className="text-[10px] uppercase font-bold text-brand-navy-400 block">Residential Address</span>
                  <span className="font-medium text-brand-navy-800">
                    {selectedStudentProfile.userId?.address || 'Not recorded'}
                  </span>
                </div>
              </div>
            </div>

            {/* Submitted Documents & Identity Proofs (ImageKit) */}
            <div className="mb-4">
              <h4 className="text-xs font-bold text-brand-navy-900 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-brand-gold-600" />
                Identity Proof Documents (ImageKit Verified)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Student Photo */}
                <div className="p-3 rounded-xl border border-brand-surface-border bg-white text-center hover:border-brand-gold-400 transition-colors">
                  <span className="block text-[11px] font-bold text-brand-navy-800 mb-2">Student Photo</span>
                  {selectedStudentProfile.userId?.picture ? (
                    <div
                      onClick={() =>
                        setLightboxImage({
                          url: selectedStudentProfile.userId.picture,
                          title: `${selectedStudentProfile.userId?.name} - Photo`,
                        })
                      }
                      className="group relative cursor-pointer overflow-hidden rounded-lg bg-brand-surface-muted border border-brand-surface-border aspect-square flex items-center justify-center"
                    >
                      <img
                        src={selectedStudentProfile.userId.picture}
                        alt="Student Photo"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                        <span className="px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-sm flex items-center gap-1 text-[11px]">
                          Zoom
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-xs text-brand-navy-400 italic">No photo uploaded</div>
                  )}
                </div>

                {/* Aadhar Front Side */}
                <div className="p-3 rounded-xl border border-brand-surface-border bg-white text-center hover:border-brand-gold-400 transition-colors">
                  <span className="block text-[11px] font-bold text-brand-navy-800 mb-2">Aadhar Front Side</span>
                  {selectedStudentProfile.userId?.aadharFrontUrl ? (
                    <div
                      onClick={() =>
                        setLightboxImage({
                          url: selectedStudentProfile.userId.aadharFrontUrl,
                          title: `${selectedStudentProfile.userId?.name} - Aadhar Front`,
                        })
                      }
                      className="group relative cursor-pointer overflow-hidden rounded-lg bg-brand-surface-muted border border-brand-surface-border aspect-video flex items-center justify-center"
                    >
                      <img
                        src={selectedStudentProfile.userId.aadharFrontUrl}
                        alt="Aadhar Front"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                        <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm flex items-center gap-1">
                          Zoom Image
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-xs text-brand-navy-400 italic">No front photo uploaded</div>
                  )}
                </div>

                {/* Aadhar Back Side */}
                <div className="p-3 rounded-xl border border-brand-surface-border bg-white text-center hover:border-brand-gold-400 transition-colors">
                  <span className="block text-[11px] font-bold text-brand-navy-800 mb-2">Aadhar Back Side</span>
                  {selectedStudentProfile.userId?.aadharBackUrl ? (
                    <div
                      onClick={() =>
                        setLightboxImage({
                          url: selectedStudentProfile.userId.aadharBackUrl,
                          title: `${selectedStudentProfile.userId?.name} - Aadhar Back`,
                        })
                      }
                      className="group relative cursor-pointer overflow-hidden rounded-lg bg-brand-surface-muted border border-brand-surface-border aspect-video flex items-center justify-center"
                    >
                      <img
                        src={selectedStudentProfile.userId.aadharBackUrl}
                        alt="Aadhar Back"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-brand-navy-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                        <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm flex items-center gap-1">
                          Zoom Image
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-xs text-brand-navy-400 italic">No back photo uploaded</div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-brand-surface-border">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-brand-navy-800 hover:bg-brand-surface-muted border border-brand-surface-border flex items-center gap-1.5 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Profile</span>
              </button>

              <div className="flex items-center gap-2">
                {selectedStudentProfile.status !== 'active' && (
                  <button
                    type="button"
                    disabled={reactivatingId === selectedStudentProfile._id}
                    onClick={async () => {
                      await handleReactivate(selectedStudentProfile._id, selectedStudentProfile.userId?.name);
                      setSelectedStudentProfile((prev) => (prev ? { ...prev, status: 'active' } : null));
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors shadow-soft-sm disabled:opacity-50"
                  >
                    {reactivatingId === selectedStudentProfile._id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                    )}
                    <span>Reactivate Student (सक्रिय करें)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowStudentProfileModal(false);
                    setSelectedStudentProfile(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-brand-navy-950 hover:bg-brand-navy-900 text-white transition-colors shadow-soft-sm"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX MODAL: FULLSCREEN AADHAR PHOTO ZOOM */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center p-4 bg-black/90 backdrop-blur-md cursor-pointer animate-in fade-in duration-150"
        >
          <div className="w-full max-w-4xl flex items-center justify-between text-white text-xs font-bold mb-3 px-2">
            <span>{lightboxImage.title || 'Document Inspection'}</span>
            <div className="flex items-center gap-2">
              <a
                href={lightboxImage.url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="px-2.5 py-1 rounded bg-white/20 hover:bg-white/30 text-white transition-colors"
              >
                Open Full Original
              </a>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1 rounded bg-white/20 hover:bg-white/30 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-[92vw] overflow-hidden rounded-xl border border-white/20 shadow-2xl bg-black flex items-center justify-center"
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title || 'Document Preview'}
              className="max-h-[82vh] max-w-[92vw] object-contain"
            />
          </div>
        </div>
      )}

      {/* MODAL: EMAIL PREVIEW & INSPECTOR */}
      {showEmailPreviewModal && selectedEmailLog && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-brand-navy-950/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-brand-surface-border my-auto relative max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-brand-surface-border shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-brand-navy-950">
                    Email Delivery Preview & Inspector
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      selectedEmailLog.status === 'SENT'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-100 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {selectedEmailLog.status === 'SENT' ? 'Delivered' : 'Failed'}
                  </span>
                </div>
                <p className="text-xs text-brand-navy-500 mt-0.5">
                  To: <span className="font-bold text-brand-navy-950">{selectedEmailLog.recipientName || 'Student'}</span> &lt;{selectedEmailLog.recipientEmail}&gt;
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowEmailPreviewModal(false);
                  setSelectedEmailLog(null);
                }}
                className="p-1 rounded-lg text-brand-navy-400 hover:text-brand-navy-700 hover:bg-brand-surface-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Email Meta Info Strip */}
            <div className="bg-brand-surface-muted/60 p-3 rounded-xl border border-brand-surface-border text-xs space-y-1.5 my-3 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-brand-navy-500 font-semibold">Subject:</span>
                <span className="font-bold text-brand-navy-950 text-right">{selectedEmailLog.subject}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-brand-navy-500 font-semibold">Date Sent (IST):</span>
                <span className="font-mono text-brand-navy-800">
                  {new Date(selectedEmailLog.sentAt || selectedEmailLog.createdAt).toLocaleString('en-IN')}
                </span>
              </div>
              {selectedEmailLog.error && (
                <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold">
                  ⚠️ Error: {selectedEmailLog.error}
                </div>
              )}
            </div>

            {/* Rendered HTML Body Preview */}
            <div className="flex-1 overflow-y-auto border border-brand-surface-border rounded-xl p-4 bg-slate-50 min-h-[250px]">
              {selectedEmailLog.htmlContent ? (
                <div
                  className="prose prose-sm max-w-none text-brand-navy-950 bg-white p-4 rounded-lg shadow-soft-sm"
                  dangerouslySetInnerHTML={{ __html: selectedEmailLog.htmlContent }}
                />
              ) : (
                <pre className="text-xs font-mono text-brand-navy-800 whitespace-pre-wrap">
                  {selectedEmailLog.textContent || 'No body content available.'}
                </pre>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-brand-surface-border mt-3 shrink-0">
              <button
                type="button"
                onClick={() => handleResendEmail(selectedEmailLog._id)}
                disabled={resendingEmailId === selectedEmailLog._id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-brand-navy-950 text-white hover:bg-brand-navy-900 transition-colors shadow-soft-sm disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resendingEmailId === selectedEmailLog._id ? 'animate-spin text-brand-gold-400' : ''}`} />
                <span>Resend This Email</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowEmailPreviewModal(false);
                  setSelectedEmailLog(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-brand-surface-muted hover:bg-brand-surface-border text-brand-navy-800 transition-colors"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

