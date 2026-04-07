let map, userMarker, cafeLayer;
let lastElements = [];
let lastLat = null, lastLon = null;
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

function initMap() {
  map = L.map('map').setView([0,0], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  }).addTo(map);
  cafeLayer = L.layerGroup().addTo(map);
}

function setStatus(msg){
  const list = document.getElementById('list');
  list.innerHTML = `<li>${msg}</li>`;
}

async function findCafes(lat, lon, radius){
  setStatus('Searching nearby cafes...');
  const query = `[out:json][timeout:25];(node(around:${radius},${lat},${lon})[amenity=cafe];way(around:${radius},${lat},${lon})[amenity=cafe];relation(around:${radius},${lat},${lon})[amenity=cafe];);out center;`;
  const url = 'https://overpass-api.de/api/interpreter';
  try{
    const res = await fetch(url, {method:'POST', body: new URLSearchParams({data: query})});
    const data = await res.json();
    lastElements = (data.elements || []).map(el=>{
      const pos = el.type==='node' ? {lat: el.lat, lon: el.lon} : (el.center ? {lat: el.center.lat, lon: el.center.lon} : null);
      return Object.assign({}, el, {__pos: pos});
    }).filter(e=>e.__pos);
    lastLat = lat; lastLon = lon;
    // compute distance and sort
    lastElements.forEach(e=>{ e.__dist = calculateDistance(lat, lon, e.__pos.lat, e.__pos.lon); });
    lastElements.sort((a,b)=> (a.__dist||1e9) - (b.__dist||1e9));
    showCafesOnMap(lastElements, lat, lon);
  }catch(e){
    setStatus('Error fetching data: '+e.message);
  }
}

function showCafesOnMap(elements, lat, lon){
  cafeLayer.clearLayers();
  const listEl = document.getElementById('list');
  listEl.innerHTML = '';
  if(!elements || elements.length===0){
    setStatus('No cafes found nearby.');
    return;
  }
  const filter = document.getElementById('dietFilter') ? document.getElementById('dietFilter').value : 'all';
  let shown = 0;
  elements.forEach((el, i)=>{
    const position = [el.__pos.lat, el.__pos.lon];
    if(!position[0] || !position[1]) return;
    const name = (el.tags && (el.tags.name || el.tags['brand'])) || (el.tags && el.tags['operator']) || 'Cafe';
    const diet = classifyDiet(el.tags);
    // filter logic: vegetarian filter should include vegan
    if(filter !== 'all'){
      if(filter === 'vegetarian' && !(diet === 'Vegetarian' || diet === 'Vegan')) return;
      if(filter === 'vegan' && diet !== 'Vegan') return;
      if(filter === 'nonveg' && diet !== 'Non-vegetarian') return;
      if(filter === 'unknown' && diet !== 'Unknown') return;
    }
    const color = diet === 'Vegan' ? '#2e7d32' : diet === 'Vegetarian' ? '#f57c00' : diet === 'Non-vegetarian' ? '#c62828' : '#9e9e9e';
    const marker = L.circleMarker(position, {radius:8, color:color, fillColor:color, fillOpacity:0.9}).addTo(cafeLayer).bindPopup(`<b>${escapeHtml(name)}</b><br>Diet: ${diet}`);
    const li = document.createElement('li');
    const distText = el.__dist ? ' — '+Math.round(el.__dist)+' m' : '';
    li.innerText = name + (el.tags && el.tags.cuisine ? ' — '+el.tags.cuisine : '') + ' ('+diet+')' + distText;
    li.onclick = ()=>{ map.setView(position, 18); marker.openPopup(); };
    listEl.appendChild(li);
    shown++;
  });
  if(shown === 0) setStatus('No cafes match the selected diet filter.'); else setStatus(shown+' cafes found');
  map.setView([lat, lon], 15);
}

function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

function classifyDiet(tags){
  if(!tags) return 'Unknown';
  const kv = {};
  Object.keys(tags).forEach(k=>kv[k.toLowerCase()]=String(tags[k]).toLowerCase());
  const cuisine = kv['cuisine'] || '';
  if(kv['diet:vegan']==='yes' || kv['vegan']==='yes' || cuisine.includes('vegan')) return 'Vegan';
  if(kv['diet:vegetarian']==='yes' || kv['vegetarian']==='yes' || cuisine.includes('vegetarian')) return 'Vegetarian';
  if(kv['diet:vegetarian']==='no' || kv['vegetarian']==='no' || cuisine.includes('non-veg') || cuisine.includes('nonvegetarian')) return 'Non-vegetarian';
  return 'Unknown';
}

