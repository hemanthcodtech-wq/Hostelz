import swaggerJsdoc from 'swagger-jsdoc';

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Hostelzzz API',
      version: '1.0.0',
      description:
        'Full-stack MERN API powering Hostelzzz Customer & Resident Portal, Property Owner Portal, and Super Admin Portal.',
    },
    servers: [{ url: '/api/v1', description: 'API v1 Base' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    paths: {
      '/health': { get: { summary: 'API & Database Health Check', responses: { 200: { description: 'Healthy' } } } },
      '/auth/register': { post: { summary: 'Register customer account', responses: { 201: { description: 'Registered' } } } },
      '/auth/owner/register': { post: { summary: 'Register owner organization & brand', responses: { 201: { description: 'Owner registered' } } } },
      '/auth/login': { post: { summary: 'Login with email/phone & password', responses: { 200: { description: 'Authenticated' } } } },
      '/auth/refresh': { post: { summary: 'Rotate refresh token & issue new access token', responses: { 200: { description: 'Refreshed' } } } },
      '/auth/google': { get: { summary: 'Redirect to Google OAuth 2.0 consent screen', responses: { 302: { description: 'Redirect to Google' } } } },
      '/auth/google/callback': { get: { summary: 'Handle Google OAuth 2.0 callback & set session cookie', responses: { 302: { description: 'Redirect to frontend callback' } } } },
      '/properties/home': { get: { summary: 'Get marketplace home payload', responses: { 200: { description: 'Home sections' } } } },
      '/properties': { get: { summary: 'Search and filter marketplace properties', responses: { 200: { description: 'Paginated properties' } } } },
      '/properties/{slugOrId}': { get: { summary: 'Get property details and live bed inventory', responses: { 200: { description: 'Property details' } } } },
      '/bookings': {
        get: { summary: 'List customer bookings', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Bookings' } } },
        post: { summary: 'Create atomic bed booking request & hold', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Booking hold created' } } },
      },
      '/payments/orders': { post: { summary: 'Create Razorpay order from DB invoice/booking', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Order created' } } } },
      '/payments/verify': { post: { summary: 'Verify Razorpay signature and capture payment', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Payment captured' } } } },
      '/payments/webhook/razorpay': { post: { summary: 'Razorpay verified webhook handler', responses: { 200: { description: 'Webhook processed' } } } },
      '/stays/my-stay': { get: { summary: 'Resident My Stay dashboard (requires active stay)', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Stay overview' } } } },
      '/meal-rsvp': { post: { summary: 'Submit or update meal RSVP before cutoff', security: [{ bearerAuth: [] }], responses: { 200: { description: 'RSVP saved' } } } },
      '/complaints': { post: { summary: 'Submit resident complaint', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Complaint created' } } } },
      '/owner/dashboard': { get: { summary: 'Owner analytics & charts', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Owner dashboard' } } } },
      '/admin/overview': { get: { summary: 'Super Admin platform analytics', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Platform overview' } } } },
      '/maps/config': { get: { summary: 'Public Mapbox configuration (returns pk.* token only)', responses: { 200: { description: 'Mapbox config' } } } },
      '/maps/search': { get: { summary: 'Forward geocode / place search via Mapbox v6', responses: { 200: { description: 'Normalized place suggestions' } } } },
      '/maps/reverse': { get: { summary: 'Reverse geocode coordinates via Mapbox v6', responses: { 200: { description: 'Normalized place details' } } } },
      '/maps/directions': { get: { summary: 'Get route distance, ETA, and GeoJSON via Mapbox Directions v5', responses: { 200: { description: 'Route geometry & metrics' } } } },
    },
  },
  apis: [],
};

const swaggerSpec = swaggerJsdoc(options);
export default swaggerSpec;
