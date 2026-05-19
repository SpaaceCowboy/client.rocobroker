// Seeds sample academy content: categories, tags, and posts of every
// type (article, guide, video, glossary) across every category. Idempotent —
// re-running will only fill in what's missing (matched by slug).
//
// Usage:
//   node src/seed-academy.js                  (uses first admin/support user as author)
//   node src/seed-academy.js <author-email>   (specific author by email)
require('dotenv').config();
const { sequelize, User, Post, PostCategory, PostTag } = require('./models');
const { slugify } = require('./lib/slugify');

const CATEGORIES = [
  { name: 'آموزش پایه',         slug: 'basics',           description: 'مفاهیم اولیه بازارهای مالی برای تازه‌واردان.' },
  { name: 'آموزش فارکس',        slug: 'forex-education',  description: 'آموزش معامله در بازار جهانی ارز.' },
  { name: 'معاملات اجتماعی',     slug: 'social-trading',   description: 'کپی‌ترید و مدیریت سرمایه از طریق ارائه‌دهندگان.' },
  { name: 'تحلیل بازار',         slug: 'market-analysis',  description: 'تحلیل تکنیکال و بنیادی، گزارش‌های هفتگی بازار.' },
  { name: 'مدیریت سرمایه',       slug: 'risk-management',  description: 'تکنیک‌های کنترل ریسک و حفظ سرمایه.' },
];

const TAGS = [
  { name: 'مبتدی',          slug: 'beginner' },
  { name: 'پیشرفته',         slug: 'advanced' },
  { name: 'تحلیل تکنیکال',   slug: 'technical-analysis' },
  { name: 'کپی‌ترید',        slug: 'copy-trading' },
  { name: 'ریسک',           slug: 'risk' },
  { name: 'روانشناسی بازار', slug: 'psychology' },
];

// Featured image picks — Unsplash photo IDs related to finance/trading.
const IMG = {
  charts:    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1200&q=80',
  forex:     'https://images.unsplash.com/photo-1535320903710-d993d3d77d29?w=1200&q=80',
  network:   'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1200&q=80',
  analysis:  'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=1200&q=80',
  risk:      'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&q=80',
  candles:   'https://images.unsplash.com/photo-1642790551116-18e150f248e3?w=1200&q=80',
};

