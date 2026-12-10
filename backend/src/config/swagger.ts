export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'NIVARA — Digital Property Tax Management API',
    version: '1.0.0',
    description:
      'REST API connecting the NIVARA React frontend to Supabase PostgreSQL, Auth, Storage, configurable tax assessments, and payment processing.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  tags: [
    { name: 'Health' },
    { name: 'Public' },
    { name: 'Authentication' },
    { name: 'Profiles' },
    { name: 'Properties' },
    { name: 'Documents' },
    { name: 'Admin' },
    { name: 'Tax Rules' },
    { name: 'Assessments' },
    { name: 'Payments' },
    { name: 'Receipts' },
    { name: 'Notifications' },
    { name: 'Dashboard Analytics' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Service health check',
        responses: { '200': { description: 'OK' } },
      },
    },
    '/public/statistics': {
      get: {
        tags: ['Public'],
        summary: 'Aggregated non-PII platform statistics',
        responses: { '200': { description: 'Platform stats' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Citizen registration (always assigns citizen role)',
        responses: { '201': { description: 'Registered' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Email & password sign in via Supabase Auth',
        responses: { '200': { description: 'Authenticated' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        security: [{ bearerAuth: [] }],
        summary: 'Sign out active session',
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Refresh access token using refresh token',
        responses: { '200': { description: 'Refreshed' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Send password recovery email',
        responses: { '200': { description: 'Recovery triggered' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Update password with valid recovery token',
        responses: { '200': { description: 'Password reset' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        security: [{ bearerAuth: [] }],
        summary: 'Get authenticated profile',
        responses: { '200': { description: 'Current user' } },
      },
    },
    '/profiles/me': {
      get: {
        tags: ['Profiles'],
        security: [{ bearerAuth: [] }],
        summary: 'Get own citizen profile',
        responses: { '200': { description: 'Profile' } },
      },
      patch: {
        tags: ['Profiles'],
        security: [{ bearerAuth: [] }],
        summary: 'Update permitted own profile fields',
        responses: { '200': { description: 'Updated' } },
      },
    },
    '/profiles/me/notifications': {
      get: {
        tags: ['Profiles'],
        security: [{ bearerAuth: [] }],
        summary: 'List own notifications',
        responses: { '200': { description: 'Notifications' } },
      },
    },
    '/properties': {
      post: {
        tags: ['Properties'],
        security: [{ bearerAuth: [] }],
        summary: 'Register a property (defaults to pending)',
        responses: { '201': { description: 'Created' } },
      },
      get: {
        tags: ['Properties'],
        security: [{ bearerAuth: [] }],
        summary: 'List citizen-owned properties',
        responses: { '200': { description: 'Property list' } },
      },
    },
    '/properties/{id}': {
      get: {
        tags: ['Properties'],
        security: [{ bearerAuth: [] }],
        summary: 'Get property details (owner or admin)',
        responses: { '200': { description: 'Property' } },
      },
      patch: {
        tags: ['Properties'],
        security: [{ bearerAuth: [] }],
        summary: 'Update permitted property fields',
        responses: { '200': { description: 'Updated' } },
      },
      delete: {
        tags: ['Properties'],
        security: [{ bearerAuth: [] }],
        summary: 'Archive property while preserving assessment history',
        responses: { '200': { description: 'Archived' } },
      },
    },
    '/properties/{id}/documents': {
      get: {
        tags: ['Documents'],
        security: [{ bearerAuth: [] }],
        summary: 'List documents for a property',
        responses: { '200': { description: 'Document list' } },
      },
      post: {
        tags: ['Documents'],
        security: [{ bearerAuth: [] }],
        summary: 'Upload ownership document (PDF/JPG/PNG, max 5 MB)',
        responses: { '201': { description: 'Uploaded' } },
      },
    },
    '/documents/{id}': {
      get: {
        tags: ['Documents'],
        security: [{ bearerAuth: [] }],
        summary: 'Generate short-lived signed URL for document download',
        responses: { '200': { description: 'Signed URL' } },
      },
      delete: {
        tags: ['Documents'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete document',
        responses: { '200': { description: 'Deleted' } },
      },
    },
    '/tax/rules': {
      get: {
        tags: ['Tax Rules'],
        security: [{ bearerAuth: [] }],
        summary: 'List active tax rules',
        responses: { '200': { description: 'Active rules' } },
      },
    },
    '/assessments': {
      get: {
        tags: ['Assessments'],
        security: [{ bearerAuth: [] }],
        summary: 'List citizen tax assessments',
        responses: { '200': { description: 'Assessments' } },
      },
    },
    '/assessments/{id}': {
      get: {
        tags: ['Assessments'],
        security: [{ bearerAuth: [] }],
        summary: 'Get tax assessment & breakdown items',
        responses: { '200': { description: 'Assessment detail' } },
      },
    },
    '/payments/config': {
      get: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Get public non-secret Razorpay & simulated mode readiness status',
        responses: { '200': { description: 'Gateway configuration' } },
      },
    },
    '/payments/webhook': {
      post: {
        tags: ['Payments'],
        summary: 'Razorpay webhook receiver with X-Razorpay-Signature HMAC verification',
        responses: {
          '200': { description: 'Acknowledged' },
          '400': { description: 'Invalid signature' },
        },
      },
    },
    '/payments/create-order': {
      post: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Create idempotent Razorpay or simulated payment order',
        responses: { '201': { description: 'Order created' } },
      },
    },
    '/payments/verify': {
      post: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Verify payment signature server-side and finalize receipt',
        responses: { '200': { description: 'Verified' } },
      },
    },
    '/payments': {
      get: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'List citizen payments',
        responses: { '200': { description: 'Payments' } },
      },
    },
    '/payments/{id}': {
      get: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Get payment details',
        responses: { '200': { description: 'Payment' } },
      },
    },
    '/payments/{id}/receipt': {
      get: {
        tags: ['Payments'],
        security: [{ bearerAuth: [] }],
        summary: 'Get verified receipt for a payment',
        responses: { '200': { description: 'Receipt' } },
      },
    },
    '/receipts': {
      get: {
        tags: ['Receipts'],
        security: [{ bearerAuth: [] }],
        summary: 'List citizen receipts',
        responses: { '200': { description: 'Receipts' } },
      },
    },
    '/receipts/{id}': {
      get: {
        tags: ['Receipts'],
        security: [{ bearerAuth: [] }],
        summary: 'Get receipt record',
        responses: { '200': { description: 'Receipt' } },
      },
    },
    '/receipts/{id}/download': {
      get: {
        tags: ['Receipts'],
        security: [{ bearerAuth: [] }],
        summary: 'Download PDF tax receipt',
        responses: { '200': { description: 'PDF stream' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'List citizen notifications',
        responses: { '200': { description: 'Notifications' } },
      },
    },
    '/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Mark notification read',
        responses: { '200': { description: 'Marked read' } },
      },
    },
    '/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Mark all notifications read',
        responses: { '200': { description: 'Marked all read' } },
      },
    },
    '/admin/properties': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin list properties with search & filters',
        responses: { '200': { description: 'Properties' } },
      },
    },
    '/admin/properties/{id}': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin get property & documents',
        responses: { '200': { description: 'Property detail' } },
      },
    },
    '/admin/properties/{id}/approve': {
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Approve property verification',
        responses: { '200': { description: 'Approved' } },
      },
    },
    '/admin/properties/{id}/reject': {
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Reject property with required reason',
        responses: { '200': { description: 'Rejected' } },
      },
    },
    '/admin/citizens': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin list citizens',
        responses: { '200': { description: 'Citizens' } },
      },
    },
    '/admin/citizens/{id}': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin get citizen detail',
        responses: { '200': { description: 'Citizen' } },
      },
    },
    '/admin/tax/rules': {
      get: {
        tags: ['Tax Rules'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin list all tax rules',
        responses: { '200': { description: 'Rules' } },
      },
      post: {
        tags: ['Tax Rules'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin create tax rule',
        responses: { '201': { description: 'Created' } },
      },
    },
    '/admin/tax/rules/{id}': {
      patch: {
        tags: ['Tax Rules'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin update tax rule (increments version)',
        responses: { '200': { description: 'Updated' } },
      },
    },
    '/admin/tax/rules/{id}/deactivate': {
      patch: {
        tags: ['Tax Rules'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin deactivate tax rule',
        responses: { '200': { description: 'Deactivated' } },
      },
    },
    '/admin/tax/rules/{id}/activate': {
      patch: {
        tags: ['Tax Rules'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin reactivate tax rule',
        responses: { '200': { description: 'Activated' } },
      },
    },
    '/admin/citizens/{id}/status': {
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin activate or deactivate citizen account',
        responses: { '200': { description: 'Updated' } },
      },
    },
    '/admin/assessments/preview': {
      post: {
        tags: ['Assessments'],
        security: [{ bearerAuth: [] }],
        summary: 'Preview server-side tax calculation without saving',
        responses: { '200': { description: 'Calculation preview' } },
      },
    },
    '/admin/assessments': {
      post: {
        tags: ['Assessments'],
        security: [{ bearerAuth: [] }],
        summary: 'Generate assessment for approved property',
        responses: { '201': { description: 'Generated' } },
      },
      get: {
        tags: ['Assessments'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin list all assessments',
        responses: { '200': { description: 'Assessments' } },
      },
    },
    '/admin/assessments/{id}': {
      get: {
        tags: ['Assessments'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin get assessment details',
        responses: { '200': { description: 'Assessment' } },
      },
    },
    '/admin/dashboard/overview': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin overview KPIs',
        responses: { '200': { description: 'KPIs' } },
      },
    },
    '/admin/dashboard/collections': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Monthly collection trends',
        responses: { '200': { description: 'Trends' } },
      },
    },
    '/admin/dashboard/properties': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Property distribution metrics',
        responses: { '200': { description: 'Distribution' } },
      },
    },
    '/admin/dashboard/wards': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Ward-wise breakdown',
        responses: { '200': { description: 'Ward metrics' } },
      },
    },
    '/admin/dashboard/recent-activity': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Recent admin audit activity logs',
        responses: { '200': { description: 'Logs' } },
      },
    },
    '/admin/payments': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin list all payment transactions with filters',
        responses: { '200': { description: 'Payments' } },
      },
    },
    '/admin/defaulters': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin list overdue unpaid/partially-paid assessments',
        responses: { '200': { description: 'Defaulters' } },
      },
    },
    '/admin/defaulters/{id}/remind': {
      post: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Dispatch payment reminder notification to property owner',
        responses: { '201': { description: 'Reminder sent' } },
      },
    },
    '/admin/wards': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'List wards with collection & property stats',
        responses: { '200': { description: 'Wards' } },
      },
      post: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Create municipal ward',
        responses: { '201': { description: 'Ward created' } },
      },
    },
    '/admin/wards/{id}': {
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Update ward details',
        responses: { '200': { description: 'Ward updated' } },
      },
      delete: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete unreferenced ward',
        responses: {
          '200': { description: 'Deleted' },
          '409': { description: 'Ward referenced by properties' },
        },
      },
    },
    '/admin/reports': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'List generated report jobs or run direct 13-category report preview/export (json, csv, xlsx, pdf)',
        responses: { '200': { description: 'Report jobs or generated report' } },
      },
    },
    '/admin/reports/catalog': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Retrieve metadata catalog of all 13 NIVARA enterprise report types',
        responses: { '200': { description: 'Report catalog' } },
      },
    },
    '/admin/reports/generate': {
      post: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Generate and store a report job (CSV, XLSX, PDF, JSON) in private storage',
        responses: {
          '201': { description: 'Report job completed' },
          '202': { description: 'Report job queued for background processing' },
        },
      },
    },
    '/admin/reports/{id}': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Get report job status and metadata',
        responses: { '200': { description: 'Report job' } },
      },
      delete: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete report job and remove stored artifact',
        responses: { '200': { description: 'Report job deleted' } },
      },
    },
    '/admin/reports/{id}/download': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Download completed report securely or generate a short-lived signed URL',
        responses: { '200': { description: 'Report stream or signed URL' } },
      },
    },
    '/admin/analytics/overview': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Filtered executive KPIs with integer-paise precision and previous-period comparisons',
        responses: { '200': { description: 'Analytics overview' } },
      },
    },
    '/admin/analytics/collections': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Daily, monthly, or yearly gross, refunded, and net collection trends',
        responses: { '200': { description: 'Collection trend series' } },
      },
    },
    '/admin/analytics/wards': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Ward-wise assessed, collected, refunded, and outstanding breakdown',
        responses: { '200': { description: 'Ward analytics' } },
      },
    },
    '/admin/analytics/properties': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Property distribution by type, usage category, and verification status',
        responses: { '200': { description: 'Property analytics' } },
      },
    },
    '/admin/analytics/payments': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Payment status distribution (captured, pending, failed, refunded, partially refunded)',
        responses: { '200': { description: 'Payment analytics' } },
      },
    },
    '/admin/analytics/assessments': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Tax assessment volume, average amount, trends, and status breakdown',
        responses: { '200': { description: 'Assessment analytics' } },
      },
    },
    '/admin/analytics/outstanding': {
      get: {
        tags: ['Dashboard Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Outstanding dues by ward, configurable ageing buckets, and top defaulters',
        responses: { '200': { description: 'Outstanding dues analytics' } },
      },
    },
    '/admin/notifications': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Admin list system notifications',
        responses: { '200': { description: 'Notifications' } },
      },
      post: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Send scoped admin notification/announcement',
        responses: { '201': { description: 'Dispatched' } },
      },
    },
    '/admin/settings': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Read non-secret system settings',
        responses: { '200': { description: 'Settings' } },
      },
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Super Admin update platform configuration',
        responses: {
          '200': { description: 'Settings updated' },
          '403': { description: 'Super Admin required' },
        },
      },
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Super Admin list user accounts and roles',
        responses: { '200': { description: 'User directory' } },
      },
    },
    '/admin/users/{id}/role': {
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Super Admin assign user role (citizen/admin/super_admin)',
        responses: { '200': { description: 'Role updated' } },
      },
    },
    '/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Get unread notification count for authenticated user',
        responses: { '200': { description: 'Unread count' } },
      },
    },
    '/notification-preferences': {
      get: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Get user email and in-app notification preferences',
        responses: { '200': { description: 'Preferences' } },
      },
      patch: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Update user notification preferences',
        responses: { '200': { description: 'Updated preferences' } },
      },
    },
    '/admin/communications': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Query email delivery tracking logs with category, status, and date filters',
        responses: { '200': { description: 'Deliveries' } },
      },
    },
    '/admin/communications/announcements': {
      post: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Dispatch scoped announcement with large-audience confirmation guard',
        responses: { '201': { description: 'Dispatched' } },
      },
    },
    '/admin/communications/{id}/retry': {
      post: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Retry an eligible failed email delivery record',
        responses: { '200': { description: 'Retried' } },
      },
    },
  },
} as const;
