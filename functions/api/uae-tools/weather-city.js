import { networkCity } from '../../../assets/uae-tools/weather-location-core.v1.mjs';
export const onRequestGet = ({request}) => Response.json({city:networkCity(request.cf)}, {
  headers:{'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Cloudflare-CDN-Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff'}
});
