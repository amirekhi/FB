/**
 * Rate limit translation keys and entries.
 */

import type { TranslationEntry } from './types';

export const rateLimitTranslationKeys = {
  RATE_LIMIT_AUTH: 'RATE_LIMIT_AUTH',
  RATE_LIMIT_CHAT: 'RATE_LIMIT_CHAT',
  RATE_LIMIT_AI: 'RATE_LIMIT_AI',
  RATE_LIMIT_DATA: 'RATE_LIMIT_DATA',
  RATE_LIMIT_GRAPH: 'RATE_LIMIT_GRAPH',
  RATE_LIMIT_RELATIONS: 'RATE_LIMIT_RELATIONS',
  RATE_LIMIT_DEFAULT: 'RATE_LIMIT_DEFAULT',
} as const;

const langs = (
  en: string,
  fa: string,
  ar: string,
  tr?: string,
): Array<Record<string, string>> => {
  const entries: Array<Record<string, string>> = [{ en }, { fa }, { ar }];
  if (tr) entries.push({ tr });
  return entries;
};

export const rateLimitTranslations: TranslationEntry[] = [
  {
    key: rateLimitTranslationKeys.RATE_LIMIT_AUTH,
    translations: langs(
      'Too many sign-in attempts. Please wait {{retryAfterSeconds}} seconds and try again.',
      'تلاش‌های ورود بیش از حد مجاز است. لطفاً {{retryAfterSeconds}} ثانیه صبر کنید و دوباره تلاش کنید.',
      'محاولات تسجيل دخول كثيرة. يرجى الانتظار {{retryAfterSeconds}} ثانية ثم المحاولة مرة أخرى.',
      'Çok fazla giriş denemesi. Lütfen {{retryAfterSeconds}} saniye bekleyin ve tekrar deneyin.',
    ),
  },
  {
    key: rateLimitTranslationKeys.RATE_LIMIT_CHAT,
    translations: langs(
      'You are sending messages too quickly. Please wait {{retryAfterSeconds}} seconds.',
      'پیام‌ها را خیلی سریع ارسال می‌کنید. لطفاً {{retryAfterSeconds}} ثانیه صبر کنید.',
      'أنت ترسل الرسائل بسرعة كبيرة. يرجى الانتظار {{retryAfterSeconds}} ثانية.',
    ),
  },
  {
    key: rateLimitTranslationKeys.RATE_LIMIT_AI,
    translations: langs(
      'AI request limit reached. Please wait {{retryAfterSeconds}} seconds.',
      'محدودیت درخواست AI رسیده است. لطفاً {{retryAfterSeconds}} ثانیه صبر کنید.',
      'تم الوصول إلى حد طلبات الذكاء الاصطناعي. يرجى الانتظار {{retryAfterSeconds}} ثانية.',
    ),
  },
  {
    key: rateLimitTranslationKeys.RATE_LIMIT_DATA,
    translations: langs(
      'Too many data requests. Please wait {{retryAfterSeconds}} seconds.',
      'درخواست‌های داده بیش از حد مجاز است. لطفاً {{retryAfterSeconds}} ثانیه صبر کنید.',
      'طلبات البيانات كثيرة. يرجى الانتظار {{retryAfterSeconds}} ثانية.',
    ),
  },
  {
    key: rateLimitTranslationKeys.RATE_LIMIT_GRAPH,
    translations: langs(
      'Too many graph requests. Please wait {{retryAfterSeconds}} seconds.',
      'درخواست‌های گراف بیش از حد مجاز است. لطفاً {{retryAfterSeconds}} ثانیه صبر کنید.',
      'طلبات الرسم البياني كثيرة. يرجى الانتظار {{retryAfterSeconds}} ثانية.',
    ),
  },
  {
    key: rateLimitTranslationKeys.RATE_LIMIT_RELATIONS,
    translations: langs(
      'Too many relation requests. Please wait {{retryAfterSeconds}} seconds.',
      'درخواست‌های ارتباط بیش از حد مجاز است. لطفاً {{retryAfterSeconds}} ثانیه صبر کنید.',
      'طلبات العلاقات كثيرة. يرجى الانتظار {{retryAfterSeconds}} ثانية.',
    ),
  },
  {
    key: rateLimitTranslationKeys.RATE_LIMIT_DEFAULT,
    translations: langs(
      'Too many requests. Please wait {{retryAfterSeconds}} seconds and try again.',
      'درخواست‌های زیادی ارسال شده. لطفاً {{retryAfterSeconds}} ثانیه صبر کنید و دوباره تلاش کنید.',
      'طلبات كثيرة. يرجى الانتظار {{retryAfterSeconds}} ثانية ثم المحاولة مرة أخرى.',
    ),
  },
];
