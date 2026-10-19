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
  sessionVersion:    { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  externalClientId:  { type: DataTypes.STRING, unique: true },          // main-platform client ID
  mustVerifyLoginOtp: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  mustChangePassword: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  emergencyImportedAt: DataTypes.DATE,
  emergencyImportBatchId: DataTypes.STRING,
  username:          { type: DataTypes.STRING, unique: true },          // staff-only display handle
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
  purpose:   DataTypes.STRING,
  attemptCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  consumed:  { type: DataTypes.BOOLEAN, defaultValue: false },
}, {
  tableName: 'otp_codes',
  indexes: [
    { fields: ['mobile'] },
    { fields: ['user_id', 'purpose', 'consumed'] },
  ],
});

const AuthRateLimit = sequelize.define('AuthRateLimit', {
  key: { type: DataTypes.STRING(64), primaryKey: true },
  hits: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  resetAt: { type: DataTypes.DATE, allowNull: false },
}, { tableName: 'auth_rate_limits', timestamps: false, indexes: [{ fields: ['reset_at'], name: 'auth_rate_limits_reset_at' }] });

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
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  providerId: { type: DataTypes.UUID, allowNull: false }, // FK → Provider
  status:     { type: DataTypes.ENUM('inactive', 'active', 'suspended'), defaultValue: 'inactive' },
  balance:    { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  pnl:        { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  profitThisMonth:  { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  profitPrevMonth:  { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  feeThisMonth:     { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  feePrevMonth:     { type: DataTypes.DECIMAL(20, 8), defaultValue: 0 },
  copiedPositions:  { type: DataTypes.INTEGER, defaultValue: 0 },
  notes:      DataTypes.TEXT,
}, { tableName: 'social_trading_accounts', indexes: [{ unique: true, fields: ['user_id', 'provider_id'] }] });

const ClientAccount = sequelize.define('ClientAccount', {
  id:                { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  accountType:       { type: DataTypes.STRING, allowNull: false },
  status:            { type: DataTypes.STRING, allowNull: false, defaultValue: 'active' },
  source:            { type: DataTypes.STRING, allowNull: false, defaultValue: 'main_platform_import' },
  sourceAccountType: DataTypes.STRING,
  requestTicketId:   DataTypes.UUID,
  importBatchId:     DataTypes.STRING,
  importedAt:        DataTypes.DATE,
}, {
  tableName: 'client_accounts',
  indexes: [
    { name: 'client_accounts_user_type_unique', unique: true, fields: ['user_id', 'account_type'] },
    { name: 'client_accounts_import_batch_id', fields: ['import_batch_id'] },
    { name: 'client_accounts_request_ticket_id', fields: ['request_ticket_id'] },
  ],
});

const Provider = sequelize.define('Provider', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:            { type: DataTypes.STRING, allowNull: false },
  equity:          { type: DataTypes.INTEGER, defaultValue: 0 },
  return:          { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 }, // %
  maxDrawdown:     { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 }, // %
  totalProfit:     { type: DataTypes.INTEGER, defaultValue: 0 },
  investors:       { type: DataTypes.INTEGER, defaultValue: 0 },
  investorsEquity: { type: DataTypes.INTEGER, defaultValue: 0 },
  ageDays:         { type: DataTypes.INTEGER, defaultValue: 0 },
  performanceFee:  { type: DataTypes.INTEGER, defaultValue: 0 }, // %
  balance:         { type: DataTypes.INTEGER, defaultValue: 0 },
  avgReturn:       { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 }, // %
  winrate:           { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 }, // %
  totalTrades:       { type: DataTypes.INTEGER, defaultValue: 0 },
  profitableTrades:  { type: DataTypes.INTEGER, defaultValue: 0 },
  losingTrades:      { type: DataTypes.INTEGER, defaultValue: 0 },
}, { tableName: 'providers' });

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

const GuestChatSession = sequelize.define('GuestChatSession', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:       { type: DataTypes.STRING(120), allowNull: false },
  email:      { type: DataTypes.STRING(254), allowNull: false },
  mobile:     { type: DataTypes.STRING(40), allowNull: false },
  tokenHash:  { type: DataTypes.STRING(64), allowNull: false, unique: true },
  expiresAt:  { type: DataTypes.DATE, allowNull: false },
  lastSeenAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'guest_chat_sessions',
  indexes: [{ fields: ['email'] }, { fields: ['expires_at'] }],
});

const ChatMessage = sequelize.define('ChatMessage', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  room:       { type: DataTypes.STRING, allowNull: false },
  senderRole: { type: DataTypes.ENUM('client', 'support', 'admin', 'system'), allowNull: false },
  body:       { type: DataTypes.TEXT, allowNull: false },
  attachment:     DataTypes.STRING,
  attachmentName: DataTypes.STRING(255),
  attachmentMime: DataTypes.STRING(100),
  attachmentSize: DataTypes.INTEGER,
}, { tableName: 'chat_messages', indexes: [{ fields: ['room'] }] });

const StaffChatRoom = sequelize.define('StaffChatRoom', {
  id:   { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false },
  kind: { type: DataTypes.STRING, allowNull: false, defaultValue: 'channel' },
  slug: { type: DataTypes.STRING, allowNull: false, unique: true },
}, { tableName: 'staff_chat_rooms' });

const StaffChatMessage = sequelize.define('StaffChatMessage', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  body:            { type: DataTypes.TEXT, allowNull: false },
  replyToId:       DataTypes.UUID,
  editedAt:        DataTypes.DATE,
  contextType:     DataTypes.STRING,
  contextId:       DataTypes.STRING,
  contextSnapshot: DataTypes.JSONB,
}, {
  tableName: 'staff_chat_messages',
  indexes: [{ name: 'staff_chat_messages_room_created_at', fields: ['room_id', 'created_at'] }],
});