// Sample posts. `category` matches a slug in CATEGORIES (null for glossary
// entries that float free). `tags` is an array of tag slugs.
const POSTS = [
  // ─── basics ─────────────────────────────────────────────────────────────
  {
    category: 'basics', type: 'article', tags: ['beginner'],
    title: 'بازار مالی چیست؟ یک معرفی کوتاه برای تازه‌واردان',
    excerpt: 'بازار مالی محلی است که دارایی‌های مالی مانند سهام، ارز، و کالاها میان خریداران و فروشندگان مبادله می‌شوند. در این مقاله به مهم‌ترین بازارها و کاربرد هرکدام می‌پردازیم.',
    featuredImage: IMG.charts,
    body: '<p>بازارهای مالی ستون فقرات اقتصاد جهانی‌اند؛ جایی که سرمایه بین کسب‌وکارها، دولت‌ها و افراد جابه‌جا می‌شود. در این یادداشت، چهار بازار اصلی را مرور می‌کنیم:</p><h2>بازار سهام</h2><p>محل خرید و فروش سهام شرکت‌های پذیرفته‌شده در بورس. سهام نشان‌دهندهٔ مالکیت بخشی از یک شرکت است.</p><h2>بازار ارز (فارکس)</h2><p>بزرگ‌ترین بازار جهان از نظر حجم معاملات؛ روزانه بیش از ۶ تریلیون دلار جابه‌جا می‌شود. در فارکس، ارزها در جفت‌ها معامله می‌شوند مانند EUR/USD.</p><h2>بازار کالا</h2><p>طلا، نفت، گندم و سایر کالاهای فیزیکی. این بازار اغلب در زمان عدم‌اطمینان اقتصادی مورد توجه قرار می‌گیرد.</p><h2>بازار ارز دیجیتال</h2><p>دارایی‌های دیجیتالی مانند بیت‌کوین و اتریوم که روی شبکه‌های غیرمتمرکز معامله می‌شوند.</p><p>پیش از ورود به هر کدام، با مفاهیم پایه (ریسک، نقدشوندگی، اهرم) آشنا شوید.</p>',
  },
  {
    category: 'basics', type: 'guide', tags: ['beginner'],
    title: 'گام‌های ساختن اولین حساب معاملاتی',
    excerpt: 'چک‌لیست عملی برای افتتاح حساب در یک بروکر معتبر، احراز هویت، واریز و آغاز معامله — تمام آنچه یک تازه‌وارد باید بداند.',
    featuredImage: IMG.network,
    body: '<h2>۱. انتخاب بروکر</h2><p>قبل از هر چیز، رگوله بودن، شفافیت کارمزدها و کیفیت پشتیبانی را بررسی کنید.</p><h2>۲. تکمیل KYC</h2><p>مدارک شناسایی (کارت ملی، سلفی) را آماده داشته باشید. در روکو بروکر این مرحله از طریق پنل کاربری انجام می‌شود.</p><h2>۳. واریز سرمایه</h2><p>با حداقل ممکن شروع کنید. ابتدا حساب دمو، سپس واریز کوچک واقعی.</p><h2>۴. تنظیم پلتفرم</h2><p>پلتفرم معاملاتی را روی موبایل یا دسکتاپ نصب کنید و ابزارهای پایه (نمودار، اوردر، استاپ‌لاس) را تمرین کنید.</p><h2>۵. آغاز با حجم کم</h2><p>اولین معاملات را با کمترین حجم انجام دهید. هدف، یادگیری است نه سود.</p>',
  },

  // ─── forex-education ────────────────────────────────────────────────────
  {
    category: 'forex-education', type: 'article', tags: ['beginner', 'advanced'],
    title: 'جفت‌ارزها چگونه کار می‌کنند؟',
    excerpt: 'در بازار فارکس همه چیز در قالب جفت‌ارز معامله می‌شود. ارز پایه، ارز متقابل، اسپرد و نقش هرکدام در سود و زیان معامله را مرور می‌کنیم.',
    featuredImage: IMG.forex,
    body: '<p>یک جفت‌ارز مانند <strong>EUR/USD</strong> از دو بخش تشکیل شده: ارز پایه (EUR) و ارز متقابل (USD). قیمت اعلام‌شده نشان می‌دهد یک واحد ارز پایه چند واحد ارز متقابل می‌ارزد.</p><h2>جفت‌های اصلی، فرعی و اگزوتیک</h2><ul><li><strong>اصلی (Majors):</strong> EUR/USD, USD/JPY, GBP/USD — بیشترین نقدشوندگی.</li><li><strong>فرعی (Crosses):</strong> EUR/GBP, AUD/NZD — بدون دلار آمریکا.</li><li><strong>اگزوتیک:</strong> USD/TRY, USD/ZAR — نوسان و اسپرد بالاتر.</li></ul><h2>اسپرد چیست؟</h2><p>اختلاف قیمت خرید (Ask) و فروش (Bid). این عدد در عمل کارمزد ضمنی بروکر است.</p>',
  },
  {
    category: 'forex-education', type: 'video', tags: ['beginner'],
    title: 'ویدیو: آناتومی نمودار کندل‌استیک',
    excerpt: 'در این ویدیوی کوتاه با اجزای یک کندل، رنگ صعودی و نزولی، سایه‌ها و خوانش سادهٔ آن آشنا می‌شوید.',
    videoUrl: 'https://www.youtube.com/watch?v=AS0A2nXPjFE',
    featuredImage: IMG.candles,
  },

  // ─── social-trading ─────────────────────────────────────────────────────
  {
    category: 'social-trading', type: 'article', tags: ['copy-trading'],
    title: 'معاملات اجتماعی چیست و چه تفاوتی با کپی‌ترید دارد؟',
    excerpt: 'معاملات اجتماعی یک چتر کلی است که کپی‌ترید، میرور‌ترید و سیگنال‌دهی را شامل می‌شود. در این مقاله تفاوت‌ها و کاربرد عملی هرکدام را شرح می‌دهیم.',
    featuredImage: IMG.network,
    body: '<p>معاملات اجتماعی (Social Trading) به مجموعه‌ای از روش‌ها گفته می‌شود که در آن معامله‌گران از تجربه و عملکرد دیگران بهره می‌برند.</p><h2>کپی‌ترید (Copy Trading)</h2><p>به طور خودکار، تمام معاملات یک ارائه‌دهنده روی حساب شما باز و بسته می‌شود. این روش در روکو از طریق ثبت‌نام در یک Provider در دسترس است.</p><h2>میرور‌ترید (Mirror Trading)</h2><p>به جای کپی از فرد، از یک استراتژی الگوریتمی پیروی می‌کنید.</p><h2>سیگنال‌دهی</h2><p>سیگنال خرید/فروش دریافت می‌کنید، اما اجرای آن دستی است.</p><p>هر سه روش مزایا و ریسک‌های خود را دارند؛ انتخاب درست به اهداف و سطح مهارت شما بستگی دارد.</p>',
  },
  {
    category: 'social-trading', type: 'guide', tags: ['copy-trading', 'beginner'],
    title: 'چطور در روکو یک ارائه‌دهنده را انتخاب کنیم؟',
    excerpt: 'پیش از فعال‌سازی کپی‌ترید، باید چند معیار کلیدی را در پروفایل هر ارائه‌دهنده بررسی کنید: بازدهی، حداکثر افت سرمایه، سن حساب و تعداد دنبال‌کنندگان.',
    featuredImage: IMG.charts,
    body: '<h2>۱. بازدهی کل و میانگین</h2><p>صرفاً بازدهی کل را مبنا قرار ندهید؛ میانگین ماهانه را هم بسنجید.</p><h2>۲. حداکثر افت سرمایه (Max Drawdown)</h2><p>این عدد نشان می‌دهد در بدترین دوره چه میزان از سرمایه افت کرده است. هرچه پایین‌تر، پایدارتر.</p><h2>۳. سن حساب</h2><p>یک ارائه‌دهنده با عملکرد ۳ ماهه چندان قابل‌اتکا نیست. به دنبال حساب‌های با حداقل ۶–۱۲ ماه فعالیت باشید.</p><h2>۴. تعداد سرمایه‌گذاران و سرمایهٔ تحت مدیریت</h2><p>تنها معیار نیستند، اما نشانهٔ اعتماد بازار محسوب می‌شوند.</p><h2>۵. کارمزد عملکرد (Performance Fee)</h2><p>درصدی از سود که به ارائه‌دهنده تعلق می‌گیرد. عدد بالا الزاماً بد نیست، اگر بازدهی توجیه کند.</p>',
  },

  // ─── market-analysis ────────────────────────────────────────────────────
  {
    category: 'market-analysis', type: 'article', tags: ['technical-analysis', 'advanced'],
    title: 'تحلیل تکنیکال در برابر تحلیل بنیادی',
    excerpt: 'دو مکتب اصلی در تحلیل بازار وجود دارد. در این مقاله مزایا، محدودیت‌ها و کاربرد ترکیبی این دو رویکرد را بررسی می‌کنیم.',
    featuredImage: IMG.analysis,
    body: '<p>تحلیل‌گران بازار معمولاً به یکی از دو مکتب گرایش دارند: تکنیکال یا بنیادی. در عمل، بهترین نتیجه از ترکیب این دو حاصل می‌شود.</p><h2>تحلیل تکنیکال</h2><p>تمرکز روی قیمت و حجم. ابزارها: نمودار کندل، خطوط روند، اندیکاتورها (RSI, MACD)، الگوهای قیمتی.</p><p><strong>قوت:</strong> سرعت در ورود/خروج، مناسب برای معاملات کوتاه‌مدت.</p><p><strong>ضعف:</strong> در رویدادهای بنیادی بزرگ کارایی کاهش می‌یابد.</p><h2>تحلیل بنیادی</h2><p>تمرکز روی داده‌های اقتصادی: نرخ بهره، تورم، سیاست‌های بانک مرکزی، صورت‌های مالی شرکت‌ها.</p><p><strong>قوت:</strong> دید بلندمدت، تشخیص جهت کلی بازار.</p><p><strong>ضعف:</strong> زمان‌بر و وابسته به دادهٔ بازروز.</p><h2>ترکیب</h2><p>تحلیل بنیادی به شما می‌گوید «چه چیزی» بخرید، تحلیل تکنیکال می‌گوید «چه زمانی» بخرید.</p>',
  },
  {
    category: 'market-analysis', type: 'video', tags: ['technical-analysis'],
    title: 'ویدیو: شناسایی روند با میانگین متحرک',
    excerpt: 'استفادهٔ عملی از میانگین متحرک ۲۰ و ۵۰ روزه برای تشخیص جهت بازار و نقاط ورود مطمئن‌تر.',
    videoUrl: 'https://www.aparat.com/v/abc123',
    featuredImage: IMG.charts,
  },

  // ─── risk-management ────────────────────────────────────────────────────
  {
    category: 'risk-management', type: 'article', tags: ['risk', 'psychology'],
    title: 'قانون ۱٪: ساده‌ترین قاعدهٔ مدیریت سرمایه',
    excerpt: 'بزرگ‌ترین تفاوت میان معامله‌گران حرفه‌ای و آماتور، مدیریت ریسک است. قانون ۱٪ پایه‌ای‌ترین ابزار برای حفظ سرمایه در بلندمدت است.',
    featuredImage: IMG.risk,
    body: '<p>قانون ۱٪ می‌گوید: <strong>در هیچ معامله‌ای بیش از ۱٪ از کل سرمایه را در معرض ریسک قرار ندهید.</strong></p><h2>چگونه محاسبه کنیم؟</h2><p>اگر سرمایه‌ای معادل ۱۰٬۰۰۰ دلار دارید، حداکثر ضرر مجاز در هر معامله ۱۰۰ دلار است. این عدد مشخص می‌کند حجم پوزیشن چقدر باشد، نه میزان واریزی.</p><h2>چرا کار می‌کند؟</h2><p>با قانون ۱٪، حتی ۱۰ ضرر پشت‌سرهم تنها ۱۰٪ از سرمایه را از بین می‌برد — قابل جبران. اما اگر در هر معامله ۱۰٪ ریسک کنید، یک سری ضرر کوچک می‌تواند حساب را نابود کند.</p><h2>استاپ‌لاس فراموش نشود</h2><p>قانون ۱٪ بدون استاپ‌لاس بی‌معناست. همیشه قبل از ورود، نقطهٔ خروج اضطراری را تعریف کنید.</p>',
  },
  {
    category: 'risk-management', type: 'guide', tags: ['risk'],
    title: 'محاسبهٔ حجم پوزیشن بر اساس فاصلهٔ استاپ‌لاس',
    excerpt: 'فرمول ساده‌ای که با آن می‌توانید برای هر معامله، حجم متناسب با ریسک پذیرفته‌شده را محاسبه کنید.',
    featuredImage: IMG.analysis,
    body: '<h2>فرمول</h2><p><strong>حجم پوزیشن = (سرمایه × درصد ریسک) ÷ فاصلهٔ استاپ‌لاس به پیپ × ارزش هر پیپ</strong></p><h2>مثال عملی</h2><p>سرمایه: ۵٬۰۰۰ دلار. ریسک قابل قبول: ۱٪ = ۵۰ دلار. استاپ‌لاس: ۲۰ پیپ. ارزش هر پیپ در لات استاندارد EUR/USD: ۱۰ دلار.</p><p>حجم = ۵۰ ÷ (۲۰ × ۱۰) = ۰٫۲۵ لات.</p><h2>چرا پیش از ورود محاسبه کنیم؟</h2><p>اگر بعد از باز شدن معامله شروع به محاسبه کنید، تصمیمات احساسی می‌گیرید. این یک قاعدهٔ ساده اما نجات‌بخش است.</p>',
  },

  // ─── glossary (no category — top-level) ────────────────────────────────
  {
    category: null, type: 'glossary', tags: ['beginner'],
    title: 'اسپرد',
    glossaryTerm: 'اسپرد',
    excerpt: 'تفاوت میان قیمت خرید (Ask) و قیمت فروش (Bid) یک ابزار مالی. این عدد در عمل کارمزد ضمنی بروکر در هر معامله است.',
    body: '<p>اسپرد (Spread) به اختلاف میان قیمت خرید و فروش یک دارایی گفته می‌شود. هرچه نقدشوندگی بازار بیشتر باشد، اسپرد کوچک‌تر است. در فارکس، اسپرد جفت EUR/USD معمولاً زیر ۱ پیپ است، در حالی که جفت‌های اگزوتیک می‌توانند اسپرد چند ده پیپی داشته باشند.</p>',
  },
  {
    category: null, type: 'glossary', tags: ['beginner'],
    title: 'پیپ',
    glossaryTerm: 'پیپ',
    excerpt: 'کوچک‌ترین واحد تغییر قیمت در فارکس، معمولاً معادل رقم چهارم اعشار قیمت یک جفت‌ارز.',
    body: '<p>پیپ (Pip) مخفف <em>Percentage in Point</em> است. در بیشتر جفت‌ارزها، یک پیپ معادل ۰٫۰۰۰۱ تغییر قیمت است. در جفت‌های با ین ژاپن، یک پیپ معادل ۰٫۰۱ است. حجم سود و زیان معامله بر اساس تعداد پیپ تغییر قیمت محاسبه می‌شود.</p>',
  },
  {
    category: null, type: 'glossary', tags: ['advanced', 'risk'],
    title: 'افت سرمایه',
    glossaryTerm: 'افت سرمایه',
    excerpt: 'بیشینهٔ کاهش سرمایه از سقف قبلی تا کف بعدی، معمولاً به صورت درصدی بیان می‌شود.',
    body: '<p>افت سرمایه (Drawdown) معیاری برای سنجش ریسک یک استراتژی یا حساب است. حداکثر افت سرمایه (Max Drawdown) نشان می‌دهد در بدترین دورهٔ تاریخی، چه میزان از ارزش حساب کاهش یافته است. یک ارائه‌دهندهٔ خوب در معاملات اجتماعی، افت سرمایهٔ کنترل‌شده‌ای دارد — نه صرفاً بازدهی بالا.</p>',
  },
  {
    category: null, type: 'glossary', tags: ['copy-trading'],
    title: 'کپی‌ترید',
    glossaryTerm: 'کپی‌ترید',
    excerpt: 'روشی از معاملات اجتماعی که در آن معاملات یک ارائه‌دهندهٔ منتخب به‌طور خودکار روی حساب سرمایه‌گذار اجرا می‌شود.',
    body: '<p>کپی‌ترید (Copy Trading) به سرمایه‌گذار اجازه می‌دهد بدون تجربهٔ مستقیم، از مهارت معامله‌گران حرفه‌ای استفاده کند. در روکو، پس از انتخاب یک Provider و فعال‌سازی اشتراک، تمام پوزیشن‌های باز و بسته‌شدهٔ ارائه‌دهنده با نسبت متناسب با حساب شما اجرا می‌شود. درآمد ارائه‌دهنده از طریق Performance Fee روی سود تأمین می‌شود.</p>',
  },
];

