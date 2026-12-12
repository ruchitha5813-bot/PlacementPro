import React from 'react';

export default function Badge({ children, status, variant, className = '' }) {
  const norm = (status || variant || children || '').toString().toUpperCase();

  let styles = 'bg-slate-100 text-slate-700 border-slate-200';

  if (['ACCEPTED', 'APPROVED', 'SELECTED', 'SUCCESS', 'QUALIFIED', 'ELIGIBLE', 'COMPLETED', 'PRESENT', 'ACTIVE'].includes(norm)) {
    styles = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['PENDING', 'UNDER_REVIEW', 'APPLIED', 'IN_PROGRESS', 'SCHEDULED', 'UPCOMING', 'INVITED'].includes(norm)) {
    styles = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (['REJECTED', 'DECLINED', 'INELIGIBLE', 'FAILED', 'CANCELLED', 'REVOKED', 'ABSENT', 'EXPIRED'].includes(norm)) {
    styles = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (['SHORTLISTED', 'PUBLISHED', 'OFFERED', 'INFO', 'ATTENDED'].includes(norm)) {
    styles = 'bg-blue-50 text-blue-700 border-blue-200';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles} ${className}`}>
      {children}
    </span>
  );
}
