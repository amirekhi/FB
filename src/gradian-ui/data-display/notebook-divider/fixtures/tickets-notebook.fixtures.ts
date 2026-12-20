import type {
  HierarchyResponse,
  NotebookSchema,
  ParameterItem,
  RecordNode,
} from '../types/notebook.types';

export const TICKETS_NOTEBOOK_SCHEMA: NotebookSchema = {
  schemaId: 'tickets',
  label: [
    { en: 'Tickets' },
    { fa: 'تیکت‌ها' },
    { tr: 'Talepler' },
  ],
  description: [
    { en: 'Customer requests & support' },
    { fa: 'درخواست‌ها و موارد پشتیبانی' },
    { tr: 'Müşteri talepleri ve destek' },
  ],
  icon: 'NotebookTabs',
  color: '#4f9a8f',
};

/** Real roadmap entity types from all-data (subset + acceptance type). */
export const TICKETS_ENTITY_TYPES: ParameterItem[] = [
  {
    id: '01KP0RKD7ZCOREFEATURE00001',
    label: [{ en: 'Core Feature' }, { fa: 'ویژگی اصلی' }],
    icon: 'Blocks',
    color: 'indigo',
    description: [{ en: 'Foundational product capability.' }],
  },
  {
    id: '01KP0RKD7ZIMPROVEMENT00001',
    label: [{ en: 'Improvement' }, { fa: 'بهبود' }],
    icon: 'TrendingUp',
    color: 'blue',
  },
  {
    id: '01KP0RKD7ZUXUI00000000001',
    label: [{ en: 'UX/UI' }, { fa: 'تجربه کاربری' }],
    icon: 'Palette',
    color: 'violet',
  },
  {
    id: '01KP0RKD7Z1GAPF9AKH207228B',
    label: [
      { en: 'Customer Request' },
      { fa: 'درخواست مشتری' },
    ],
    icon: 'MessageSquareQuote',
    color: 'rose',
    description: [
      { en: 'Driven directly by users.' },
      { fa: 'مستقیماً از سوی کاربران هدایت می‌شود.' },
    ],
  },
  {
    id: '01KP0RKD7ZGROWTH000000001',
    label: [{ en: 'Growth / Expansion' }, { fa: 'رشد / توسعه' }],
    icon: 'Rocket',
    color: 'emerald',
  },
  {
    id: '01KP0RKD7ZBUGFIX000000001',
    label: [{ en: 'Bug Fix / Stability' }, { fa: 'رفع باگ / پایداری' }],
    icon: 'Bug',
    color: 'orange',
  },
  {
    id: '01KP0RKD7ZSECURITY0000001',
    label: [{ en: 'Security / Compliance' }, { fa: 'امنیت / انطباق' }],
    icon: 'Shield',
    color: 'red',
  },
  {
    id: '01KP0RKD7ZDATA00000000001',
    label: [{ en: 'Data / Analytics' }, { fa: 'داده / تحلیل' }],
    icon: 'BarChart3',
    color: 'cyan',
  },
];

/** Hierarchical ticket categories with real BI / Reports IDs. */
export const TICKETS_ENTITY_CATEGORIES: ParameterItem[] = [
  {
    id: '01KTCKCAT00000000000000010',
    label: [{ en: 'Information Technology' }, { fa: 'فناوری اطلاعات' }, { tr: 'Bilgi Teknolojisi' }],
    icon: 'Cpu',
    color: 'blue',
  },
  {
    id: '01KTCKCAT00000000000000011',
    label: [{ en: 'Hardware' }, { fa: 'سخت‌افزار' }],
    icon: 'HardDrive',
    color: 'slate',
    parent: '01KTCKCAT00000000000000010',
  },
  {
    id: '01KTCKCAT00000000000000012',
    label: [{ en: 'Desktop and Laptop' }, { fa: 'دسکتاپ و لپ‌تاپ' }],
    icon: 'Laptop',
    color: 'slate',
    parent: '01KTCKCAT00000000000000011',
  },
  {
    id: '01KTCKCAT00000000000000013',
    label: [{ en: 'Software' }, { fa: 'نرم‌افزار' }],
    icon: 'AppWindow',
    color: 'indigo',
    parent: '01KTCKCAT00000000000000010',
  },
  {
    id: '01KTCKCAT00000000000000014',
    label: [{ en: 'Business Applications' }, { fa: 'برنامه‌های کسب‌وکار' }],
    icon: 'Briefcase',
    color: 'indigo',
    parent: '01KTCKCAT00000000000000013',
  },
  {
    id: '01KTCKCAT00000000000000025',
    label: [
      { en: 'Business Intelligence' },
      { fa: 'هوش تجاری' },
      { tr: 'İş Zekası' },
    ],
    icon: 'BarChart3',
    color: 'emerald',
  },
  {
    id: '01KTCKCAT00000000000000026',
    label: [
      { en: 'Reports and Dashboards' },
      { fa: 'گزارش و داشبورد' },
      { tr: 'Raporlar ve Panolar' },
    ],
    icon: 'PieChart',
    color: 'emerald',
    parent: '01KTCKCAT00000000000000025',
  },
  {
    id: '01KTCKCAT00000000000000027',
    label: [{ en: 'Data Warehouse' }, { fa: 'انبار داده' }, { tr: 'Veri Ambarı' }],
    icon: 'Warehouse',
    color: 'teal',
    parent: '01KTCKCAT00000000000000025',
  },
  {
    id: '01KTCKCAT00000000000000030',
    label: [{ en: 'Artificial Intelligence' }, { fa: 'هوش مصنوعی' }],
    icon: 'Sparkles',
    color: 'violet',
  },
  {
    id: '01KTCKCAT00000000000000031',
    label: [{ en: 'Models and Prompts' }, { fa: 'مدل‌ها و پرامپت‌ها' }],
    icon: 'Brain',
    color: 'violet',
    parent: '01KTCKCAT00000000000000030',
  },
];

