// Travel map: a light base map, visited countries tinted, one dot per city.
// cities.js defines `cities` (Name, Lat, Long, Year, Description);
// countries-l.js defines `countriesData` (outlines of the visited countries).

const css = getComputedStyle(document.documentElement);
const accent = css.getPropertyValue("--accent").trim() || "#9b2c1f";
const phone = window.innerWidth <= 560;

const map = L.map("map", { zoomControl: !phone }).setView([33.05, 59.6], phone ? 2 : 4);

L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS user community"
}).addTo(map);

L.geoJson(countriesData, {
    style: { fillColor: accent, fillOpacity: 0.08, weight: 0 }
}).addTo(map);

cities.forEach(function (city) {
    L.circleMarker([city.Lat, city.Long], {
        radius: 5, color: accent, weight: 1.5, fillColor: accent, fillOpacity: 0.6
    }).addTo(map).bindPopup(
        "<b>" + city.Name + "</b><br>" + (city.Year ? city.Year + "<br>" : "") + city.Description
    );
});
