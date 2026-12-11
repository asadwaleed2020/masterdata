(() => {
'use strict';
const shell = document.querySelector('.ir-tools-shell');
if (!shell) return;
const trigger = shell.querySelector('.menu');
const menu = shell.querySelector('#mega-menu');
trigger.hidden = false;
function showMenu(open) {
  trigger.setAttribute('aria-expanded', String(open));
  menu.hidden = !open;
}
trigger.addEventListener('click', () => showMenu(menu.hidden));
document.addEventListener('click', event => {
  if (!menu.hidden && !event.target.closest('.ir-tools-shell')) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    showMenu(false);
    trigger.focus();
  }
});
const dubaiZone = {timeZone:'Asia/Dubai'};
const civilFormat = new Intl.DateTimeFormat('en-GB', {...dubaiZone, dateStyle:'medium'});
const civilISO = new Intl.DateTimeFormat('sv-SE', {...dubaiZone, year:'numeric',month:'2-digit',day:'2-digit'});
const hijriFormat = new Intl.DateTimeFormat('en-GB', {...dubaiZone, calendar:'islamic-umalqura', day:'numeric',month:'long',year:'numeric'});
function renderDates() {
  const now = new Date();
  const civil = document.querySelector('#gregorian-date');
  const hijri = document.querySelector('#hijri-date');
  civil.textContent = civilFormat.format(now);
  civil.dateTime = civilISO.format(now);
  hijri.textContent = hijriFormat.resolvedOptions().calendar === 'islamic-umalqura'
    ? hijriFormat.format(now) : 'Hijri date unavailable';
}
renderDates();
setInterval(renderDates, 60000);
window.addEventListener('pageshow', renderDates);
const cities = {
  dubai:[25.2048,55.2708], 'abu-dhabi':[24.4539,54.3773], sharjah:[25.3463,55.4209],
  ajman:[25.4052,55.5136], 'umm-al-quwain':[25.5647,55.5533], 'ras-al-khaimah':[25.7895,55.9432],
  fujairah:[25.1288,56.3265], 'al-ain':[24.2075,55.7447]
};
const cityPicker = document.querySelector('#weather-city');
const temperature = document.querySelector('#bar-temperature');
const locate = document.querySelector('#weather-location');
const weatherLink = document.querySelector('#bar-weather-link');
const cityStorageKey = 'ionicride.weather.city.v1';
let version = 0;
let cityChange = 0;
function savedCity() {
  try { return localStorage.getItem(cityStorageKey); } catch { return null; }
}
async function getWeatherJSON(url, timeout = 8000) {
  const response = await fetch(url, {signal:AbortSignal.timeout(timeout)});
  if (!response.ok) throw new Error('Weather service unavailable');
  return response.json();
}
function weatherArtwork(code, isDay, wind) {
  if (code >= 51) return 'rain';
  if (code >= 45) return 'dust';
  if (wind >= 30) return 'windy';
  if (code >= 2) return 'cloudy';
  return isDay === 0 ? 'night' : 'sunny';
}
function updateWeatherArtwork(key) {
  const target = document.querySelector('main .ir-tools-art');
  if (location.pathname === '/weather/' && target) target.src = '/assets/tool-art/' + key + '.svg';
}
async function loadTemperature(city) {
  const request = ++version;
  const cityName = cityPicker.selectedOptions[0].textContent;
  weatherLink.href = city === 'al-ain' ? '/weather/' : '/weather/?city=' + city;
  weatherLink.setAttribute('aria-label', 'Open weather for ' + cityName);
  temperature.textContent = 'Loading weather…';
  const [latitude,longitude] = cities[city];
  try {
    let degrees, artwork;
    if (city !== 'al-ain') {
      const {current} = await getWeatherJSON('/api/uae-tools/weather?city=' + city);
      const age = Date.now() - Date.parse(current?.time);
      if (current?.city !== cityName || !Number.isFinite(age) || age < -300000 || age > 5400000) throw new Error('Invalid weather reading');
      degrees = current.temp;
      const symbol = current.symbol || '';
      artwork = /rain|thunder|sleet|snow/.test(symbol) ? 'rain'
        : /fog/.test(symbol) ? 'dust'
        : current.wind >= 8.4 ? 'windy'
        : /cloudy/.test(symbol) ? 'cloudy'
        : /night/.test(symbol) ? 'night' : 'sunny';
    } else {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.search = new URLSearchParams({latitude, longitude, current:'temperature_2m,weather_code,is_day,wind_speed_10m'});
      const {current} = await getWeatherJSON(url);
      degrees = current?.temperature_2m;
      artwork = weatherArtwork(current?.weather_code,current?.is_day,current?.wind_speed_10m);
    }
    if (!Number.isFinite(degrees)) throw new Error('Invalid temperature');
    if (request === version) {
      temperature.textContent = Math.round(degrees) + '°C';
      updateWeatherArtwork(artwork);
    }
  } catch {
    if (request === version) temperature.textContent = 'Weather unavailable';
  }
}
function selectCity(city, remember = false) {
  cityPicker.value = city;
  if (remember) try { localStorage.setItem(cityStorageKey, city); } catch {}
  loadTemperature(city);
}
cityPicker.addEventListener('change', () => {
  cityChange++;
  selectCity(cityPicker.value,true);
});
locate.addEventListener('click', () => {
  if (!navigator.geolocation) {
    temperature.textContent = 'Choose your city';
    cityPicker.focus();
    return;
  }
  const request = ++cityChange;
  locate.disabled = true;
  function locationUnavailable() {
    locate.disabled = false;
    if (request !== cityChange) return;
    locate.textContent = 'Location unavailable';
    cityPicker.focus();
  }
  navigator.geolocation.getCurrentPosition(({coords}) => {
    locate.disabled = false;
    if (request !== cityChange) return;
    const {latitude,longitude} = coords;
    if (latitude < 22.6 || latitude > 26.2 || longitude < 51.5 || longitude > 56.5) {
      locationUnavailable();
      return;
    }
    const distance = ([lat,lon]) => (latitude-lat)**2 + ((longitude-lon)*Math.cos(latitude*Math.PI/180))**2;
    const nearest = Object.keys(cities).reduce((a,b) => distance(cities[a]) <= distance(cities[b]) ? a : b);
    locate.textContent = 'Use my location';
    selectCity(nearest,true);
  }, locationUnavailable,{timeout:6000,maximumAge:300000});
});
async function initializeWeather() {
  const saved = savedCity();
  if (Object.hasOwn(cities,saved)) {
    selectCity(saved);
    return;
  }
  {
    try {
      const {city} = await getWeatherJSON('/api/uae-tools/weather-city',2000);
      if (cityChange) return;
      if (Object.hasOwn(cities,city)) {
        selectCity(city);
        return;
      }
    } catch {}
    if (cityChange) return;
  }
  selectCity('dubai');
}
initializeWeather();
setInterval(() => {
  if (!document.hidden && Object.hasOwn(cities,cityPicker.value)) loadTemperature(cityPicker.value);
}, 600000);

})();