export const SAMPLE_TICKET_RECORD: RecordNode = {
  id: '01M4AZZX3MKZPBNMTAB6M3N905',
  schemaId: 'tickets',
  businessId: 15338,
  title: [
    { en: 'Test Task' },
    { fa: 'تست تسک' },
  ],
  status: [
    {
      id: '01KBHGZWFD2YC1F0QWGFS8F37Z',
      label: 'Completed',
      color: 'emerald',
      icon: 'CircleCheckBig',
    },
  ],
  entityType: [
    {
      id: '01KP0RKD7Z1GAPF9AKH207228B',
      label: [{ en: 'Customer Request' }, { fa: 'درخواست مشتری' }],
      color: 'rose',
      icon: 'MessageSquareQuote',
    },
  ],
  entityCategory: [
    {
      id: '01KTCKCAT00000000000000026',
      label: [
        { en: 'Reports and Dashboards' },
        { fa: 'گزارش و داشبورد' },
      ],
      color: 'emerald',
      icon: 'PieChart',
    },
  ],
  createdAt: '2026-09-13T06:00:00.000Z',
  updatedAt: '2026-09-15T10:12:43.647Z',
  createdBy: { id: '01KBF8N88CG4YPK6VDNQAE420Z', label: 'System' },
};

export const MOCK_TICKET_RECORDS: RecordNode[] = [
  SAMPLE_TICKET_RECORD,
  {
    id: '01M4AZZX3MKZPBNMTAB6M3N906',
    schemaId: 'tickets',
    businessId: 15339,
    title: [
      { en: 'Dashboard filter export' },
      { fa: 'خروجی فیلتر داشبورد' },
    ],
    status: [
      {
        label: [{ en: 'In Progress' }, { fa: 'در حال انجام' }],
        color: 'amber',
        icon: 'Loader',
      },
    ],
    entityType: [
      {
        id: '01KP0RKD7Z1GAPF9AKH207228B',
        label: [{ en: 'Customer Request' }, { fa: 'درخواست مشتری' }],
      },
    ],
    entityCategory: [
      {
        id: '01KTCKCAT00000000000000026',
        label: [{ en: 'Reports and Dashboards' }, { fa: 'گزارش و داشبورد' }],
      },
    ],
    createdAt: '2026-09-14T08:00:00.000Z',
    updatedAt: '2026-09-16T09:00:00.000Z',
  },
  {
    id: '01M4AZZX3MKZPBNMTAB6M3N907',
    schemaId: 'tickets',
    businessId: 15401,
    title: [{ en: 'VPN access request' }, { fa: 'درخواست دسترسی VPN' }],
    status: [{ label: 'Open', color: 'blue', icon: 'Circle' }],
    entityType: [
      {
        id: '01KP0RKD7Z1GAPF9AKH207228B',
        label: [{ en: 'Customer Request' }, { fa: 'درخواست مشتری' }],
      },
    ],
    entityCategory: [
      {
        id: '01KTCKCAT00000000000000014',
        label: [{ en: 'Business Applications' }, { fa: 'برنامه‌های کسب‌وکار' }],
      },
    ],
  },
];

export function mockHierarchyResponse(
  nodes: RecordNode[],
  page = 1,
  limit = 20,
): HierarchyResponse {
  const start = (page - 1) * limit;
  const slice = nodes.slice(start, start + limit);
  const totalItems = nodes.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  return {
    success: true,
    statusCode: 200,
    data: {
      scope: 'forest',
      parentId: null,
      nodes: slice,
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
        hasMore: page < totalPages,
      },
    },
  };
}
