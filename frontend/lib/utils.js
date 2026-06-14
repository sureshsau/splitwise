// lib/utils.js
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount, symbol = '₹') {
  const num = parseFloat(amount) || 0;
  return `${symbol}${Math.abs(num).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(date, options = {}) {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', ...options,
  });
}

export function formatRelativeTime(date) {
  const now = new Date();
  const then = new Date(date);
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return formatDate(date);
}

export function getInitials(name = '') {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

export function getAvatarColor(name = '') {
  const colors = [
    'from-violet-500 to-purple-600',
    'from-blue-500 to-cyan-600',
    'from-emerald-500 to-teal-600',
    'from-orange-500 to-amber-600',
    'from-rose-500 to-pink-600',
    'from-indigo-500 to-blue-600',
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
}

export function getCategoryIcon(category) {
  const icons = {
    FOOD: '🍔',
    TRANSPORT: '🚗',
    RENT: '🏠',
    UTILITIES: '💡',
    ENTERTAINMENT: '🎬',
    HEALTHCARE: '💊',
    SHOPPING: '🛍️',
    TRAVEL: '✈️',
    EDUCATION: '📚',
    OTHER: '💳',
  };
  return icons[category] || '💳';
}

export function getSplitTypeLabel(type) {
  const labels = {
    EQUAL: 'Split Equally',
    EXACT: 'Exact Amounts',
    PERCENTAGE: 'By Percentage',
    SHARES: 'By Shares',
  };
  return labels[type] || type;
}

export function getStatusColor(status) {
  const map = {
    ACTIVE: 'success',
    DRAFT: 'neutral',
    DISPUTED: 'danger',
    SETTLED: 'info',
    PENDING: 'warning',
    COMMITTED: 'success',
    FULLY_APPROVED: 'success',
    PARTIALLY_APPROVED: 'warning',
    REJECTED: 'danger',
    OPEN: 'danger',
    UNDER_REVIEW: 'warning',
    RESOLVED: 'success',
    IMPORTED: 'success',
    PROCESSING: 'info',
    FAILED: 'danger',
    ERROR: 'danger',
    WARNING: 'warning',
    VALID: 'success',
    DUPLICATE: 'danger',
  };
  return map[status] || 'neutral';
}

export function truncate(str, length = 50) {
  if (!str) return '';
  return str.length > length ? str.slice(0, length) + '...' : str;
}
