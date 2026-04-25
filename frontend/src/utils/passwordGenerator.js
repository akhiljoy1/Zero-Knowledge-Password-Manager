/**
 * passwordGenerator.js
 * Secure password generation using Web Crypto API.
 */

export const generatePassword = (options = {}) => {
  const {
    length = 16,
    includeUppercase = true,
    includeLowercase = true,
    includeNumbers = true,
    includeSymbols = true,
  } = options;

  const charSets = {
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    numbers:   '0123456789',
    symbols:   '!@#$%^&*()-_=+',
  };

  let allChars = '';
  let guaranteed = [];

  if (includeUppercase) {
    allChars += charSets.uppercase;
    guaranteed.push(getRandomChar(charSets.uppercase));
  }
  if (includeLowercase) {
    allChars += charSets.lowercase;
    guaranteed.push(getRandomChar(charSets.lowercase));
  }
  if (includeNumbers) {
    allChars += charSets.numbers;
    guaranteed.push(getRandomChar(charSets.numbers));
  }
  if (includeSymbols) {
    allChars += charSets.symbols;
    guaranteed.push(getRandomChar(charSets.symbols));
  }

  if (allChars === '') return '';

  const remainingLength = length - guaranteed.length;
  const result = [...guaranteed];

  const randomValues = new Uint32Array(remainingLength);
  crypto.getRandomValues(randomValues);

  for (let i = 0; i < remainingLength; i++) {
    result.push(allChars[randomValues[i] % allChars.length]);
  }

  // Shuffle the result to ensure guaranteed chars aren't always at the start
  return shuffle(result).join('');
};

const getRandomChar = (charSet) => {
  const randomValue = new Uint32Array(1);
  crypto.getRandomValues(randomValue);
  return charSet[randomValue[0] % charSet.length];
};

const shuffle = (array) => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const randomValue = new Uint32Array(1);
    crypto.getRandomValues(randomValue);
    const j = randomValue[0] % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const getPasswordStrength = (password) => {
  if (!password) return { score: 0, label: 'None', color: '#e2e8f0' };

  let score = 0;
  if (password.length > 8) score += 1;
  if (password.length > 12) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 8) return { score: 1, label: 'Weak', color: 'var(--brand-danger)' };
  if (score < 4) return { score: 2, label: 'Fair', color: 'var(--brand-warning)' };
  if (score < 6) return { score: 3, label: 'Good', color: 'var(--brand-primary)' };
  return { score: 4, label: 'Strong', color: 'var(--brand-success)' };
};
