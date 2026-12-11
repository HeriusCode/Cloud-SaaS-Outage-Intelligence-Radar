/**
 * Định dạng thời gian ISO sang chuỗi dễ đọc cho NOC Dashboard
 */
export function formatDateTime(value) {
  if (!value) return 'Chưa ghi nhận';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Định dạng giờ ngắn gọn HH:mm:ss cho Header
 */
export function formatTimeShort(value) {
  if (!value) return '--:--:--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Định dạng giờ:phút HH:mm gọn cho trục X biểu đồ
 */
export function formatTimeAxis(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Tính khoảng thời gian tương đối (ví dụ: "2 phút trước")
 */
export function formatRelativeTime(value) {
  if (!value) return 'Chưa kiểm tra';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 60) return `${diffSeconds} giây trước`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ngày trước`;
}

/**
 * Tính thời lượng sự cố dựa trên startedAt và resolvedAt (nếu Backend chưa trả sẵn chuỗi duration)
 */
export function formatDuration(startedAt, resolvedAt, explicitDuration) {
  if (explicitDuration) return explicitDuration;
  if (!startedAt) return 'Không xác định';

  const start = new Date(startedAt);
  const end = resolvedAt ? new Date(resolvedAt) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Không xác định';
  }

  const diffMs = Math.max(0, end.getTime() - start.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  if (totalSeconds < 60) {
    return resolvedAt ? `${totalSeconds} giây` : `${totalSeconds} giây (đang diễn ra)`;
  }

  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return resolvedAt ? `${minutes} phút` : `${minutes} phút (đang diễn ra)`;
  }
  return resolvedAt ? `${hours}h ${minutes}m` : `${hours}h ${minutes}m (đang diễn ra)`;
}
