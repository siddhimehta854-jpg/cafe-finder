let map, userMarker, cafeLayer;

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
    showCafesOnMap(data.elements, lat, lon);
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
  elements.forEach((el, i)=>{
    const position = el.type==='node' ? [el.lat, el.lon] : [el.center.lat, el.center.lon];
    const name = (el.tags && (el.tags.name || el.tags['brand'])) || 'Cafe';
    const marker = L.marker(position).addTo(cafeLayer).bindPopup(`<b>${escapeHtml(name)}</b>`);
    const li = document.createElement('li');
    li.innerText = name + (el.tags && el.tags.cuisine ? ' — '+el.tags.cuisine : '');
    li.onclick = ()=>{ map.setView(position, 18); marker.openPopup(); };
    listEl.appendChild(li);
  });
  map.setView([lat, lon], 15);
}

function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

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
  setStatus('Click "Find Cafes" to start.');
});
