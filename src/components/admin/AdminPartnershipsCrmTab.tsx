'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  Search,
  Eye,
  Edit,
  Trash2,
  Plus,
  MapPin,
  Phone,
  Mail,
  User,
  X,
  RefreshCw,
  FileSignature
} from 'lucide-react';
import { Partnership } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { toSafeExternalUrl } from '@/lib/safe-url';
import { formatPartnershipTypeLabel } from '@/lib/b2b-catalog';
import { alignmentStateMeta } from '@/lib/b2b-alignment-shared';

export interface CrmProvisionedCredentials {
  companyName: string;
  agencyCode: string;
  email: string;
  temporaryPassword: string | null;
  agreementNo: string | null;
  inviteMessage: string;
  whatsappInviteUrl: string | null;
}

interface AdminPartnershipsCrmTabProps {
  onApproved?: (creds: CrmProvisionedCredentials | null) => void;
  onSynced?: () => void;
  onOpenAgreementsTab?: () => void;
}

const AdminPartnershipsCrmTab = ({
  onApproved,
  onSynced,
  onOpenAgreementsTab,
}: AdminPartnershipsCrmTabProps) => {
  const { authenticatedFetch } = useAuth();
  const [partnerships, setPartnerships] = useState<Partnership[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [debouncedCountry, setDebouncedCountry] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [selectedPartnership, setSelectedPartnership] = useState<Partnership | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPartnership, setEditingPartnership] = useState<Partnership | null>(null);
  const [createForm, setCreateForm] = useState({
    companyName: '',
    businessType: 'individual',
    contactPerson: '',
    email: '',
    phone: '',
    partnershipType: 'individual_agent',
    status: 'pending',
    priority: 'medium',
    // Required fields
    yearsInBusiness: 0,
    address: '',
    city: '',
    state: '',
    country: '',
    postalCode: '',
    currentClients: 0,
    monthlyTarget: 0,
    experience: '',
    investmentCapacity: '',
    expectedCommission: '',
    localNetwork: '',
    motivation: '',
    expectations: ''
  });
  const [editForm, setEditForm] = useState({
    companyName: '',
    businessType: 'individual',
    contactPerson: '',
    email: '',
    phone: '',
    partnershipType: 'individual_agent',
    status: 'pending',
    priority: 'medium',
    // Required fields
    yearsInBusiness: 0,
    address: '',
    city: '',
    state: '',
    country: '',
    postalCode: '',
    currentClients: 0,
    monthlyTarget: 0,
    experience: '',
    investmentCapacity: '',
    expectedCommission: '',
    localNetwork: '',
    motivation: '',
    expectations: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({
    statusCounts: [] as Array<{ id: string; count: number }>,
    typeCounts: [] as Array<{ id: string; count: number }>
  });

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleApproveAndSendMou = async (partnership: Partnership) => {
    setApprovingId(partnership.id);
    try {
      const response = await authenticatedFetch('/api/admin/b2b/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partnershipId: partnership.id,
          action: 'APPROVE',
          sendAgreement: true,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.ok) {
        onApproved?.(data.credentials || null);
        showMessage(
          'success',
          `Approved ${partnership.companyName || partnership.contactPerson} & dispatched Portal MOU ${data.credentials?.agreementNo || ''}.`
        );
        fetchPartnerships();
      } else {
        showMessage('error', data.error || 'Failed to approve partner and dispatch MOU.');
      }
    } catch (error) {
      console.error('Error approving partner for B2B portal:', error);
      showMessage('error', 'Failed to approve partner and dispatch MOU. Please retry.');
    } finally {
      setApprovingId(null);
    }
  };

  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800',
    under_review: 'bg-blue-100 text-blue-800',
    approved: 'bg-green-100 text-green-800',
    active: 'bg-emerald-100 text-emerald-800',
    rejected: 'bg-red-100 text-red-800',
    suspended: 'bg-slate-200 text-slate-700',
    on_hold: 'bg-gray-100 text-gray-800'
  };

  const priorityColors = {
    low: 'bg-gray-100 text-gray-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-red-100 text-red-800',
    urgent: 'bg-purple-100 text-purple-800',
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setDebouncedCountry(countryFilter.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm, countryFilter]);

  const fetchPartnerships = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '10'
      });

      if (statusFilter) params.append('status', statusFilter);
      if (typeFilter) params.append('partnershipType', typeFilter);
      if (debouncedCountry) params.append('country', debouncedCountry);
      if (priorityFilter) params.append('priority', priorityFilter);
      if (debouncedSearch) params.append('search', debouncedSearch);

      // Use authenticated fetch with automatic token refresh
      const response = await authenticatedFetch(`/api/admin/partnerships?${params}`);
      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setPartnerships(Array.isArray(data.partnerships) ? data.partnerships : []);
        setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
        setStats(data.stats || { statusCounts: [], typeCounts: [] });
      } else {
        showMessage('error', data.error || data.message || `Failed to load partnerships (${response.status})`);
      }
    } catch (error) {
      console.error('Error fetching partnerships:', error);
      showMessage('error', 'Failed to load partnerships. Please retry.');
    } finally {
      setLoading(false);
    }
  }, [authenticatedFetch, currentPage, statusFilter, typeFilter, debouncedCountry, priorityFilter, debouncedSearch]);

  useEffect(() => {
    fetchPartnerships();
  }, [fetchPartnerships]);

  // Refresh data when page becomes visible (handles tab switching)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchPartnerships();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [fetchPartnerships]);

  const handleStatusUpdate = async (id: string, newStatus: string) => {
    try {
      const response = await authenticatedFetch(`/api/admin/partnerships/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        if (data.credentials) {
          onApproved?.(data.credentials);
          showMessage(
            'success',
            `Status updated & synced to B2B Portal (${data.credentials.agencyCode}).`,
          );
        } else {
          onSynced?.();
        }
        fetchPartnerships();
      } else {
        showMessage('error', `Failed to update status: ${data.error || data.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error updating status:', error);
      showMessage('error', 'Failed to update status. Please try again.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this partnership? This action cannot be undone.')) return;

    try {
      const response = await authenticatedFetch(`/api/admin/partnerships/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        // Show success message
        showMessage('success', 'Partnership deleted and synced with B2B Portal!');
        onSynced?.();
        fetchPartnerships();
      } else {
        const errorData = await response.json().catch(() => ({}));
        showMessage('error', `Failed to delete partnership: ${errorData.error || errorData.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error deleting partnership:', error);
      showMessage('error', 'Failed to delete partnership. Please try again.');
    }
  };

  const clearFilters = () => {
    setStatusFilter('');
    setTypeFilter('');
    setCountryFilter('');
    setPriorityFilter('');
    setSearchTerm('');
    setCurrentPage(1);
  };

  const handleCreatePartnership = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const response = await authenticatedFetch('/api/admin/partnerships', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(createForm),
      });

      const createData = await response.json().catch(() => ({}));
      if (response.ok) {
        if (createData.credentials) {
          onApproved?.(createData.credentials);
          showMessage(
            'success',
            `Partnership created & provisioned in B2B Portal (${createData.credentials.agencyCode})!`,
          );
        } else {
          showMessage('success', 'Partnership created & mirrored to B2B Portal!');
          onSynced?.();
        }
        setShowCreateModal(false);
        setCreateForm({
          companyName: '',
          businessType: 'individual',
          contactPerson: '',
          email: '',
          phone: '',
          partnershipType: 'individual_agent',
          status: 'pending',
          priority: 'medium',
          yearsInBusiness: 0,
          address: '',
          city: '',
          state: '',
          country: '',
          postalCode: '',
          currentClients: 0,
          monthlyTarget: 0,
          experience: '',
          investmentCapacity: '',
          expectedCommission: '',
          localNetwork: '',
          motivation: '',
          expectations: ''
        });
        fetchPartnerships();
      } else {
        showMessage('error', `Failed to create partnership: ${createData.error || createData.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error creating partnership:', error);
      showMessage('error', 'Failed to create partnership. Please try again.');
    }
  };

  const handleEditPartnership = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingPartnership) return;

    try {
      const response = await authenticatedFetch(`/api/admin/partnerships/${editingPartnership.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editForm),
      });

      const updateData = await response.json().catch(() => ({}));
      if (response.ok) {
        if (updateData.credentials) {
          onApproved?.(updateData.credentials);
          showMessage(
            'success',
            `Partnership updated & provisioned in B2B Portal (${updateData.credentials.agencyCode})!`,
          );
        } else {
          showMessage('success', 'Partnership updated & synced with B2B Portal!');
          onSynced?.();
        }
        setShowEditModal(false);
        setEditingPartnership(null);
        fetchPartnerships();
      } else {
        showMessage('error', `Failed to update partnership: ${updateData.error || updateData.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error updating partnership:', error);
      showMessage('error', 'Failed to update partnership. Please try again.');
    }
  };

  const openEditModal = (partnership: Partnership) => {
    setEditingPartnership(partnership);
    setEditForm({
      companyName: partnership.companyName || '',
      businessType: partnership.businessType,
      contactPerson: partnership.contactPerson,
      email: partnership.email,
      phone: partnership.phone,
      partnershipType: partnership.partnershipType,
      status: partnership.status,
      priority: partnership.priority,
      yearsInBusiness: partnership.yearsInBusiness || 0,
      address: partnership.address || '',
      city: partnership.city || '',
      state: partnership.state || '',
      country: partnership.country || '',
      postalCode: partnership.postalCode || '',
      currentClients: partnership.currentClients || 0,
      monthlyTarget: partnership.monthlyTarget || 0,
      experience: partnership.experience || '',
      investmentCapacity: partnership.investmentCapacity || '',
      expectedCommission: partnership.expectedCommission || '',
      localNetwork: partnership.localNetwork || '',
      motivation: partnership.motivation || '',
      expectations: partnership.expectations || ''
    });
    setShowEditModal(true);
  };

  return (
    <div className="space-y-5">
      {/* Message Display */}
      {message && (
        <div className={`p-3 sm:p-4 rounded-xl ${message.type === 'success'
          ? 'bg-emerald-50 border border-emerald-300 text-emerald-800'
          : 'bg-rose-50 border border-rose-300 text-rose-800'
          }`}>
          <div className="flex justify-between items-center">
            <span className="text-xs sm:text-sm font-medium">{message.text}</span>
            <button
              onClick={() => setMessage(null)}
              className="ml-4 text-lg font-bold touch-manipulation"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Compact CRM Directory Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
        <div>
          <h3 className="font-heading text-base font-bold text-slate-900">CRM Partnerships Directory</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Search, filter, manually create, edit, or delete institutional &amp; agent partnership records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchPartnerships}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#0c2e49]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Partnership</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {stats.statusCounts.map((stat) => (
          <motion.div
            key={stat.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white p-6 rounded-lg shadow-sm border border-gray-200"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 capitalize">
                  {stat.id.replace('_', ' ')}
                </p>
                <p className="text-2xl font-bold text-gray-900">{stat.count}</p>
              </div>
              <div className={`p-3 rounded-full ${statusColors[stat.id as keyof typeof statusColors] || 'bg-gray-100'}`}>
                <Building2 className="w-6 h-6" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Search partnerships..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="active">Active</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
            <option value="on_hold">On Hold</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">All Types</option>
            <option value="b2b_china_desk">B2B · China Admissions Desk</option>
            <option value="b2b_malaysia_desk">B2B · Malaysia EMGS Desk</option>
            <option value="b2b_multi_destination">B2B · Multi-Destination Desk</option>
            <option value="b2b_institutional">B2B · Institutional / School</option>
            <option value="individual_agent">Individual Agent</option>
            <option value="company">Company</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">All Priority</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <input
            type="text"
            placeholder="Country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />

          <button
            onClick={clearFilters}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-center space-x-2"
          >
            <X className="w-4 h-4" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Partnerships Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Company
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contact
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  B2B Portal
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Priority
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Submitted
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <div className="flex items-center justify-center space-x-2">
                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                      <span>Loading partnerships...</span>
                    </div>
                  </td>
                </tr>
              ) : partnerships.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                    No partnerships found
                  </td>
                </tr>
              ) : (
                partnerships.map((partnership) => (
                  <motion.tr
                    key={partnership.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hover:bg-gray-50"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {partnership.companyName || 'No Company Name'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {partnership.businessType}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {partnership.contactPerson}
                        </div>
                        <div className="text-sm text-gray-500">
                          {partnership.email}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-900">
                        {formatPartnershipTypeLabel(partnership.partnershipType)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <select
                        value={partnership.status}
                        onChange={(e) => handleStatusUpdate(partnership.id, e.target.value)}
                        className={`text-xs font-medium px-2 py-1 rounded-full border-0 ${statusColors[partnership.status as keyof typeof statusColors] || 'bg-gray-100 text-gray-800'}`}
                      >
                        <option value="pending">Pending</option>
                        <option value="under_review">Under Review</option>
                        <option value="approved">Approved</option>
                        <option value="active">Active</option>
                        <option value="rejected">Rejected</option>
                        <option value="suspended">Suspended</option>
                        <option value="on_hold">On Hold</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {partnership.portalLink ? (() => {
                        const badge = alignmentStateMeta(partnership.portalLink.alignmentState);
                        return (
                          <div>
                            <span className={`inline-flex px-2 py-0.5 text-[11px] font-bold rounded-full ${badge.badgeClass}`}>
                              {badge.label}
                            </span>
                            {partnership.portalLink.agencyCode && (
                              <div className="mt-1 font-mono text-[11px] font-bold text-[#0f3a5c]">
                                {partnership.portalLink.agencyCode}
                                {partnership.portalLink.latestAgreementNo
                                  ? ` · ${partnership.portalLink.latestAgreementNo}`
                                  : ''}
                              </div>
                            )}
                            {partnership.portalLink.trackerFiles > 0 && (
                              <div className="text-[10.5px] text-indigo-700 font-medium">
                                {partnership.portalLink.trackerFiles} tracker file(s)
                              </div>
                            )}
                          </div>
                        );
                      })() : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${priorityColors[partnership.priority as keyof typeof priorityColors] || 'bg-gray-100 text-gray-800'}`}>
                        {partnership.priority}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700" title={String(partnership.createdAt)}>
                      <div className="font-medium text-gray-900 tabular-nums">
                        {new Date(partnership.createdAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="text-xs text-gray-500 tabular-nums">
                        {new Date(partnership.createdAt).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        {(partnership.status === 'pending' || partnership.status === 'under_review') && (
                          <button
                            onClick={() => handleApproveAndSendMou(partnership)}
                            disabled={approvingId === partnership.id}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            title="Approve Partner, Create Portal Login & Send B2B Agreement"
                          >
                            <FileSignature className="w-3.5 h-3.5" />
                            <span>{approvingId === partnership.id ? 'Sending...' : 'Approve & Send MOU'}</span>
                          </button>
                        )}
                        {(partnership.status === 'approved' || partnership.status === 'active') &&
                          !partnership.portalLink?.agencyId && (
                            <button
                              onClick={() => handleApproveAndSendMou(partnership)}
                              disabled={approvingId === partnership.id}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                              title="Provision B2B Portal Login & Send Agreement"
                            >
                              <FileSignature className="w-3.5 h-3.5" />
                              <span>{approvingId === partnership.id ? 'Provisioning...' : 'Provision Portal'}</span>
                            </button>
                          )}
                        <button
                          onClick={() => {
                            setSelectedPartnership(partnership);
                            setShowModal(true);
                          }}
                          className="text-blue-600 hover:text-blue-900"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(partnership)}
                          className="text-green-600 hover:text-green-900"
                          title="Edit Partnership"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(partnership.id)}
                          className="text-red-600 hover:text-red-900"
                          title="Delete Partnership"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Page <span className="font-medium">{currentPage}</span> of{' '}
                  <span className="font-medium">{totalPages}</span>
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Partnership Detail Modal */}
      {showModal && selectedPartnership && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Partnership Details
                  <span className="mt-1 block text-xs font-medium text-gray-500 tabular-nums">
                    Submitted:{' '}
                    {new Date(selectedPartnership.createdAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    at{' '}
                    {new Date(selectedPartnership.createdAt).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </span>
                </h2>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-gray-500 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Company Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Company Information</h3>
                  <div className="space-y-2">
                    <div>
                      <span className="font-medium">Company Name:</span> {selectedPartnership.companyName || 'Not provided'}
                    </div>
                    <div>
                      <span className="font-medium">Business Type:</span> {selectedPartnership.businessType}
                    </div>
                    <div>
                      <span className="font-medium">Years in Business:</span> {selectedPartnership.yearsInBusiness}
                    </div>
                    {selectedPartnership.website && (() => {
                      const safeWebsite = toSafeExternalUrl(selectedPartnership.website);
                      return (
                        <div>
                          <span className="font-medium">Website:</span>
                          {safeWebsite ? (
                            <a href={safeWebsite} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline ml-1">
                              {selectedPartnership.website}
                            </a>
                          ) : (
                            <span className="ml-1 text-gray-600">{selectedPartnership.website}</span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Contact Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Contact Information</h3>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <User className="w-4 h-4 text-gray-500" />
                      <span>{selectedPartnership.contactPerson}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Mail className="w-4 h-4 text-gray-500" />
                      <span>{selectedPartnership.email}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Phone className="w-4 h-4 text-gray-500" />
                      <span>{selectedPartnership.phone}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <MapPin className="w-4 h-4 text-gray-500" />
                      <span>{selectedPartnership.city}, {selectedPartnership.country}</span>
                    </div>
                  </div>
                </div>

                {/* Business Details */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Business Details</h3>
                  <div className="space-y-2">
                    <div>
                      <span className="font-medium">Partnership Type:</span>
                      <span className="ml-1">{formatPartnershipTypeLabel(selectedPartnership.partnershipType)}</span>
                    </div>
                    <div>
                      <span className="font-medium">Source:</span> {selectedPartnership.source}
                    </div>
                    {selectedPartnership.businessRegistrationNumber && (
                      <div>
                        <span className="font-medium">Reg / License No:</span> {selectedPartnership.businessRegistrationNumber}
                      </div>
                    )}
                    <div>
                      <span className="font-medium">Current Clients:</span> {selectedPartnership.currentClients}
                    </div>
                    <div>
                      <span className="font-medium">Monthly Target:</span> {selectedPartnership.monthlyTarget}
                    </div>
                    <div>
                      <span className="font-medium">Target Countries:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selectedPartnership.targetCountries.map((country, index) => (
                          <span key={index} className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                            {country}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Financial Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Financial Information</h3>
                  <div className="space-y-2">
                    <div>
                      <span className="font-medium">Investment Capacity:</span> {selectedPartnership.investmentCapacity}
                    </div>
                    <div>
                      <span className="font-medium">Expected Commission:</span> {selectedPartnership.expectedCommission}
                    </div>
                    {selectedPartnership.annualRevenue && (
                      <div>
                        <span className="font-medium">Annual Revenue:</span> {selectedPartnership.annualRevenue}
                      </div>
                    )}
                  </div>
                </div>

                {/* Additional Information */}
                <div className="md:col-span-2 space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Additional Information</h3>
                  <div className="space-y-4">
                    <div>
                      <span className="font-medium">Experience:</span>
                      <p className="mt-1 text-gray-700">{selectedPartnership.experience}</p>
                    </div>
                    <div>
                      <span className="font-medium">Motivation:</span>
                      <p className="mt-1 text-gray-700">{selectedPartnership.motivation}</p>
                    </div>
                    <div>
                      <span className="font-medium">Expectations:</span>
                      <p className="mt-1 text-gray-700">{selectedPartnership.expectations}</p>
                    </div>
                    {selectedPartnership.additionalInfo && (
                      <div>
                        <span className="font-medium">Additional Info:</span>
                        <p className="mt-1 text-gray-700">{selectedPartnership.additionalInfo}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-gray-200 pt-4">
                {(selectedPartnership.status === 'pending' || selectedPartnership.status === 'under_review') && (
                  <button
                    type="button"
                    disabled={approvingId === selectedPartnership.id}
                    onClick={() => {
                      handleApproveAndSendMou(selectedPartnership);
                      setShowModal(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <FileSignature className="h-4 w-4" />
                    <span>Approve &amp; Send Portal MOU</span>
                  </button>
                )}
                {onOpenAgreementsTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      onOpenAgreementsTab();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3a5c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c2e49]"
                  >
                    <span>View Online Agreements Tab →</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Create Partnership Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Create New Partnership
                </h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="text-gray-500 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleCreatePartnership} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Company Name {createForm.businessType !== 'individual' ? '*' : '(optional for individuals)'}
                    </label>
                    <input
                      type="text"
                      value={createForm.companyName}
                      onChange={(e) => setCreateForm({ ...createForm, companyName: e.target.value })}
                      required={createForm.businessType !== 'individual'}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Business Type *
                    </label>
                    <select
                      value={createForm.businessType}
                      onChange={(e) => setCreateForm({ ...createForm, businessType: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    >
                      <option value="individual">Individual</option>
                      <option value="consultancy">Consultancy</option>
                      <option value="agency">Agency</option>
                      <option value="institution">Institution</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Contact Person *
                    </label>
                    <input
                      type="text"
                      value={createForm.contactPerson}
                      onChange={(e) => setCreateForm({ ...createForm, contactPerson: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Phone *
                    </label>
                    <input
                      type="tel"
                      value={createForm.phone}
                      onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Partnership Type *
                    </label>
                    <select
                      value={createForm.partnershipType}
                      onChange={(e) => setCreateForm({ ...createForm, partnershipType: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    >
                      <option value="b2b_china_desk">B2B · China Admissions Desk</option>
                      <option value="b2b_malaysia_desk">B2B · Malaysia EMGS Desk</option>
                      <option value="b2b_multi_destination">B2B · Multi-Destination Desk</option>
                      <option value="b2b_institutional">B2B · Institutional / School</option>
                      <option value="individual_agent">Individual Agent</option>
                      <option value="company">Company</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Years in Business
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={createForm.yearsInBusiness}
                      onChange={(e) => setCreateForm({ ...createForm, yearsInBusiness: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address
                    </label>
                    <input
                      type="text"
                      value={createForm.address}
                      onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={createForm.city}
                      onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      value={createForm.state}
                      onChange={(e) => setCreateForm({ ...createForm, state: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      value={createForm.country}
                      onChange={(e) => setCreateForm({ ...createForm, country: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={createForm.postalCode}
                      onChange={(e) => setCreateForm({ ...createForm, postalCode: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Current Clients
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={createForm.currentClients}
                      onChange={(e) => setCreateForm({ ...createForm, currentClients: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Monthly Target
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={createForm.monthlyTarget}
                      onChange={(e) => setCreateForm({ ...createForm, monthlyTarget: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Investment Capacity
                    </label>
                    <input
                      type="text"
                      value={createForm.investmentCapacity}
                      onChange={(e) => setCreateForm({ ...createForm, investmentCapacity: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Expected Commission
                    </label>
                    <input
                      type="text"
                      value={createForm.expectedCommission}
                      onChange={(e) => setCreateForm({ ...createForm, expectedCommission: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Local Network
                    </label>
                    <input
                      type="text"
                      value={createForm.localNetwork}
                      onChange={(e) => setCreateForm({ ...createForm, localNetwork: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      value={createForm.status}
                      onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="pending">Pending</option>
                      <option value="under_review">Under Review</option>
                      <option value="approved">Approved</option>
                      <option value="active">Active</option>
                      <option value="rejected">Rejected</option>
                      <option value="suspended">Suspended</option>
                      <option value="on_hold">On Hold</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Priority
                    </label>
                    <select
                      value={createForm.priority}
                      onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Experience
                    </label>
                    <textarea
                      value={createForm.experience}
                      onChange={(e) => setCreateForm({ ...createForm, experience: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Motivation
                    </label>
                    <textarea
                      value={createForm.motivation}
                      onChange={(e) => setCreateForm({ ...createForm, motivation: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Expectations
                    </label>
                    <textarea
                      value={createForm.expectations}
                      onChange={(e) => setCreateForm({ ...createForm, expectations: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Create Partnership
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}

      {/* Edit Partnership Modal */}
      {showEditModal && editingPartnership && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Edit Partnership
                </h2>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="text-gray-500 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleEditPartnership} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={editForm.companyName}
                      onChange={(e) => setEditForm({ ...editForm, companyName: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Business Type *
                    </label>
                    <select
                      value={editForm.businessType}
                      onChange={(e) => setEditForm({ ...editForm, businessType: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    >
                      <option value="individual">Individual</option>
                      <option value="consultancy">Consultancy</option>
                      <option value="agency">Agency</option>
                      <option value="institution">Institution</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Contact Person *
                    </label>
                    <input
                      type="text"
                      value={editForm.contactPerson}
                      onChange={(e) => setEditForm({ ...editForm, contactPerson: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Phone *
                    </label>
                    <input
                      type="tel"
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Partnership Type *
                    </label>
                    <select
                      value={editForm.partnershipType}
                      onChange={(e) => setEditForm({ ...editForm, partnershipType: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    >
                      <option value="b2b_china_desk">B2B · China Admissions Desk</option>
                      <option value="b2b_malaysia_desk">B2B · Malaysia EMGS Desk</option>
                      <option value="b2b_multi_destination">B2B · Multi-Destination Desk</option>
                      <option value="b2b_institutional">B2B · Institutional / School</option>
                      <option value="individual_agent">Individual Agent</option>
                      <option value="company">Company</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Years in Business
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.yearsInBusiness}
                      onChange={(e) => setEditForm({ ...editForm, yearsInBusiness: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address
                    </label>
                    <input
                      type="text"
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={editForm.city}
                      onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      value={editForm.state}
                      onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      value={editForm.country}
                      onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={editForm.postalCode}
                      onChange={(e) => setEditForm({ ...editForm, postalCode: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Current Clients
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.currentClients}
                      onChange={(e) => setEditForm({ ...editForm, currentClients: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Monthly Target
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.monthlyTarget}
                      onChange={(e) => setEditForm({ ...editForm, monthlyTarget: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Investment Capacity
                    </label>
                    <input
                      type="text"
                      value={editForm.investmentCapacity}
                      onChange={(e) => setEditForm({ ...editForm, investmentCapacity: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Expected Commission
                    </label>
                    <input
                      type="text"
                      value={editForm.expectedCommission}
                      onChange={(e) => setEditForm({ ...editForm, expectedCommission: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Local Network
                    </label>
                    <input
                      type="text"
                      value={editForm.localNetwork}
                      onChange={(e) => setEditForm({ ...editForm, localNetwork: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="pending">Pending</option>
                      <option value="under_review">Under Review</option>
                      <option value="approved">Approved</option>
                      <option value="active">Active</option>
                      <option value="rejected">Rejected</option>
                      <option value="suspended">Suspended</option>
                      <option value="on_hold">On Hold</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Priority
                    </label>
                    <select
                      value={editForm.priority}
                      onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Experience
                    </label>
                    <textarea
                      value={editForm.experience}
                      onChange={(e) => setEditForm({ ...editForm, experience: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Motivation
                    </label>
                    <textarea
                      value={editForm.motivation}
                      onChange={(e) => setEditForm({ ...editForm, motivation: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Expectations
                    </label>
                    <textarea
                      value={editForm.expectations}
                      onChange={(e) => setEditForm({ ...editForm, expectations: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Update Partnership
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default AdminPartnershipsCrmTab;
