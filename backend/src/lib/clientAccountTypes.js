const CLIENT_ACCOUNT_TYPES = [
  'CHEETAH',
  'Cheetah Pip pilot',
  'Cheetah_SocialTrade',
  'Cheetah-Nano',
  'LION',
  'Lion_SocialTrade',
  'Lion-Nano',
  'Nano Matrix',
  'Nano matrix Social Trade',
  'Nano Pip pilot',
];

function normalizeAccountTypeKey(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

const ACCOUNT_TYPE_BY_KEY = new Map(
  CLIENT_ACCOUNT_TYPES.map((accountType) => [normalizeAccountTypeKey(accountType), accountType]),
);

function canonicalAccountType(value) {
  return ACCOUNT_TYPE_BY_KEY.get(normalizeAccountTypeKey(value)) || null;
}

module.exports = { CLIENT_ACCOUNT_TYPES, canonicalAccountType, normalizeAccountTypeKey };
