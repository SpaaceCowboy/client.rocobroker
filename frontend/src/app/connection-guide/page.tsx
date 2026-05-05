'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, clearToken, getToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';

type TabKey = 'mt5' | 'proxy';

export default function ConnectionGuidePage() {
  const [me, setMe] = useState<any>(null);
  const [tab, setTab] = useState<TabKey>('mt5');

  useEffect(() => {
    if (!getToken()) return;
    api('/api/auth/me').then((r) => setMe(r.user)).catch(() => clearToken());
  }, []);

  return (
    <>
      <SiteHeader userRole={me?.role} right={me ? (
        <>
          <span className="text-sm text-[var(--ink-2)] hidden sm:inline">{me.firstName}</span>
          <button className="btn-ghost" onClick={() => { clearToken(); location.reload(); }}>خروج</button>
        </>
      ) : (
        <Link href="/client-login" className="btn btn-outline btn-sm">ورود</Link>
      )} />

      <main className="max-w-4xl mx-auto px-6 md:px-10 py-10 md:py-14">
        <div className="eyebrow mb-3">راهنمای اتصال</div>
        <h1 className="text-2xl md:text-3xl font-medium mb-6 leading-tight">
        راهنمای اتصال به متاتریدر و کلاینت پرتال روکو با اینترنت ملی 

        </h1>

        <div className="flex items-center gap-6 border-b border-[var(--line)] mb-8 overflow-x-auto">
          <button className="tab whitespace-nowrap" data-active={tab === 'mt5'} onClick={() => setTab('mt5')}>
            راهنمای اتصال به پروکسی در متاتریدر ۵
          </button>
          <button className="tab whitespace-nowrap" data-active={tab === 'proxy'} onClick={() => setTab('proxy')}>
            راهنمای فعال‌سازی پروکسی اختصاصی
          </button>
        </div>

        {tab === 'mt5' ? <Mt5Guide /> : <ProxyGuide />}
      </main>
    </>
  );
}

function Mt5Guide() {
  return (
    <article className="sheet sheet-pad space-y-5 leading-8 text-[15px]">
      <p>کاربر گرامی،</p>
      <p>
        به اطلاع می‌رساند در راستای تسهیل دسترسی شما به پلتفرم معاملاتی متاتریدر ۵، در شرایط
        خاص عدم دسترسی به اینترنت بین‌المللی، امکان اتصال از طریق پروکسی فراهم شده است.
        لطفاً مراحل زیر را برای تنظیمات پروکسی دنبال کنید:
      </p>
      <ul className="list-disc pr-6 space-y-2 marker:text-[var(--accent)]">
        <li>اپلیکیشن متاتریدر ۵ را اجرا کنید.</li>
        <li>از منوی بالا، به بخش <span className="mono">Tools</span> رفته و سپس <span className="mono">Options</span> را انتخاب کنید.</li>
        <li>در پنجره <span className="mono">Options</span>، به تب <span className="mono">Server</span> بروید.</li>
        <li>در این تب، گزینه‌ای با عنوان <span className="mono">Proxy Server</span> مشاهده خواهید کرد. تیک کنار این گزینه را فعال کنید.</li>
        <li><span className="mono">Proxy Type</span>: نوع پروکسی <span className="mono">HTTP</span> را از لیست کشویی انتخاب کنید.</li>
        <li><span className="mono">Proxy Server</span>: آدرس <span className="mono">mt5.vipalpha.space:443</span> را وارد کنید.</li>
        <li>پس از وارد کردن اطلاعات، روی دکمه <span className="mono">Test</span> (تست) کلیک کنید تا از صحت اتصال پروکسی اطمینان حاصل نمایید.</li>
        <li>در صورت موفقیت‌آمیز بودن تست، روی دکمه <span className="mono">OK</span> کلیک کنید تا تنظیمات ذخیره شوند.</li>
      </ul>
      <p>پس از انجام این مراحل، متاتریدر ۵ شما از طریق سرور پروکسی متصل خواهد شد.</p>
      <p>در صورت بروز هرگونه مشکل، لطفاً با پشتیبانی ما تماس حاصل فرمایید.</p>
      <p className="text-[var(--ink-2)] pt-2">با احترام<br />تیم پشتیبانی روکو</p>
    </article>
  );
}

