export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;

export const validateEmail = (value, { required = true } = {}) => {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    return required ? 'Email address is required.' : '';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address (e.g., user@example.com).';
  }
  return '';
};

export const validatePhone = (value, { required = false } = {}) => {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    return required ? 'Phone number is required.' : '';
  }
  if (!PHONE_REGEX.test(trimmed)) {
    return 'Please enter a valid phone number (7–20 digits).';
  }
  return '';
};

export const validateRequired = (value, label = 'This field') => {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    return `${label} is required.`;
  }
  return '';
};

export const validatePassword = (
  value,
  { required = true, minLength = 6, label = 'Password' } = {},
) => {
  const str = String(value || '');
  if (!str) {
    return required ? `${label} is required.` : '';
  }
  if (str.length < minLength) {
    return `${label} must be at least ${minLength} characters long.`;
  }
  return '';
};

