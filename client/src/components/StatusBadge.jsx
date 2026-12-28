import Icon from './Icon';

export const BOOKING_STATUS = {
  PENDING:            { label: 'Awaiting payment',   tone: 'warning', icon: 'clock' },
  PAYMENT_PROCESSING: { label: 'Processing payment', tone: 'info',    icon: 'clock' },
  CONFIRMED:          { label: 'Confirmed',          tone: 'success', icon: 'check' },
  FAILED:             { label: 'Payment failed',     tone: 'danger',  icon: 'close' },
  EXPIRED:            { label: 'Cancelled',          tone: 'neutral', icon: 'minus' },
};

export const bookingStatus = (status) => BOOKING_STATUS[status] ?? BOOKING_STATUS.PENDING;

export default function StatusBadge({ tone, icon, children }) {
  return (
    <span className={`status-badge tone-${tone}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}
