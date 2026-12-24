/** The pages and the API live at the same address: /api goes on to the server, so its cookie is ours. */
const API = process.env.API_URL || 'http://localhost:4000';

export default {
  poweredByHeader: false,
  devIndicators: false,
  rewrites: async () => [{ source: '/api/:path*', destination: `${API}/api/:path*` }],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
  ],
};
