/**
 * Formats numbers into PKR Currency (e.g. 48.5M, 25.0M or Rs 48,500,000)
 */
export const formatCurrency = (amount) => {
  if (amount === null || amount === undefined || amount === '') {
    return 'N/A';
  }

  // If amount is a string, check if it is purely numeric or textual (e.g. "pkr_under_15_million")
  if (typeof amount === 'string') {
    const trimmed = amount.trim();
    if (!trimmed) return 'N/A';

    // Pure number string like "25000000" or "1500000.5"
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      amount = parseFloat(trimmed);
    } else {
      // Return textual/custom budget string exactly as written
      return trimmed;
    }
  }

  if (typeof amount === 'number' && !isNaN(amount)) {
    if (amount >= 10000000) {
      return `PKR ${(amount / 10000000).toFixed(1)} Cr`; // Crore
    } else if (amount >= 100000) {
      return `PKR ${(amount / 100000).toFixed(1)} Lac`; // Lac
    }

    return new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency: 'PKR',
      maximumFractionDigits: 0
    }).format(amount);
  }

  return String(amount);
};

/**
 * Formats date into readable string like "Sep 12, 2026"
 */
export const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'N/A';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(date);
};

/**
 * Return status badge CSS styling classes
 */
export const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'NEW':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'CONTACTED':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'QUALIFIED':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'IN_PROGRESS':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'CLOSED_WON':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'CLOSED_LOST':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};