function ProxyGuide() {
  return (
    <article className="sheet sheet-pad space-y-5 leading-8 text-[15px]">
      <h2 className="text-lg font-semibold">
        راهنمای فعال‌سازی پروکسی اختصاصی برای دسترسی پایدار به سایت و کلاینت پرتال روکو بروکر
      </h2>
      <p>
        در شرایطی که به دلیل محدودیت‌های اینترنتی دسترسی به وب‌سایت بروکر با اختلال مواجه می‌شود،
        استفاده از پروکسی اختصاصی می‌تواند اتصال شما را پایدار و بدون قطعی نگه دارد. با
        فعال‌سازی پروکسی روی سیستم، مسیر ارتباطی شما به اینترنت بهینه شده و دسترسی به خدمات
        بروکر روکو به صورت مستقیم و سریع‌تر انجام می‌شود.
      </p>
      <p>
        به زبان ساده بدون نیاز به فیلترشکن، امکان دسترسی به کلاینت پرتال و سایت از طریق
        تنظیم کردن این پروکسی اختصاصی فراهم می‌گردد. لازم به ذکر است؛ این پروکسی فقط برای
        سایت و کلاینت پرتال روکو می‌باشد و درصورتی که می‌خواهید به سایت‌های دیگر دسترسی داشته
        باشید می‌بایست پروکسی خود را غیرفعال نمایید.
      </p>

      <div>
        <h3 className="font-semibold mb-2">پروکسی چیست و چه کاربردی دارد؟</h3>
        <p>
          پروکسی سرور به عنوان یک واسط بین سیستم شما و اینترنت عمل می‌کند. زمانی که پروکسی
          فعال باشد، درخواست‌های شما ابتدا به سرور پروکسی ارسال شده و سپس به مقصد نهایی منتقل
          می‌شوند. این فرآیند باعث می‌شود در شرایط محدودیت اینترنت، همچنان بتوانید به سایت
          بروکر و همچنین کلاینت پورتال دسترسی داشته باشید.
        </p>
      </div>

      <div>
        <h3 className="font-semibold mb-3">مراحل فعال‌سازی پروکسی در ویندوز</h3>
        <ol className="space-y-4">
          <li>
            <div className="font-medium mb-1">مرحله ۱: ورود به تنظیمات</div>
            <div className="text-[var(--ink-2)]">
              ابتدا وارد <span className="mono">Settings</span> ویندوز شوید. سپس به بخش
              <span className="mono"> Network &amp; Internet </span> بروید.
            </div>
          </li>
          <li>
            <div className="font-medium mb-1">مرحله ۲: انتخاب Proxy</div>
            <div className="text-[var(--ink-2)]">
              در منوی سمت چپ، گزینه <span className="mono">Proxy</span> را انتخاب کنید.
            </div>
          </li>
          <li>
            <div className="font-medium mb-1">مرحله ۳: فعال‌سازی پروکسی</div>
            <div className="text-[var(--ink-2)]">
              در بخش <span className="mono">Manual Proxy Setup</span>، گزینه
              <span className="mono"> Use a proxy server </span> را فعال کنید.
            </div>
          </li>
          <li>
            <div className="font-medium mb-1">مرحله ۴: وارد کردن اطلاعات پروکسی</div>
            <div className="text-[var(--ink-2)] space-y-1">
              <div>۱) آدرس پروکسی سرور: <span className="mono">http://mt5.vipalpha.space</span></div>
              <div>۲) <span className="mono">Port</span>: <span className="mono">443</span></div>
            </div>
          </li>
          <li>
            <div className="font-medium mb-1">مرحله ۵: ذخیره تنظیمات</div>
            <div className="text-[var(--ink-2)]">
              پس از وارد کردن اطلاعات، روی <span className="mono">Save</span> کلیک کنید تا تنظیمات اعمال شود.
            </div>
          </li>
          <li>
            <div className="font-medium mb-1">مرحله ۶: تست اتصال</div>
            <div className="text-[var(--ink-2)]">
              مرورگر خود را باز کرده و وارد سایت بروکر به آدرس
              <span className="mono"> https://my.rocobroker.com </span> شوید. در صورت فعال
              بودن صحیح پروکسی، دسترسی شما بدون اختلال برقرار خواهد شد.
            </div>
          </li>
        </ol>
      </div>

      <div className="sheet sheet-pad" style={{ background: 'var(--surface-2)' }}>
        <div className="font-medium mb-2">✓ توجه</div>
        <p className="text-[var(--ink-2)]">
          حتما در بخش <span className="mono">Automatic Proxy Setup</span>، پارامترهای
          <span className="mono"> Automatically detect settings </span> و
          <span className="mono"> Use setup script </span> باید
          <span className="mono"> off </span> باشند و
          <span className="mono"> Script address </span> نداشته باشد.
        </p>
      </div>

      <div>
        <h3 className="font-semibold mb-2">➢ نکات مهم</h3>
        <ul className="list-disc pr-6 space-y-2 text-[var(--ink-2)] marker:text-[var(--accent)]">
          <li>در صورت قطع شدن اتصال، یکبار تنظیمات را خاموش و روشن کنید.</li>
          <li>از وارد کردن دقیق اطلاعات پروکسی اطمینان حاصل کنید.</li>
          <li>ممکن است تنظیمات پروکسی در هر سیستم عامل متفاوت باشد که با جستجو در گوگل قابل دسترس می‌باشد.</li>
          <li>پس از اتمام کار، برای دسترسی به سایر سایت‌های داخلی و خارجی پروکسی می‌بایست غیرفعال گردد. این پروکسی تنها برای اتصال به سایت و کلاینت پرتال روکو طراحی شده است.</li>
          <li>
            چنانچه دسترسی شما به پروکسی مقدور نشد، با استفاده از پرتال اختصاصی با پشتیبانی در ارتباط باشید:{' '}
            <a href="https://client.rocobroker.ir" target="_blank" rel="noreferrer" className="link mono">
              https://client.rocobroker.ir
            </a>
          </li>
        </ul>
      </div>

      <p className="text-[var(--ink-2)] pt-2">با احترام<br />تیم پشتیبانی و فنی روکوبروکر</p>
    </article>
  );
}
