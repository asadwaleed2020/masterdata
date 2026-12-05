import { airQualityEndpoint } from '../../../lib/uae-traffic-api.mjs';
export const onRequestGet = context => airQualityEndpoint(context);