async function pickAuthor(emailArg) {
  if (emailArg) {
    const u = await User.findOne({ where: { email: emailArg } });
    if (!u) throw new Error(`User not found: ${emailArg}`);
    if (!['admin', 'support'].includes(u.role)) throw new Error(`User ${emailArg} is not staff`);
    return u;
  }
  const u = await User.findOne({ where: { role: ['admin', 'support'] }, order: [['createdAt', 'ASC']] });
  if (!u) throw new Error('No admin/support user found. Run `npm run make:support` first.');
  return u;
}

async function ensureCategory(c) {
  const [row, created] = await PostCategory.findOrCreate({
    where: { slug: c.slug },
    defaults: { name: c.name, slug: c.slug, description: c.description },
  });
  return { row, created };
}

async function ensureTag(t) {
  const [row, created] = await PostTag.findOrCreate({
    where: { slug: t.slug },
    defaults: { name: t.name, slug: t.slug },
  });
  return { row, created };
}

(async () => {
  const [, , emailArg] = process.argv;
  await sequelize.authenticate();

  const author = await pickAuthor(emailArg);
  console.log(`Author: ${author.email} (${author.role})`);

  // Categories
  const catMap = {};
  for (const c of CATEGORIES) {
    const { row, created } = await ensureCategory(c);
    catMap[c.slug] = row;
    console.log(`${created ? 'created' : 'exists '} category: ${c.slug}`);
  }

  // Tags
  const tagMap = {};
  for (const t of TAGS) {
    const { row, created } = await ensureTag(t);
    tagMap[t.slug] = row;
    console.log(`${created ? 'created' : 'exists '} tag:      ${t.slug}`);
  }

  // Posts
  let createdCount = 0;
  let skippedCount = 0;
  for (const p of POSTS) {
    const slug = slugify(p.title);
    const existing = await Post.findOne({ where: { slug } });
    if (existing) {
      skippedCount++;
      console.log(`skipped post (exists): ${slug}`);
      continue;
    }

    const categoryId = p.category ? catMap[p.category].id : null;
    const post = await Post.create({
      title: p.title,
      slug,
      excerpt: p.excerpt || null,
      body: p.body || null,
      type: p.type,
      status: 'published',
      featuredImage: p.featuredImage || null,
      videoUrl: p.videoUrl || null,
      glossaryTerm: p.glossaryTerm || null,
      categoryId,
      authorId: author.id,
      publishedAt: new Date(),
    });

    if (Array.isArray(p.tags) && p.tags.length) {
      const tagRows = p.tags.map((s) => tagMap[s]).filter(Boolean);
      await post.setTags(tagRows);
    }
    createdCount++;
    console.log(`created  post: ${slug} (${p.type}${p.category ? ', ' + p.category : ''})`);
  }

  console.log('');
  console.log(`Done. ${createdCount} created, ${skippedCount} skipped.`);
  await sequelize.close();
})().catch((e) => { console.error(e); process.exit(1); });
