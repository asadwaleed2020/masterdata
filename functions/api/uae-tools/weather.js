import { weatherEndpoint } from '../../../lib/dubai-weather.mjs';
export const onRequestGet = context => weatherEndpoint(context);
