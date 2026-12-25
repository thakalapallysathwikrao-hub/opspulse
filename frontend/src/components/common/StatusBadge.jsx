import {
  SEVERITY_STYLES,
  INCIDENT_STATUS_STYLES,
  DEPLOYMENT_STATUS_STYLES,
  SERVICE_STATUS_STYLES,
  ENVIRONMENT_STYLES,
} from '../../utils/badges';

const MAP_BY_VARIANT = {
  severity: SEVERITY_STYLES,
  incidentStatus: INCIDENT_STATUS_STYLES,
  deploymentStatus: DEPLOYMENT_STATUS_STYLES,
  serviceStatus: SERVICE_STATUS_STYLES,
  environment: ENVIRONMENT_STYLES,
};

const FALLBACK = {
  bg: 'bg-slate-100',
  text: 'text-slate-700',
  border: 'border-slate-200',
  dot: 'bg-slate-400',
};

const StatusBadge = ({ variant = 'incidentStatus', value, showDot = true, size = 'sm' }) => {
  const styles = MAP_BY_VARIANT[variant]?.[value] || FALLBACK;
  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px] gap-1.5'
      : 'px-2.5 py-0.5 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border whitespace-nowrap ${sizeClass} ${styles.bg} ${styles.text} ${styles.border}`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`} />}
      {value || 'Unknown'}
    </span>
  );
};

export default StatusBadge;