function calculateDistance(lat1, lon1, lat2, lon2){
  const toRad = v=>v*Math.PI/180;
  const R = 6371000; // meters
  const dLat = toRad(lat2-lat1);
  const dLon = toRad(lon2-lon1);
  const a = Math.sin(dLat/2)*Math.sin(dLat/2) + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)*Math.sin(dLon/2);
  const c = 2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R*c;
}

async function geocodeAddress(q){
  setStatus('Searching address...');
  try{
    const res = await fetch(NOMINATIM_URL + '?format=json&limit=5&q=' + encodeURIComponent(q), {headers:{'Accept':'application/json','User-Agent':'CafeFinder/1.0'}});
    const data = await res.json();
    if(!data || data.length===0){ setStatus('Address not found'); return null; }
    const first = data[0];
    const lat = parseFloat(first.lat), lon = parseFloat(first.lon);
    if(userMarker) userMarker.setLatLng([lat,lon]); else userMarker = L.marker([lat,lon],{title:'Search location'}).addTo(map);
    map.setView([lat,lon], 15);
    setStatus('Located: '+(first.display_name||''));
    return {lat,lon,display_name:first.display_name};
  }catch(e){ setStatus('Geocode error: '+e.message); return null; }
}

function showDetailsForElement(el){
  const details = document.getElementById('details');
  if(!el){ details.innerHTML = ''; return; }
  const t = el.tags || {};
  const lat = el.__pos.lat, lon = el.__pos.lon;
  // build tabs: Details | Menu
  let html = '';
  html += '<div class="tabs">';
  html += '<button class="tab-btn active" data-tab="details">Details</button>';
  html += '<button class="tab-btn" data-tab="menu">Menu</button>';
  html += '</div>';
  html += '<div id="detailsContent">';
  if(t.name) html += `<div><strong>${escapeHtml(t.name)}</strong></div>`;
  if(t['addr:street'] || t['addr:housenumber']) html += `<div>Address: ${escapeHtml([t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '))}</div>`;
  if(t.phone) html += `<div>Phone: <a href="tel:${escapeHtml(t.phone)}">${escapeHtml(t.phone)}</a></div>`;
  if(t.website) html += `<div>Website: <a href="${escapeHtml(t.website)}" target="_blank">${escapeHtml(t.website)}</a></div>`;
  if(t.opening_hours) html += `<div>Hours: ${escapeHtml(t.opening_hours)}</div>`;
  if(lastLat && lastLon){
    const d = Math.round(calculateDistance(lastLat,lastLon,lat,lon));
    html += `<div>Distance: ${d} m</div>`;
  }
  const gmaps = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
  const osm = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${lastLat||lat},${lastLon||lon};${lat},${lon}`;
  html += `<div><a href="${gmaps}" target="_blank">Directions (Google)</a> — <a href="${osm}" target="_blank">Directions (OSM)</a></div>`;
  html += '</div>'; // detailsContent
  html += `<div id="menuContent"></div>`;
  details.innerHTML = html;
  // render menu and attach tab handlers
  const menu = generateMenuForElement(el);
  renderMenu(menu);
  details.querySelectorAll('.tab-btn').forEach(btn=> btn.addEventListener('click', ()=>{
    details.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.getAttribute('data-tab');
    details.querySelector('#detailsContent').style.display = tab==='details' ? 'block' : 'none';
    const menuEl = details.querySelector('#menuContent');
    menuEl.style.display = tab==='menu' ? 'block' : 'none';
  }));
}

function generateMenuForElement(el){
  const tags = (el.tags||{});
  const cuisine = (tags.cuisine||'').toLowerCase();
  const diet = classifyDiet(tags);
  const base = [];
  base.push({name:'Espresso', price:2.5, veg:true, vegan:false});
  base.push({name:'Cappuccino', price:3.5, veg:true, vegan:false});
  base.push({name:'Latte', price:3.8, veg:true, vegan:false});
  base.push({name:'Croissant', price:2.8, veg:true, vegan:false});
  base.push({name:'Donut', price:1.8, veg:true, vegan:false});
  if(cuisine.includes('vegan')){ base.push({name:'Vegan Avocado Toast', price:6.5, veg:true, vegan:true}); }
  if(cuisine.includes('italian')){ base.push({name:'Panini', price:5.5, veg:false, vegan:false}); }
  if(cuisine.includes('indian')){ base.push({name:'Masala Chai', price:2.0, veg:true, vegan:false}); }
  if(diet==='Vegan' || diet==='Vegetarian'){
    base.push({name:'Seasonal Fruit Bowl', price:4.5, veg:true, vegan:true});
    base.push({name:'Tofu Scramble', price:5.9, veg:true, vegan:true});
  }
  for(let i=base.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [base[i],base[j]]=[base[j],base[i]]; }
  return base.slice(0,6);
}

function renderMenu(menu){
  const menuEl = document.getElementById('menuContent');
  if(!menuEl) return;
  menuEl.innerHTML = '';
  menuEl.classList.add('active');
  menu.forEach(item=>{
    const div = document.createElement('div'); div.className='menu-item';
    const left = document.createElement('div'); left.innerHTML = `<div><strong>${escapeHtml(item.name)}</strong></div><div class="meta">${item.veg? (item.vegan? 'Vegan':'Vegetarian') : 'Contains meat'}</div>`;
    const right = document.createElement('div'); right.innerHTML = `<div style="text-align:right"><div style="font-weight:600">$${item.price.toFixed(2)}</div><button class="add-btn">Add</button></div>`;
    div.appendChild(left); div.appendChild(right);
    menuEl.appendChild(div);
    right.querySelector('.add-btn').addEventListener('click', ()=>{
      right.querySelector('.add-btn').innerText = 'Added';
      setTimeout(()=> right.querySelector('.add-btn').innerText = 'Add', 1000);
    });
  });
}

function locateAndSearch(){
  if(!navigator.geolocation){ setStatus('Geolocation not available'); return; }
  setStatus('Locating...');
  navigator.geolocation.getCurrentPosition(pos=>{
    const lat = pos.coords.latitude, lon = pos.coords.longitude;
    if(userMarker) userMarker.setLatLng([lat,lon]); else userMarker = L.marker([lat,lon],{title:'You'}).addTo(map);
    const radius = Number(document.getElementById('radius').value) || 1000;
    findCafes(lat, lon, radius);
  }, err=>{ setStatus('Location error: '+err.message); });
}

document.addEventListener('DOMContentLoaded', ()=>{
  initMap();
  document.getElementById('findBtn').addEventListener('click', locateAndSearch);
  document.getElementById('geocodeBtn').addEventListener('click', async ()=>{
    const q = document.getElementById('addrInput').value.trim();
    if(!q) return;
    const loc = await geocodeAddress(q);
    if(loc) { lastLat = loc.lat; lastLon = loc.lon; findCafes(loc.lat, loc.lon, Number(document.getElementById('radius').value)||1000); }
  });
  const filterEl = document.getElementById('dietFilter');
  if(filterEl) filterEl.addEventListener('change', ()=>{ if(lastElements && lastLat && lastLon) showCafesOnMap(lastElements, lastLat, lastLon); });
  // click handler for list items to show details (delegated)
  document.getElementById('list').addEventListener('click', (ev)=>{
    const idx = Array.from(document.getElementById('list').children).indexOf(ev.target.closest('li'));
    if(idx>=0 && lastElements[idx]) showDetailsForElement(lastElements[idx]);
  });
  setStatus('Click "Find Cafes" to start.');
  // auto-hide intro overlay after short animation, allow skip
  const intro = document.getElementById('intro');
  if(intro){
    const enterBtn = document.getElementById('introEnter');
    const hideIntro = ()=>{ intro.style.transition='opacity .6s ease'; intro.style.opacity='0'; setTimeout(()=>{ try{ intro.remove(); }catch(e){} },700); };
    // Keep intro visible until user explicitly enters the site.
    if(enterBtn) enterBtn.addEventListener('click', hideIntro);
  }
});