const StaffChatRead = sequelize.define('StaffChatRead', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  lastReadAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'staff_chat_reads',
  indexes: [{ name: 'staff_chat_reads_room_user_unique', unique: true, fields: ['room_id', 'user_id'] }],
});

const PasswordReset = sequelize.define('PasswordReset', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  token:     { type: DataTypes.STRING(64), allowNull: false, unique: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  used:      { type: DataTypes.BOOLEAN, defaultValue: false },
}, { tableName: 'password_resets', indexes: [{ fields: ['token'] }] });

const Notification = sequelize.define('Notification', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  type:       { type: DataTypes.STRING, allowNull: false },   // 'ticket' | 'chat' | 'kyc' | 'social_trading'
  title:      { type: DataTypes.STRING, allowNull: false },
  body:       { type: DataTypes.TEXT },
  entityType: { type: DataTypes.STRING },                     // 'ticket' | 'chat_room' | 'kyc' | 'social_trading_account'
  entityId:   { type: DataTypes.STRING },
  link:       { type: DataTypes.STRING },                     // frontend route
  readAt:     { type: DataTypes.DATE },
}, {
  tableName: 'notifications',
  indexes: [
    { fields: ['user_id', 'read_at'] },
    { fields: ['user_id', 'created_at'] },
  ],
});

const Task = sequelize.define('Task', {
  id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  title:         { type: DataTypes.STRING, allowNull: false },
  category:      { type: DataTypes.ENUM('kyc', 'ticket', 'chat', 'social_trading', 'general'), defaultValue: 'general' },
  status:        { type: DataTypes.ENUM('open', 'closed'), defaultValue: 'open' },
  body:          { type: DataTypes.TEXT },
  bodyEditedAt:  { type: DataTypes.DATE },
  closedAt:      { type: DataTypes.DATE },
}, {
  tableName: 'tasks',
  indexes: [
    { fields: ['customer_id'] },
    { fields: ['status'] },
    { fields: ['category'] },
    { fields: ['updated_at'] },
  ],
});

const TaskComment = sequelize.define('TaskComment', {
  id:   { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  body: { type: DataTypes.TEXT, allowNull: false },
}, {
  tableName: 'task_comments',
  updatedAt: false,
  indexes: [{ fields: ['task_id', 'created_at'] }],
});

const TaskBodyRevision = sequelize.define('TaskBodyRevision', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  body:      { type: DataTypes.TEXT },
  editedAt:  { type: DataTypes.DATE },
}, {
  tableName: 'task_body_revisions',
  indexes: [{ fields: ['task_id'] }],
});

const TaskRead = sequelize.define('TaskRead', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  lastSeenAt:  { type: DataTypes.DATE, allowNull: false },
}, {
  tableName: 'task_reads',
  updatedAt: false,
  indexes: [{ unique: true, fields: ['task_id', 'user_id'] }],
});

const PostCategory = sequelize.define('PostCategory', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:        { type: DataTypes.STRING, allowNull: false },
  slug:        { type: DataTypes.STRING, allowNull: false, unique: true },
  description: { type: DataTypes.TEXT },
}, { tableName: 'post_categories', indexes: [{ unique: true, fields: ['slug'] }] });

const PostTag = sequelize.define('PostTag', {
  id:   { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false },
  slug: { type: DataTypes.STRING, allowNull: false, unique: true },
}, { tableName: 'post_tags', indexes: [{ unique: true, fields: ['slug'] }] });

const Post = sequelize.define('Post', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  title:           { type: DataTypes.STRING, allowNull: false },
  slug:            { type: DataTypes.STRING, allowNull: false, unique: true },
  excerpt:         { type: DataTypes.TEXT },
  body:            { type: DataTypes.TEXT },
  type:            { type: DataTypes.ENUM('article', 'guide', 'video', 'glossary'), defaultValue: 'article' },
  status:          { type: DataTypes.ENUM('draft', 'published'), defaultValue: 'draft' },
  featuredImage:   { type: DataTypes.STRING },
  videoUrl:        { type: DataTypes.STRING },
  glossaryTerm:    { type: DataTypes.STRING },
  seoTitle:        { type: DataTypes.STRING },
  seoDescription:  { type: DataTypes.TEXT },
  ogImage:         { type: DataTypes.STRING },
  featured:        { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  publishedAt:     { type: DataTypes.DATE },
}, {
  tableName: 'posts',
  indexes: [
    { unique: true, fields: ['slug'] },
    { fields: ['status'] },
    { fields: ['type'] },
    { fields: ['category_id'] },
    { fields: ['published_at'] },
    { fields: ['featured'] },
  ],
});

