const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const User = sequelize.define('User', {
  id:                { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  role:              { type: DataTypes.ENUM('client', 'support', 'admin'), defaultValue: 'client' },
  firstName:         { type: DataTypes.STRING, allowNull: false },
  lastName:          { type: DataTypes.STRING, allowNull: false },
  mobile:            { type: DataTypes.STRING, allowNull: false, unique: true },
  mobileVerified:    { type: DataTypes.BOOLEAN, defaultValue: false },
  email:             { type: DataTypes.STRING, unique: true },          // set during KYC
  passwordHash:      { type: DataTypes.STRING },                        // set during KYC
  avatarUrl:         DataTypes.STRING,
  flow:              { type: DataTypes.ENUM('existing', 'new') },
  nationalId:        DataTypes.STRING,
  rocoAccountNumber: DataTypes.STRING,
  gender:            { type: DataTypes.ENUM('male', 'female', 'other') },
  birthDate:         DataTypes.DATEONLY,
  country:           DataTypes.STRING,
  address:           DataTypes.TEXT,
  kycStatus:         {
    type: DataTypes.ENUM('not_submitted', 'pending', 'approved', 'rejected'),
    defaultValue: 'not_submitted',
  },
}, { tableName: 'users' });

const OtpCode = sequelize.define('OtpCode', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  mobile:    { type: DataTypes.STRING, allowNull: false },
  code:      { type: DataTypes.STRING, allowNull: false },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  consumed:  { type: DataTypes.BOOLEAN, defaultValue: false },
}, { tableName: 'otp_codes', indexes: [{ fields: ['mobile'] }] });

const Kyc = sequelize.define('Kyc', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  flow:            { type: DataTypes.ENUM('existing', 'new'), allowNull: false },
  data:            { type: DataTypes.JSONB, allowNull: false },
  idCardFront:     DataTypes.STRING,
  idCardBack:      DataTypes.STRING,
  selfieWithId:    DataTypes.STRING,
  status:          { type: DataTypes.ENUM('pending', 'approved', 'rejected'), defaultValue: 'pending' },
  reviewedAt:      DataTypes.DATE,
  rejectionReason: DataTypes.STRING,
}, { tableName: 'kyc_submissions' });

const Ticket = sequelize.define('Ticket', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  category:   { type: DataTypes.ENUM('general', 'technical', 'financial', 'social_trading', 'kyc', 'deposit', 'withdraw', 'other'), defaultValue: 'general' },
  source:     { type: DataTypes.STRING },                                    // 'platform' | 'social_trading' for deposit/withdraw tickets
  subject:    { type: DataTypes.STRING, allowNull: false },
  body:       { type: DataTypes.TEXT, allowNull: false },
  attachment: DataTypes.STRING,
  status:     { type: DataTypes.ENUM('open', 'in_progress', 'escalated_tech', 'resolved', 'closed'), defaultValue: 'open' },
}, { tableName: 'tickets' });

const Wallet = sequelize.define('Wallet', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  network:         { type: DataTypes.ENUM('erc20', 'trc20', 'bep20') },
  address:         { type: DataTypes.STRING },
  platformBalance: { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  notes:           DataTypes.TEXT,
}, { tableName: 'wallets' });

const SocialTradingAccount = sequelize.define('SocialTradingAccount', {
  id:       { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  provider: { type: DataTypes.ENUM('hayati'), defaultValue: 'hayati' },
  status:   { type: DataTypes.ENUM('inactive', 'active', 'suspended'), defaultValue: 'inactive' },
  balance:  { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  pnl:      { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  notes:    DataTypes.TEXT,
}, { tableName: 'social_trading_accounts', indexes: [{ unique: true, fields: ['user_id', 'provider'] }] });

const TicketReply = sequelize.define('TicketReply', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  authorRole: { type: DataTypes.ENUM('client', 'support', 'admin'), allowNull: false },
  body:       { type: DataTypes.TEXT, allowNull: false },
  attachment: DataTypes.STRING,
  internal:   { type: DataTypes.BOOLEAN, defaultValue: false },
}, { tableName: 'ticket_replies' });

const ChatRoom = sequelize.define('ChatRoom', {
  id:     { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  status: { type: DataTypes.ENUM('pending', 'active', 'closed'), defaultValue: 'pending' },
}, { tableName: 'chat_rooms' });

const ChatMessage = sequelize.define('ChatMessage', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  room:       { type: DataTypes.STRING, allowNull: false },
  senderRole: { type: DataTypes.ENUM('client', 'support', 'admin', 'system'), allowNull: false },
  body:       { type: DataTypes.TEXT, allowNull: false },
}, { tableName: 'chat_messages', indexes: [{ fields: ['room'] }] });

const PasswordReset = sequelize.define('PasswordReset', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  token:     { type: DataTypes.STRING(64), allowNull: false, unique: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  used:      { type: DataTypes.BOOLEAN, defaultValue: false },
}, { tableName: 'password_resets', indexes: [{ fields: ['token'] }] });

const AuditLog = sequelize.define('AuditLog', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  action:    { type: DataTypes.STRING, allowNull: false },
  entity:    { type: DataTypes.STRING },       // 'kyc', 'ticket', 'chat', 'user'
  entityId:  { type: DataTypes.STRING },       // ID of the affected record
  details:   { type: DataTypes.JSONB },        // extra context
  ip:        DataTypes.STRING,
}, { tableName: 'audit_logs', updatedAt: false });

AuditLog.belongsTo(User, { foreignKey: 'actorId', as: 'actor' });

// ── Associations ──
User.hasMany(Kyc, { foreignKey: 'userId', as: 'kycSubmissions', onDelete: 'CASCADE' });
Kyc.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Kyc.belongsTo(User, { foreignKey: 'reviewedById', as: 'reviewedBy' });

User.hasMany(Ticket, { foreignKey: 'clientId', as: 'tickets', onDelete: 'CASCADE' });
Ticket.belongsTo(User, { foreignKey: 'clientId', as: 'client' });
Ticket.belongsTo(User, { foreignKey: 'assignedToId', as: 'assignedTo' });
Ticket.hasMany(TicketReply, { foreignKey: 'ticketId', as: 'replies', onDelete: 'CASCADE' });
TicketReply.belongsTo(Ticket, { foreignKey: 'ticketId' });
TicketReply.belongsTo(User, { foreignKey: 'authorId', as: 'author' });

ChatRoom.belongsTo(User, { foreignKey: 'clientId', as: 'client' });
ChatRoom.belongsTo(User, { foreignKey: 'assignedToId', as: 'assignedTo' });
User.hasMany(ChatRoom, { foreignKey: 'clientId', as: 'chatRooms' });

ChatMessage.belongsTo(User, { foreignKey: 'senderId', as: 'sender' });

User.hasMany(PasswordReset, { foreignKey: 'userId', onDelete: 'CASCADE' });
PasswordReset.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasOne(Wallet, { foreignKey: 'userId', as: 'wallet', onDelete: 'CASCADE' });
Wallet.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(SocialTradingAccount, { foreignKey: 'userId', as: 'socialTradingAccounts', onDelete: 'CASCADE' });
SocialTradingAccount.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = { sequelize, User, OtpCode, Kyc, Ticket, TicketReply, ChatRoom, ChatMessage, PasswordReset, AuditLog, Wallet, SocialTradingAccount };
