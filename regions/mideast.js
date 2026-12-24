// Map settings: Middle East: Greece to the Indus, Sudan to the Caspian
window.REGION = {
  id: 'mideast',
  status: 'preparation',                                  // shown on the home screen; take this line out when the map is finished
  time: [-9500, 2026.5],                                  // range of the timeline (negative: BCE; there is no year 0)
  start: 1160,                                            // opens here: crusader states, Zengids and Seljuks, with Byzantium and the last Fatimids
  view: {lon:[19,75], lat:[8,47], proj:'equirect', lat0:30},
  grid: {cell:0.12, lon:18.28, lat:7.28, nx:479, ny:337},     // cell in degrees, south-west corner, columns, rows: six cells past the view on every side
  // tight seams, the borders are sourced: gaps up to about 0.4° are closed, detached pieces under about 1,400 km² join
  // their neighbour, islands of one or two cells stay
  seam: {fill:0.4, fillPre:0.4, close:0.2, minPiece:9, minIsle:1},
  // the full timeline's scale: [year, position 0-1]
  anchors: [[-9500,0],[-3400,0.09],[-2000,0.17],[-1200,0.25],[-550,0.34],[-323,0.4],[224,0.49],[632,0.57],[1258,0.7],[1517,0.77],[1800,0.85],[1920,0.92],[2026.5,1]],
  // [from, to, colour, name]
  eras: [[-9500,-3400,'#3a3427','First farmers'],[-3400,-2000,'#4a3b22','Early Bronze Age'],[-2000,-1200,'#3d3040','Bronze Age'],[-1200,-550,'#31404d','Iron Age'],[-550,-323,'#4d4327','Persia'],[-323,224,'#4d2b2b','Parthia and Rome'],[224,632,'#2b3d4d','Late Antiquity'],[632,1258,'#4a3f20','Caliphates'],[1258,1517,'#28405c','Mongols'],[1517,1920,'#5c2a2a','Ottomans, Safavids, Qajars'],[1920,2026.5,'#3a3427','Modern']],
  scripts: ['data/basemap/mideast.js','data/islands.js','data/sources.js','data/world/index.js','js/world.js',
    'data/sources/mideast.js','data/sources/mideast-2.js','data/sources/europe.js','data/sources/europe-2.js','data/sources/europe-3.js','data/sources/africa.js','data/sources/india.js','data/sources/india-2.js',
    'data/islands/mideast.js','data/islands/europe.js','data/islands/africa.js','data/islands/india.js',
    'data/states/mideast.js','data/states/mideast-2.js','data/states/europe.js','data/states/europe-2.js','data/states/europe-3.js','data/states/africa.js','data/states/india.js','data/states/india-2.js',
    'data/rulers/mideast.js','data/rulers/mideast-2.js','data/rulers/europe.js','data/rulers/europe-2.js','data/rulers/europe-3.js','data/rulers/africa.js','data/rulers/india.js','data/rulers/india-2.js']
};