const PostTagLink = sequelize.define('PostTagLink', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
}, {
  tableName: 'post_tag_links',
  updatedAt: false,
  indexes: [
    { unique: true, fields: ['post_id', 'tag_id'] },
    { fields: ['tag_id'] },
  ],
});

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
ChatRoom.belongsTo(GuestChatSession, { foreignKey: 'guestSessionId', as: 'guest' });
GuestChatSession.hasMany(ChatRoom, { foreignKey: 'guestSessionId', as: 'chatRooms' });

ChatMessage.belongsTo(User, { foreignKey: 'senderId', as: 'sender' });

StaffChatRoom.hasMany(StaffChatMessage, { foreignKey: 'roomId', as: 'messages', onDelete: 'CASCADE' });
StaffChatMessage.belongsTo(StaffChatRoom, { foreignKey: 'roomId', as: 'room' });
StaffChatMessage.belongsTo(User, { foreignKey: 'senderId', as: 'sender' });
StaffChatMessage.belongsTo(StaffChatMessage, { foreignKey: 'replyToId', as: 'replyTo' });
StaffChatRoom.hasMany(StaffChatRead, { foreignKey: 'roomId', as: 'reads', onDelete: 'CASCADE' });
StaffChatRead.belongsTo(StaffChatRoom, { foreignKey: 'roomId', as: 'room' });
StaffChatRead.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(PasswordReset, { foreignKey: 'userId', onDelete: 'CASCADE' });
PasswordReset.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(OtpCode, { foreignKey: 'userId', as: 'otpCodes', onDelete: 'CASCADE' });
OtpCode.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasOne(Wallet, { foreignKey: 'userId', as: 'wallet', onDelete: 'CASCADE' });
Wallet.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(SocialTradingAccount, { foreignKey: 'userId', as: 'socialTradingAccounts', onDelete: 'CASCADE' });
SocialTradingAccount.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(ClientAccount, { foreignKey: 'userId', as: 'clientAccounts', onDelete: 'CASCADE' });
ClientAccount.belongsTo(User, { foreignKey: 'userId', as: 'user' });
ClientAccount.belongsTo(Ticket, { foreignKey: 'requestTicketId', as: 'requestTicket' });
Ticket.hasOne(ClientAccount, { foreignKey: 'requestTicketId', as: 'accountRequest' });

Provider.hasMany(SocialTradingAccount, { foreignKey: 'providerId', as: 'enrollments' });
SocialTradingAccount.belongsTo(Provider, { foreignKey: 'providerId', as: 'providerRef' });

User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Task.belongsTo(User, { foreignKey: 'customerId',     as: 'customer' });
Task.belongsTo(User, { foreignKey: 'createdById',    as: 'createdBy' });
Task.belongsTo(User, { foreignKey: 'bodyEditedById', as: 'bodyEditedBy' });
Task.belongsTo(User, { foreignKey: 'assignedToId',   as: 'assignedTo' });
Task.belongsTo(User, { foreignKey: 'assignedById',   as: 'assignedBy' });
Task.hasMany(TaskComment, { foreignKey: 'taskId', as: 'comments', onDelete: 'CASCADE' });
TaskComment.belongsTo(Task, { foreignKey: 'taskId' });
TaskComment.belongsTo(User, { foreignKey: 'authorId', as: 'author' });
Task.hasMany(TaskRead, { foreignKey: 'taskId', as: 'reads', onDelete: 'CASCADE' });
TaskRead.belongsTo(Task, { foreignKey: 'taskId' });
TaskRead.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Task.hasMany(TaskBodyRevision, { foreignKey: 'taskId', as: 'bodyRevisions', onDelete: 'CASCADE' });
TaskBodyRevision.belongsTo(Task, { foreignKey: 'taskId' });
TaskBodyRevision.belongsTo(User, { foreignKey: 'editedById', as: 'editedBy' });

Post.belongsTo(User, { foreignKey: 'authorId', as: 'author' });
User.hasMany(Post, { foreignKey: 'authorId', as: 'posts' });
Post.belongsTo(PostCategory, { foreignKey: 'categoryId', as: 'category' });
PostCategory.hasMany(Post, { foreignKey: 'categoryId', as: 'posts' });
Post.belongsToMany(PostTag, { through: PostTagLink, foreignKey: 'postId', otherKey: 'tagId', as: 'tags' });
PostTag.belongsToMany(Post, { through: PostTagLink, foreignKey: 'tagId',  otherKey: 'postId', as: 'posts' });

module.exports = { sequelize, AuthRateLimit, User, OtpCode, Kyc, Ticket, TicketReply, ChatRoom, ChatMessage, GuestChatSession, StaffChatRoom, StaffChatMessage, StaffChatRead, PasswordReset, AuditLog, Wallet, SocialTradingAccount, ClientAccount, Provider, Notification, Task, TaskComment, TaskRead, TaskBodyRevision, Post, PostCategory, PostTag, PostTagLink };
